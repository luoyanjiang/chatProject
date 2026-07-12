# SignalHub → Mattermost 功能对齐盘点

> 目的:以 fork 的 Mattermost 为新基座,盘点 SignalHub(本仓库,legacy `cognitive-os`)现有全部功能,逐项判定**沿用原生 / 移植改造 / 纯新建**,并给出迁移路线与工作量评估。
>
> 相关仓库:
> - 基座(fork):`luoyanjiang/mattermost`(Go 服务端)、`luoyanjiang/mattermost-webapp`(React 前端)
> - 源(SignalHub):`luoyanjiang/chatProject`(本仓库)
>
> 状态:规划基线。工作量为量级估计,非精确排期。

---

## 1. 一页结论

1. **fork Mattermost 是对的**,而且带来一个 SignalHub 现在最缺的东西:**真正的实时 WebSocket**。SignalHub 目前没有 channel 级实时,只有 snapshot 重拉 + worker 定时推进 + assistant 的 SSE。Mattermost 原生提供成熟的实时消息底座。

2. **SignalHub 的功能里有一大半是"Slack parity"**(消息/线程/反应/提及/频道/DM/文件/基础搜索/通知/目录),这些 **Mattermost 原生、生产级地提供**。fork 之后应当**弃用 SignalHub 自造实现,直接用 Mattermost 原生**——这是最大的省力项。

3. **SignalHub 的真正价值在 NexaOS 差异化层**:Signal 雷达→机会→立项→交付→复盘的生命周期主轴、Workflow Builder + Agent 编排引擎、AI coworkers/Agent runtime、连接器(Jira/扫描器/知识平台/OntoCore/AgentHub)与 outbox/幂等/运维基座、企业 RBAC/治理/审计、Canvas/Lists 深度协作。**这些 Mattermost 完全没有,是纯新建**(但可复用 SignalHub 已有领域逻辑)。

4. **一个硬约束决定成败:后端语言不同。** SignalHub 后端是 Node/TypeScript(raw `http.createServer`),Mattermost core 是 Go。差异化后端(尤其 Workflow 引擎 + Agent runtime + 连接器 + 资源仓储,`backendService.ts` 约 2.4 万行)若按**路线 A(改 core)**融入,等于**整体用 Go 重写**,并丢弃现有 Node 实现与其密集测试。详见 §3。

---

## 2. 架构现实核对(迁移前必须先对齐的三件事)

| 维度 | SignalHub 现状 | Mattermost | 对迁移的影响 |
|---|---|---|---|
| **后端语言** | Node/TS,raw HTTP,`tsx` 运行 | Go,插件后端也是 Go | 后端逻辑不能"复制",要么 Go 重写(路线A),要么保留 Node 做 sidecar(路线C) |
| **前端** | React 19 + Vite,状态驱动导航(无 router 库) | React + Redux + webapp 插件体系 | 两边同为 React,**差异化 UI 可真正移植/复用**,但要接 MM 的 store/插件 API |
| **实时** | ❌ 无 channel WebSocket;snapshot 重拉 + worker 定时 + assistant SSE | ✅ 成熟 WebSocket 广播 | **fork 的核心红利**;SignalHub 的异步 AI 卡片模型可改为走 MM websocket 事件 |
| **channel 概念** | channel 是**生命周期容器**,内含 15 个工作台 tab(讨论/每日洞察/Canvas/Lists/优先级/Idea池/可行性/立项包/交接/工单/复盘/知识/治理…) | channel 就是聊天频道 | MM channel 需要扩展承载 tab 化的生命周期 UI(webapp 插件 + 自定义视图) |
| **持久化** | Postgres,`resource_rows` JSONB + 专用表,行级 RLS,迁移账本 | Postgres,MM 自有 schema;插件可用 KV/自建表 | 数据模型需映射;SignalHub 的 ~50 种 resource 多为新表 |
| **鉴权** | 自有企业 RBAC:11 角色 + ~35 action + scope(tenant/workspace/channel/idea/...)+ service account + AI principal | MM 权限方案(system/team/channel role + scheme) | 建议**分层**:频道/消息 ACL 用 MM;NexaOS 对象(信号/机会/工作流/Agent)沿用 SignalHub RBAC |

---

## 3. 路线 A vs 路线 C:工作量与代价并列

