# 企业级协作系统 · 总体架构方案

> 目标：打造一个企业级协作系统 —— 覆盖即时沟通、文档协作、项目管理到 AI 原生。
> 本文是三端(SignalHub / Huly / AgentHub)整合的架构决策与实施方案。
> 状态：方案定稿(待评审) · 日期：2026-07-12

---

## 0. 一页结论

**架构决策：以 Huly 的企业级后端为底座,用 SignalHub 的 React 组件重建前端接其 client API,AI 走 AgentHub。**

```
┌─────────────────────────────────────────────────────────────┐
│  前端(新建 React)                                             │
│  复用 SignalHub 的 React 组件(IM / Canvas 文档 / PM / AI UI)  │
│  数据层从「浏览器 mock domain」改接 → Huly api-client         │
└───────────────┬──────────────────────────┬──────────────────┘
                │ @hcengineering/api-client │ AgentHub SDK / webhook
                │ (WS 实时 live-query / REST)│
┌───────────────▼──────────────┐   ┌────────▼──────────────────┐
│  企业级后端 = Huly            │   │  AI 后端 = AgentHub        │
│  transactor(权威实时事务)     │   │  memory / builder / mcp    │
│  CockroachDB(分布式 ACID)     │◄─►│  orchestration / guardrails│
│  account(认证/JWT/workspace)  │   │  Temporal / pgvector       │
│  collaborator(Yjs CRDT 协同)  │   │  signalhub-webhook 契约    │
│  fulltext(ES) / datalake(S3)  │   │                            │
└───────────────────────────────┘   └────────────────────────────┘
```

**为什么是这个组合(基于实测,非假设):**

| 资产 | 前端 | 企业级后端 | AI 后端 | 结论 |
|------|------|-----------|---------|------|
| **SignalHub** | ✅ 成熟 React 富客户端(21.6 万行) | ❌ 仅骨架:内存/文件 mock,1 张真表,89k 行 domain 全在浏览器 | 🔶 已有 AgentHub 契约 | 取**前端** |
| **Huly** | 🔶 Svelte(2463 组件,不复用) | ✅✅ 真企业后端:transactor / CockroachDB / account / collaborator(CRDT) / fulltext / datalake,30+ 微服务 | 🔶 ai-bot(弱) | 取**后端** |
| **AgentHub** | — | — | ✅✅ 成熟 AI 平台 | 取 **AI** |

三方各取所长:Huly 补上 SignalHub 唯一缺的「企业后端」;SignalHub 补上 Huly 前端的「不想要 Svelte」;AgentHub 提供领先的 AI 能力。**不重写 Huly 的 2463 个 Svelte 组件,不重建企业后端。**

---

## 1. 现状盘点(实测依据)

### 1.1 SignalHub(`chatProject/apps/cognitive-os`)
- **技术栈**:React 19 + Vite。`src` 21.6 万行 TS/TSX,`src/domain` 8.9 万行领域模型。
- **已具备(前端级)**:
  - **IM**:接近 Slack 完整 —— 频道全生命周期、线程、置顶、DM、Huddle、Clip、收件箱、通知、已读回执、搜索+订阅、Slack-parity composer 等。
  - **文档协作(Canvas)**:Notion 级 block 编辑器 —— 富文本/表格/待办/媒体块、slash 命令、markdown 快捷、大纲、版本历史、文档评论、导出 PDF/docx、模板、backlinks。**但无 CRDT**(无 tiptap/prosemirror/yjs 依赖),是异步/版本化编辑。
  - **PM**:治理导向极深 —— 优先级四象限、委员会评分/会议/行动回执/升级/闭环、执行工作台、资源规划/容量、治理节奏、看板视图、Jira 外部映射、战略分解/路线图、迭代、组合健康度。
  - **AI**:AiRail / AiEventLayer / Agent 管理·市场·构建器 / Canvas 内 Ask-AI / PM Agent / 学习闭环。
- **缺口(致命)**:**无企业级后端**。README 自述"前端原型 + 第一版后端服务骨架";默认跑浏览器 localStorage mock;后端用内存/文件 workspace store;Postgres 迁移只有 `schema_migrations` 一张真表;89k 行 domain 逻辑全在客户端。

