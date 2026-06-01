# Cognitive OS AI 原生创新平台产品设计总览

## 1. 产品定位

Cognitive OS 是 AI 原生组织的创新操作系统，负责把机会信号、组织讨论、AI 认知消化、Idea 孵化、调研论证、立项交接和复盘学习串成一个可治理的闭环。

它不替代三个系统：

- 不替代知识管理/本体平台：长期可靠知识、领域本体、概念关系和知识消化由独立平台承担。
- 不替代项目管理系统：Plane、Jira、飞书等继续负责生产调度和任务执行。
- 不替代外部扫描服务：爬取、解析和外部信息采集独立运行，Cognitive OS 接收结构化结果。

Cognitive OS 的独特职责是保存“创新过程”本身：谁提出了什么、为什么判断改变、哪些证据支持或反驳、何时决定立项、上线结果如何改变后续方法。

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

补充方向：频道能力后续按 `Channel Collaboration Suite` 方案演进，吸收 Slack、Mattermost 和 Rocket.Chat 的频道、线程、讨论、Canvas、Lists、Playbooks、工作流命令、外部协作和权限治理能力，但不把 Cognitive OS 改造成普通 IM。详细设计见 [Channel Collaboration Suite Detailed Design](./superpowers/specs/2026-05-28-channel-collaboration-suite-design.md)；Canvas 和 Lists 的 Slack-like 工具形态、以及工具区和孵化流程区拆分，见 [Channel Tools And Lifecycle Interaction Design](./superpowers/specs/2026-05-28-channel-tools-and-lifecycle-interaction-design.md)。

Opportunity Management P0 负责补齐 Signal 与 Idea 之间的关键中轴：Signal Radar、Opportunity Hub、Opportunity Canvas、Argument Board、Business Case、Decision Record，以及项目/结果接口。专题设计见 [Opportunity Management Overview](./opportunity-management/00-overview-and-boundaries.md)，实施拆解见 [Opportunity Management P0 Implementation Plan](./superpowers/plans/2026-06-01-opportunity-management-p0.md)。该部分明确保持职责边界：知识抽取和本体管理由外部知识/本体系统负责；项目管理执行由 Plane、Jira、飞书或 Linear 等外部系统负责；Cognitive OS 只保存创新过程状态、证据链、决策、治理、交接意图和回流结果。

## 4. 7 段创新闭环

### 4.1 Signal Intake 机会信号入口

接收频道讨论、外部扫描服务、知识平台反馈、项目复盘和业务数据异常。每个信号都必须保留来源、证据、权限、相关频道和建议动作。

### 4.2 Sensemaking 认知消化

AI 每天对频道内外信息做 Daily Diff，输出判断变化、假设变化、主题升温、知识缺口和建议动作。Sensemaking 会调用知识平台查询本体、案例和历史约束。

### 4.3 Opportunity Radar 机会雷达

系统把多个信号聚合成 Opportunity，而不是直接变成 Idea。机会雷达展示热度、证据强度、影响范围、知识缺口、相关频道和推荐 Owner。

### 4.4 Idea Incubation Idea 孵化

机会被人确认后进入 Idea 池。Idea 页面沉淀问题定义、目标对象、证据图、假设账本、反证、表情反馈、知识引用、实验建议和成熟度评分。

### 4.5 Validation Lab 调研论证

AI 对 Idea 做结构化调研，区分事实、证据支持判断、AI 推断、待验证假设和反例。输出推进建议：放弃、继续观察、先实验或进入立项。

### 4.6 Project Initiation 立项网关

成熟 Idea 生成可审批立项包，包含 Project Charter、Business Case、PRD 草案、服务蓝图、Backlog、风险、指标和知识引用。审批后推送项目管理系统。

### 4.7 Learning Loop 复盘学习

项目上线后，系统接收项目状态和指标回写，生成评估模型，组织人和 AI 复盘，并把学习条目同步到知识平台。

## 5. 关键对象流转

```text
ChannelMessage / ExternalSignal / KnowledgeCallback
-> Signal
-> CognitiveDiff
-> Opportunity
-> Idea
-> IdeaResearchDossier
-> ProjectInitiationPackage
-> ProjectHandoffPayload
-> ProductionWorkOrder
-> PostLaunchReviewSession
-> KnowledgeIntakePackage
```

每次对象升级必须有审计事件。涉及外部写入时进入 Workflow Outbox，由 worker 执行，并保留幂等键、运行记录、失败重试和 dead-letter。

## 6. 最小可用体验

MVP 不追求全自动创新，而是验证四个关键假设：

1. 自然讨论和外部信号可以稳定生成有价值的 Signal。
2. Signal 可以被聚合为可判断的 Opportunity。
3. Opportunity 可以通过 AI 调研变成更靠谱的 Idea。
4. Idea 可以生成可审批立项包，并在项目上线后完成复盘学习回流。

## 7. 对标最佳实践吸收

- Productboard：把客户反馈和洞察关联到 feature/idea，并用于排序。
- Opportunity Solution Tree：以目标结果为中心组织机会、方案和实验。
- Atlassian Projects/Confluence：让项目状态、风险、决策和知识上下文透明。
- Miro Innovation Workspace：把 discovery、definition、delivery 放在同一协作空间。
- OpenAI Agents SDK：agent 需要 tools、handoff、guardrails 和 tracing。
- NIST AI RMF：AI 能力必须按 Govern、Map、Measure、Manage 进入治理闭环。
- DORA：AI 提效必须同时监控交付稳定性、返工率和质量，而不是只看产出数量。