你已选 **路线 A(直接改 Mattermost core,深度融合)**。下面把它与 **路线 C(混合)** 并排,便于在拿到真实盘点后复核决定。

| | **路线 A — 全部融入 core(Go 重写)** | **路线 C — 混合(推荐复核)** |
|---|---|---|
| 差异化后端 | 用 **Go 重写** Workflow 引擎、Agent runtime、连接器、outbox/幂等、资源仓储、RBAC | **保留 SignalHub Node 后端为 sidecar 服务**,MM 通过插件(Bot/Slash/Webhook/REST)+ webapp 插件桥接 |
| 复用现有代码 | 领域逻辑(`src/domain/*` 多为纯函数 + 测试)与 Node 后端**基本作废**,需重写 | `src/domain/*` 纯函数与 Node 后端**直接复用**,价值保全最大 |
| 与 MM 融合度 | 最深(同库、同数据面、同事务) | 中(通过 API/事件桥接;跨服务一致性需 outbox) |
| 跟上游同步 | **每次 rebase Mattermost 都要解冲突**,长期维护重 | MM 近乎原样,升级几乎无痛 |
| 首个可用里程碑 | 慢(重写量大) | 快(先桥接跑通) |
| 适合场景 | 要把 NexaOS 做成 Mattermost 的一等公民、可深改核心数据模型/事务 | 要尽快复用现有实现、控制维护成本、保留 Node 生态 |

**建议**:采用 **A/C 折中**——MM core 只在**必须**处轻改(自定义 post 类型、少量核心表、websocket 事件类型);差异化后端优先**保留 Node sidecar**(复用 `domain/*` 与连接器),仅将确需与消息强一致的部分下沉到 Go。纯粹路线 A(全 Go 重写)会丢弃本仓库最有价值的资产。**最终由你拍板;下方盘点表对两条路线都给了落点标注。**

---

## 4. 功能对齐总表

标注含义:
- ✅ **原生替代** — 弃用 SignalHub 自造,直接用 Mattermost。
- 🔧 **移植改造** — Mattermost 有雏形/近似物,需扩展或深改。
- 🆕 **纯新建** — Mattermost 无,NexaOS 差异化核心;可复用 SignalHub 领域逻辑。

### 4.1 IM / 协作基础层 —— 以 ✅ 原生替代为主

| SignalHub 功能 | 源文件(示例) | 判定 | Mattermost 落点 / 说明 |
|---|---|---|---|
| 频道(基础聊天容器) | `ChannelsView.tsx` | ✅ | MM channels + teams;**频道的"生命周期容器"语义**另见 4.4(🆕 tab 扩展) |
| 私信 / 群聊 DM | `SignalHubDirectMessagesView.tsx` | ✅ | MM DM/GM 原生 |
| 消息 / 回复 / 线程 | `ChannelMessageBubble`、`ChannelThreadDrawer` | ✅ | MM posts + threads 原生 |
| 反应 / 提及 / pin / 已读 | `ChannelPinnedItemsCard` 等 | ✅ | MM 原生 |
| 附件 / 图片 / 文件 | composer add-menu | ✅ | MM 文件服务原生 |
| 表情选择 / 消息工具条 / composer | 多个 `Slack*` 组件 | ✅ | MM 原生;自造 composer 弃用 |
| 稍后发送(send-later) | `SlackSendLaterIntegration` | ✅/🔧 | 新版 MM 有 scheduled messages;缺则插件补 |
| 目录(Directory) | `SignalHubDirectoryView.tsx` | ✅ | MM channel/user 目录 |
| 通知级别 / 关键词 | channel notification menu | ✅ | MM 通知偏好原生 |
| 实时推送 | (SignalHub 无) | ✅ | **MM WebSocket——净增能力** |
| Huddles(即时语音/讨论) | `SignalHubHuddlesView.tsx` | ✅/🔧 | MM Calls 插件(音频/共享屏幕);**huddle 笔记/沉淀**属 🆕(见 4.3) |
| 基础全局搜索 | `SignalHubSearchView.tsx` | 🔧 | MM 搜索为基础;**AI 带引用问答**属 🆕(见 4.3) |
| 基础 RBAC(频道/成员权限) | `enterpriseAccess.ts` 一部分 | ✅/🔧 | 频道/消息 ACL 用 MM permission scheme;NexaOS 对象权限沿用 SignalHub |