### 1.2 Huly(`hcengineering/platform`)
- **分层**:每模块拆 4 包 —— `plugin`(接口/TS)· `model`(schema DSL/TS)· `*-resources`(Svelte UI)· `*-assets`(i18n)。后端另有 `server-plugins/*`。
- **企业后端(核心资产,全部复用)**:
  - `transactor`(:3332)权威事务引擎,WebSocket 实时推送,处理所有数据变更。
  - **CockroachDB** —— 存全部业务数据,分布式 SQL + ACID。
  - `account`(:3000)认证/JWT/workspace 成员/权限。
  - `collaborator`(:3078)**Yjs CRDT** 实时协同编辑(基于 ProseMirror)。
  - `fulltext`(ES 全文检索)· `datalake`/MinIO(对象存储)· `hulypulse`(实时通知)。
- **数据模型(复用)**:`tracker`(Linear 级 Issue/依赖/Milestone/Component/工时)· `chunter`(Channel/DirectMessage/ChatMessage/Thread,建于 activity 之上)· `document`(协同文档,依赖 text-editor + collaborator)。
- **不复用**:2463 个 `.svelte` 组件 + `packages/ui`/`presentation`(展示层),由 React 新前端替代。

### 1.3 AgentHub(`AgentHub`)
- 成熟 Agent 平台:`memory`/`builder`/`mcp`/`a2a`/`guardrails`/`orchestration` + Temporal + pgvector。
- **已有 `signalhub-webhook` 包**:AI→SignalHub 出站契约,HMAC 签名 + 内容派生幂等键 + 线程回投(threadId)+ HITL 卡片。该契约可平移到新前端/Huly 侧。

---

## 2. 前端 ↔ Huly 后端 集成机制(链路已核实)

Huly 提供框架无关的 **`@hcengineering/api-client`**(`foundations/core/packages/api-client`),React 可直接用:

```ts
import { connect } from '@hcengineering/api-client'      // WebSocket:持久连接 + 实时 live-query
// 或 import { connectRest } from '@hcengineering/api-client'  // REST:标准 HTTP

const client = await connect('https://<huly-host>', {
  // 认证:邮箱密码 或 token(经 account 服务),按 workspace 隔离
  email, password, workspace: 'my-workspace',
})
// client 提供 TxOperations:findAll / createDoc / updateDoc / tx …(围绕 Huly 的 Doc/Class 模型)
```

- **实时**:WS 客户端持久连接 transactor,`findAll` 可做 live-query,数据变更实时推送 → React 用 hook 订阅。
- **认证**:account 服务签发 token;前端登录后持 token 连 transactor。企业 SSO/JWT 由 account 承接。
- **协同**:文档实时同编直接接 `collaborator`(Yjs),不用自研 —— 这补上 SignalHub Canvas 的 CRDT 缺口。

### 2.1 核心适配层(本方案最关键的工程量)

SignalHub 的 React 组件当前绑定的是它自己的**浏览器 mock domain**(`src/domain/*` 的 selectors/状态形状),不是 Huly 的数据模型。因此"复用 SignalHub 组件"= **保留其 UI/交互/视觉,把数据层从 mock domain 换成 Huly api-client**。需要建一层适配:

```
SignalHub React 组件(视图)
      │  消费视图模型(保持组件不大改)
      ▼
适配层 hooks(新建)：  useHulyChannels() / useHulyIssues() / useHulyDoc()
      │  Huly Doc/Class  ⇄  SignalHub 视图模型  的双向映射
      ▼
@hcengineering/api-client(TxOperations / live-query)
      ▼
Huly transactor / collaborator
```

- **映射表**:SignalHub 领域类型 ↔ Huly 类(如 SignalHub `Channel` ↔ chunter `Channel`;SignalHub PM 项 ↔ tracker `Issue`/`Project`)。差异项(SignalHub 的委员会/优先级治理字段)在 Huly 侧以自定义 mixin/字段扩展承接,或落到旁路服务(见 §4)。
- **收益**:组件视觉与交互零重写;只重写"取数/写入"这一层。风险集中、可控。

---

## 3. 模块落地映射

