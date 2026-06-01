# SignalHub AI 原生创新平台产品设计总览

## 1. 产品定位

SignalHub 是 NexaOS 的企业沟通、信号发现和机会识别平台，负责把机会信号、组织讨论、AI 认知消化、机会工作空间、决策草案、交付交接意图和复盘反馈串成一个可治理的发现闭环。

NexaOS 的系统分工见 [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md)：

```text
NexaOS
  - SignalHub：企业沟通、信号发现、机会识别平台
  - OntoCore：本体论、知识、决策、动作与治理核心
  - DeliveryHub：项目执行、研发生产对接、交付反馈平台
```

它不替代三个系统：

- 不替代 OntoCore：长期可靠知识、领域本体、概念关系、正式 Signal/Opportunity/BusinessCase/Decision、动作治理和公司级记忆由 OntoCore 承担。
- 不替代 DeliveryHub 或外部项目管理系统：Plane、Jira、飞书、Linear、GitHub、GitLab、CI/CD 等继续负责生产调度、任务执行、发布和事故反馈。
- 不替代外部扫描服务：爬取、解析和外部信息采集独立运行，SignalHub 接收结构化结果并进入治理审阅。

SignalHub 的独特职责是保存“发现过程”本身：谁提出了什么、为什么判断改变、哪些证据支持或反驳、如何形成机会工作空间、哪些决策草案进入 OntoCore、哪些交付结果又反馈为新的信号。

## 2. 用户和角色

| 角色 | 核心目标 | 关键动作 |
| --- | --- | --- |
| 普通成员 | 在自然讨论中表达经验、问题、证据和判断 | 发言、反馈 Idea、补充证据、参与复盘 |
| 频道管理员 | 管理频道、成员、AI 角色和知识/Idea 推荐 | 拉人、加 AI、确认知识、确认 Idea、审批高风险动作 |
| 业务负责人 | 看机会、判断优先级、推进立项 | 看机会雷达、指定 Owner、批准调研和立项 |
| 组织管理员 | 管理治理策略和外部集成 | 管理权限、AI policy、connector、worker、dead-letter |
| AI 角色 | 观察、研究、反证、主持和转译 | 识别信号、生成摘要、调研论证、拆解立项包 |
| 外部系统 | 提供知识、扫描、项目和指标回写 | 知识查询/回调、扫描结果、项目状态、指标数据 |

## 3. 信息架构

一级导航建议保持简洁：

```text
频道
  领域频道
  项目频道
  频道管理
机会雷达
Idea 池
立项网关
复盘学习
设置
  后台运营
  集成配置
  AI 治理
```

频道仍是日常入口；机会雷达和 Idea 池是跨频道的组织级入口；立项网关和复盘学习负责从创新进入生产再回流学习。

补充方向：频道能力后续按 `Channel Collaboration Suite` 方案演进，吸收 Slack、Mattermost 和 Rocket.Chat 的频道、线程、讨论、Canvas、Lists、Playbooks、工作流命令、外部协作和权限治理能力，但不把 SignalHub 改造成普通 IM。详细设计见 [Channel Collaboration Suite Detailed Design](./superpowers/specs/2026-05-28-channel-collaboration-suite-design.md)；Canvas 和 Lists 的 Slack-like 工具形态、以及工具区和孵化流程区拆分，见 [Channel Tools And Lifecycle Interaction Design](./superpowers/specs/2026-05-28-channel-tools-and-lifecycle-interaction-design.md)。

Opportunity Discovery P0 负责补齐 SignalCandidate 与 OntoCore Opportunity 之间的关键中轴：Signal Radar、Opportunity Hub、Opportunity Canvas、Argument Board、Business Case Draft、Decision Draft，以及 DeliveryHub/结果接口。专题设计见 [SignalHub Opportunity Discovery Overview](./opportunity-management/00-overview-and-boundaries.md)，实施拆解见 [SignalHub Opportunity Discovery P0 Implementation Plan](./superpowers/plans/2026-06-01-opportunity-management-p0.md)。该部分明确保持职责边界：SignalHub 只保存发现过程状态、证据引用、草案、治理入口、交接意图和回流结果；知识抽取、本体管理、正式 BusinessCase/Decision、动作治理和公司级记忆由 OntoCore 负责；项目执行由 DeliveryHub 或 Plane、Jira、飞书、Linear 等外部系统负责。