### 4.2 文档 / 结构化协作 —— 🔧 / 🆕

| SignalHub 功能 | 源文件 | 判定 | 说明 |
|---|---|---|---|
| Canvas / 文档编辑器(Notion 级,块/表格/版本/批注/AI/导出,~60 文件) | `ChannelCanvas*` | 🆕(部分🔧) | MM 无 Canvas;最接近的是 Boards(Focalboard)但形态不同。**建议移植 SignalHub 编辑器为 webapp 插件**,复用其块模型与迁移逻辑 |
| Lists(字段/视图/看板/条目讨论) | `ChannelList*` | 🔧 | MM Boards(Focalboard)是最近的原生类比,可适配;或移植 SignalHub Lists |
| Daily Insight / 每日认知 diff | `dailyCognitiveDiffs.ts` | 🆕 | 纯新建,复用领域逻辑 |
| Inbox / Activity 聚合(提及/线程/文档批注/List 分配/Agent 请求/机会待办/审批) | `signalHubInboxModel.ts` | 🔧 | MM 有 Threads/Insights 但**不聚合信号/Agent/机会/审批**;扩展为 NexaOS 聚合 |

### 4.3 AI / Agent 层 —— 🆕(SignalHub 独有资产)

| SignalHub 功能 | 源文件 | 判定 | 说明 |
|---|---|---|---|
| AI coworkers / 讨论区常驻 AI / 建议浮层 | `AiEventLayer.tsx`、`AiRail.tsx` | 🆕 | MM 有 "Agents"(Copilot)插件但形态不同;SignalHub 的**上下文内多角色 Agent 协作 + 人工确认写入**需新建 |
| 个人 Assistant(SSE 流式多轮) | `AssistantView.tsx`、`assistantService.ts` | 🆕 | 走 AgentHub;可保留 Node BFF,前端接 MM |
| Agent runtime(discussion_intervention / daily_summary / idea_research) | `agentRuntime.ts` | 🆕 | 纯新建;路线C下保留 Node |
| Agent marketplace / 管理 / 个人 Agent builder | `AgentMarketplaceView.tsx` 等 | 🆕 | 纯新建(canonical 注册仍归 OntoCore/AgentHub) |
| Agent 评价 / 推荐 / 反馈 | `agentUsage.ts`、`AgentFeedbackRecord` | 🆕 | 纯新建 |
| 全局搜索 **AI 带引用问答 + answer trace** | `signalHubSearch*.ts` | 🆕 | MM 搜索之上新建 grounding/引用/权限 trace 层 |

### 4.4 NexaOS 生命周期主轴 —— 🆕(核心差异化,全部新建)

| SignalHub 功能 | 源文件 | 判定 | 说明 |
|---|---|---|---|
| 频道内 15 个生命周期 tab(Workbench/Daily Insight/Canvas/Lists/Calendar/Priority/Idea Pool/Feasibility/Package/Handoff/Work Orders/Review/Knowledge/Governance) | `channelWorkspaceTabs` | 🆕 | MM channel 需扩展 tab 化 UI(webapp 插件 + channel header/RHS 扩展) |
| Signal 雷达 / 信号候选 + 状态机 | `OpportunityRadarView.tsx`、`opportunityRadar.ts`、`Signal*` | 🆕 | 纯新建,复用状态机 |
| 机会 Hub / 生命周期主轴 / Idea Center | `opportunityLifecycle.ts`、`IdeaCenterView.tsx` | 🆕 | 纯新建 |
| 可行性评估 + gate / 验证实验室 / 假设账本 / 证据图 | `feasibilityAssessmentModel`、`EvidenceGraph` | 🆕 | 纯新建 |
| 立项包 + 质量门 | `PackageView.tsx`、`ProjectQualityGate` | 🆕 | 纯新建 |
| 项目交接(Jira/Plane/Feishu handoff) | `ProjectWorkflowViews.tsx` | 🆕 | 纯新建,依赖连接器(4.6) |
| 生产工单(L1/L2/L3 自治级) / 阶段门 | `ProductionWorkOrder*` | 🆕 | 纯新建 |
| 上线后复盘 / 学习闭环 / 知识资产入库 | `KnowledgeLearningViews.tsx` | 🆕 | 纯新建 |
| 项目管理套件(仪表盘/执行工作台/象限图/甘特/路线图/委员会看板等 ~30 文件) | `components/project-management/*` | 🆕 | 纯新建;注意 §边界:不复制 DeliveryHub 执行真值 |