| 目标模块 | 前端来源 | 后端来源 | 说明 |
|----------|---------|---------|------|
| **即时沟通** | SignalHub 频道/线程/DM/Huddle 组件 | Huly `chunter` + transactor | 消息建于 activity 之上;通知走 hulypulse |
| **文档协作** | SignalHub Canvas block 编辑器 | Huly `document` + **collaborator(Yjs)** | Canvas 接 CRDT,补上实时同编;块模型对齐 ProseMirror |
| **项目管理** | SignalHub PM 组件(治理/优先级强) | Huly `tracker`(Issue/依赖/Milestone) | Huly 补细粒度 issue;SignalHub 治理字段以扩展/旁路承接 |
| **AI 原生** | SignalHub AiRail / Agent UI | **AgentHub** + signalhub-webhook 契约 | AI 执行回投、HITL 卡片、记忆闭环 |
| **底座外壳** | 新建 React workbench(参考 Huly workbench 结构) | account(登录/workspace) | 统一导航,整合四模块 |

---

## 4. AI 集成(AgentHub)

- 沿用已有 `@agenthub/signalhub-webhook` 契约:AgentHub 执行状态 → 出站 webhook(HMAC + 幂等键 + threadId)→ 新前端/Huly 侧接收,把 AI 卡片回投到原频道线程。
- HITL(人在环)审批:AgentHub 暂停 → 卡片进 IM 频道 → 用户决策回传 AgentHub。
- 旁路服务:SignalHub 独有的 PM 治理/优先级/学习闭环逻辑,若 Huly 数据模型不便承载,作为**独立服务**部署在 Huly 后端旁,通过 transactor 事件 + 自有 Postgres 持久化协作(AgentHub 亦为此形态)。

---

## 5. 分阶段路线图

| 阶段 | 目标 | 交付物 | 退出标准 |
|------|------|--------|---------|
| **P0 · 链路验证(spike)** | 证明 React ↔ Huly 后端可通 | 本地起 Huly 后端;最小 React 应用用 `connect()` 读 tracker Issue 列表并实时刷新 | 能登录取数、live-query 生效 |
| **P1 · 底座 + 一个模块** | workbench 外壳 + 认证 + IM 打通 | React 外壳接 account 登录;SignalHub 频道组件接 chunter(经适配层) | 能建频道、收发消息、实时到达 |
| **P2 · 文档协同** | Canvas 接 CRDT | SignalHub Canvas 接 collaborator(Yjs) | 多人实时同编一篇文档 |
| **P3 · 项目管理** | PM 打通 + 治理扩展 | SignalHub PM 组件接 tracker;治理字段扩展/旁路 | issue 全流程 + 委员会/优先级可用 |
| **P4 · AI 原生** | AgentHub 全量接入 | webhook 回投 + HITL + 记忆闭环 | AI 卡片回频道线程,HITL 审批闭环 |
| **P5 · 企业化** | SSO / 多租户 / 部署 | account SSO;三端 compose/K8s 部署 | 生产可部署 |

**首个可执行动作 = P0 spike**:成本低、决定性强。链路一旦跑通,后续按模块滚动即可。

---

## 6. 关键风险与待决问题

| # | 风险 / 问题 | 影响 | 应对 |
|---|------------|------|------|
| R1 | Huly api-client 是否暴露所有所需能力(部分逻辑只在 Svelte resources 里) | 高 | P0 需摸清 client API 覆盖面;缺的能力走 server-plugin 扩展 |
| R2 | SignalHub 组件与 mock domain 耦合深,适配层工作量 | 高 | 按模块增量改造;先做 IM 验证适配层模式 |
| R3 | SignalHub PM 治理模型 ≠ Huly tracker 模型 | 中 | mixin 扩展 or 旁路服务(§4) |
| R4 | Huly 后端部署重(CockroachDB/ES/MinIO/Redpanda 等 30+ 服务) | 中 | 用官方 docker compose;评估精简子集 |
| R5 | Huly npm 包需 GitHub token 安装(私有 registry) | 低 | 配置 `.npmrc`;或从源码 workspace 引用 |
| R6 | Huly 版本演进(数据模型/协议变动) | 中 | 锁定版本;适配层隔离 client API |

**待你决策**:
1. Huly 后端是整套部署,还是先精简子集(account+transactor+cockroach+collaborator)跑 P0?
2. 新前端仓库落在哪:chatProject 内新建 app,还是独立新仓?
3. SignalHub PM 治理逻辑:优先在 Huly 里扩展,还是先做旁路服务?

---

## 附:实施起点

- Huly 已浅克隆研究(结构/模型/client API 已摸清)。
- P0 spike 建议在独立目录起最小 React + `@hcengineering/api-client`,连本地 Huly compose。