新的模块级需求基线已按 SignalHub / OntoCore / DeliveryHub 分工拆到 [SignalHub Module Requirements Index](./signalhub-requirements/00-index.md)。后续产品设计和研发拆解优先使用该目录；旧 `docs/product-modules/*` 作为历史设计参考保留。

## 4. 7 段创新闭环

### 4.1 Signal Intake 机会信号入口

接收频道讨论、外部扫描服务、OntoCore 反馈、DeliveryHub 复盘和业务数据异常。每个 SignalCandidate 都必须保留来源、证据、权限、相关频道和建议动作。

### 4.2 Sensemaking 认知消化

AI 每天对频道内外信息做 Daily Diff，输出判断变化、假设变化、主题升温、知识缺口和建议动作。Sensemaking 会调用 OntoCore 查询本体、案例、历史约束和权限可见上下文。

### 4.3 Opportunity Radar 机会雷达

SignalHub 把多个 SignalCandidate 聚合成可审阅的机会工作空间，而不是直接变成 Idea。正式 Opportunity 由 OntoCore 管理，SignalHub 展示热度、证据强度、影响范围、知识缺口、相关频道、推荐 Owner 和 OntoCore 同步状态。

### 4.4 Idea Incubation Idea 孵化

机会被人确认后进入 Idea 池。Idea 页面沉淀问题定义、目标对象、证据图、假设账本、反证、表情反馈、知识引用、实验建议和成熟度评分。

### 4.5 Validation Lab 调研论证

AI 对 Idea 做结构化调研，区分事实、证据支持判断、AI 推断、待验证假设和反例。输出推进建议：放弃、继续观察、先实验或进入立项。

### 4.6 Project Initiation 立项网关

成熟 Idea 或 OntoCore Decision 生成可审批交付交接包，包含 Project Charter、BusinessCase 引用、PRD 草案、服务蓝图、Backlog 建议、风险、指标和知识引用。审批后通过 OntoCore action/policy 合同推送 DeliveryHub 或外部项目管理系统。

### 4.7 Learning Loop 复盘学习

项目上线后，SignalHub 接收 DeliveryHub 或外部项目系统的状态和指标回写，生成复盘工作空间，组织人和 AI 复盘，并把学习提案同步到 OntoCore。

## 5. 关键对象流转

```text
ChannelMessage / ExternalSignal / OntoCoreCallback / DeliveryCallback
-> SignalCandidate in SignalHub
-> ReviewedSignal in OntoCore
-> Opportunity in OntoCore + SignalHub projection
-> Opportunity workspace drafts in SignalHub
-> BusinessCase / Decision in OntoCore
-> Idea / validation / action request
-> DeliveryHub project or external project handoff
-> Release / Outcome / Retrospective
-> Learning / KnowledgePR / MemoryObservation in OntoCore
```

每次对象升级必须有审计事件。涉及外部写入时进入 Workflow Outbox，由 worker 执行，并保留幂等键、运行记录、失败重试和 dead-letter。

## 6. 最小可用体验

MVP 不追求全自动创新，而是验证四个关键假设：

1. 自然讨论和外部信号可以稳定生成有价值的 Signal。
2. SignalCandidate 可以被聚合为可判断的机会工作空间，并同步为 OntoCore Opportunity。
3. Opportunity 可以通过 AI 调研、论证和人类确认变成更靠谱的 Idea、BusinessCase 或 Decision。
4. Decision 可以生成可审批交付交接包，并在 DeliveryHub 或外部项目上线后完成复盘学习回流。

## 7. 对标最佳实践吸收

- Productboard：把客户反馈和洞察关联到 feature/idea，并用于排序。
- Opportunity Solution Tree：以目标结果为中心组织机会、方案和实验。
- Atlassian Projects/Confluence：让项目状态、风险、决策和知识上下文透明。
- Miro Innovation Workspace：把 discovery、definition、delivery 放在同一协作空间。
- OpenAI Agents SDK：agent 需要 tools、handoff、guardrails 和 tracing。
- NIST AI RMF：AI 能力必须按 Govern、Map、Measure、Manage 进入治理闭环。
- DORA：AI 提效必须同时监控交付稳定性、返工率和质量，而不是只看产出数量。