### 4.5 Workflow Builder + Agent 编排引擎 —— 🆕(体量最大的单块)

| 能力 | 源文件 | 判定 | 说明 |
|---|---|---|---|
| Workflow 草稿 / 步骤 / 运行 / 分支 / 时间表 / 表单 / 人工 checkpoint / 输出路由 / 外部回执 | `channelWorkflowDrafts.ts`、`SlackWorkflowBuilderWorkspace.tsx`、`backendService.ts` 的 runner 群 | 🆕 | Mattermost **完全没有**;这是最大的一块新建(触发器 link/webhook/schedule/message/member/emoji/list;幂等 replay;outbox + receipt) |
| Agent 编排节点(context_injector / agent_caller / human_checkpoint / output_router / external_action_request / evaluation_collector) | `docs/contracts/channel-workflow-agent-orchestration-v1.md` | 🆕 | 契约已固定,可整块移植领域逻辑 |
| 大模型辅助生成 Workflow(P0-2) | 规划中 | 🆕 | 新建 |

### 4.6 集成 / 连接器 / 运维基座 —— 🆕(保留 Node 价值最高)

| 集成 | 方向 | 机制 | 判定 | 说明 |
|---|---|---|---|---|
| Jira 适配器(首个生产级) | 出站 handoff + 入站状态 | Webhook + 轮询 | 🆕 | 复用 `connectors/jiraProjectManagementAdapter.ts` |
| Plane / Generic PM 适配器 | 出站 | HTTP | 🆕 | 复用 |
| 外部信息扫描器 | 出站派发 + 入站结果 | Job 契约 + 签名 webhook | 🆕 | 扫描器本身是独立服务;仓库保留治理 UI/契约/intake |
| 知识平台 / OntoCore 知识 | 双向 | 查询 + 签名回调 | 🆕 | 复用 client/mock;实测后接真实服务 |
| OntoCore(数据面读) | 出站 | 解析 `ontocore:<rid>` | 🆕 | 契约就绪,live 延后 |
| AgentHub | 双向 | 触发 + SSE + HITL passback | 🆕 | 复用 `agentHubHitlPassback.ts` |
| GitHub / Slack fan-out | 入站/出站 | Webhook / bot | 🆕/✅ | GitHub 信号入站新建;对外 Slack 通知可用 MM 自身 |
| Workflow Outbox / Connector / Backend cycle / Jira 轮询 / 知识回调 等 worker | — | Postgres 租约/心跳/DLQ | 🆕 | **企业级可靠性基座**;路线C下整体保留 Node worker |

> 连接器 + worker + outbox + 幂等 + 运维面板是 SignalHub 花了大量精力的**企业级基座**(见 `13-slack-gap-product-plan.md` §15)。路线 A 需 Go 重写全部;路线 C 可原样保留——这是选路线的关键权衡点之一。

### 4.7 企业治理 / 审计 / 合规 —— 🔧 / 🆕

| 能力 | 判定 | 说明 |
|---|---|---|
| 审计事件 / 审计导出 | 🔧 | MM 有 compliance/audit(企业版);SignalHub 的 `AuditEvent` 语义更细,需对齐或并存 |
| 数据保留 / 归档-软删-永久删 | 🔧 | MM 有 retention(企业版);扩展 NexaOS 对象 |
| 多租户 tenant/workspace 隔离 + RLS | 🔧/🆕 | MM 用 team;跨 workspace 强隔离 + 行级 RLS 需自建(SignalHub 已有) |
| RBAC(11 角色 / ~35 action / scope / service account / AI principal) | 🆕 | NexaOS 对象权限沿用 SignalHub `enterpriseAccess.ts` |
| 治理审批队列 / AI 动作权限请求 / 高风险审批链 | 🆕 | 纯新建 |

---

## 5. 数据模型映射要点

- **可直接落 MM 原生表**:channels、members、posts(messages)、threads、reactions、files、DM。→ 弃用 SignalHub 对应 `resource_rows` 逻辑种类。
- **需新建表/资源**:SignalHub 约 50 种逻辑 resource 里,除上面几类外(signals、opportunities、ideas、canvases/canvas_blocks、lists/list_items、workflow_outbox_items、connector_jobs、agent_runtime_runs、audit_events、role_bindings、notification_delivery_* 等)基本都是新建。
  - 路线 A:建 Go 迁移 + MM schema 扩展。
  - 路线 C:沿用 SignalHub `postgresResourceRepository.ts`(独立库或同库不同 schema),MM 只存消息面。
- **强一致关注点**:"消息转信号 / 转 List / 写入文档"这类跨对象动作要保 `sourceRefs` + 审计。跨 MM(消息) 与 SignalHub(信号) 两个数据面时,用 **outbox + 幂等键** 保证最终一致(SignalHub 已有该模式)。
- **RLS/多租户**:保留 SignalHub 的 `<table>_tenant_workspace_isolation` 策略思路。

---

## 6. 建议迁移路线(分阶段)

> 以下按"先立骨架、再搬差异化、最后补企业级门槛"排序。每阶段都应带企业级验收(权限/审计/幂等/可观测),对齐 `13-slack-gap-product-plan.md` §15.6。

- **P0 骨架打通**
  1. fork 落地:`luoyanjiang/mattermost` + `mattermost-webapp` 可本地起、可打包。确认是否 monorepo(新版 MM)还是分体(旧版);若分体,评估是否迁到 monorepo。
  2. 定路线(A/C/折中),据此定后端形态:Go 内建 vs Node sidecar。
  3. 打通身份:MM 用户/团队 ↔ SignalHub actor/tenant/workspace 映射;SSO seam(`requestIdentity.ts` 已预留 JWT claims)。
  4. 实时改造:把 SignalHub 异步 AI 卡片从"snapshot 重拉"改为 **MM websocket 事件**。

- **P1 差异化核心搬迁**(价值最高,优先复用领域逻辑)
  5. Signal→机会→立项→交付→复盘 生命周期主轴 + 频道 tab 化 UI。
  6. Workflow Builder + Agent 编排引擎(整块移植领域逻辑 + runner)。
  7. Agent runtime / coworkers / marketplace + 带引用 AI 搜索。
  8. Canvas / Lists(移植编辑器为 webapp 插件,或适配 Boards)。

- **P2 集成与运维基座**
  9. Jira(生产级)+ 扫描器 + 知识平台 + OntoCore + AgentHub 连接器。
  10. Outbox / Connector / Backend / 调度 worker + 幂等 + DLQ + 运维面板。

- **P3 企业级门槛**
  11. RBAC/ABAC enforcement、审计导出、保留/legal hold/DLP、多租户隔离、可观测性(SLO/队列/连接器健康)。

---

## 7. 主要风险与决策点

1. **[决策] 路线 A vs C**:直接决定是否 Go 重写 2.4 万行后端 + 连接器 + worker。**最高优先级,建议先定。**
2. **[核对] fork 的 MM 版本形态**:`mattermost` 与 `mattermost-webapp` 是分体老版还是需并入 monorepo?影响插件体系与构建。
3. **上游同步成本**:路线 A 下每次 rebase MM 的冲突面;需评估是否值得深改 core。
4. **channel 语义膨胀**:MM channel 承载 15 tab 生命周期,UI/性能/权限都要重新设计。
5. **两个数据面一致性**(仅路线 C):MM 消息面与 SignalHub 对象面之间的 outbox/幂等边界。
6. **NexaOS 边界不能漂移**:迁移中 SignalHub 仍不得内化 OntoCore/DeliveryHub/Agent 管理系统的真值(见 `13-slack-gap-product-plan.md` §15.7)。

---

## 附:参考文档

- 本仓库:`AGENTS.md`、`docs/signalhub-requirements/00-index.md`、`docs/signalhub-requirements/13-slack-gap-product-plan.md`、`docs/nexaos-platform-boundary-and-naming.md`、`docs/contracts/channel-workflow-agent-orchestration-v1.md`、`docs/production-rbac-tenancy-audit-design.md`、`docs/production-contracts-jira-adapter.md`。
</content>
</invoke>
