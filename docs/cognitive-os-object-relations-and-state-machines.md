# SignalHub 对象关系图与状态机

本文件描述当前仓库的对象关系。旧代码路径仍使用 `Cognitive OS`，但产品命名和边界已更新为 [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md)：当前仓库是 `SignalHub`，正式语义和决策核心是 `OntoCore`，项目执行和交付反馈由 `DeliveryHub` 或外部项目系统负责。

## 总体对象关系

```mermaid
flowchart LR
  Channel[频道 Channel] --> Member[成员 ChannelMember]
  Channel --> Message[消息 ChannelMessage]
  Channel --> Section[频道分组 ChannelSection]
  Message --> Thread[频道线程 ChannelThread]
  Message --> Discussion[频道讨论 ChannelDiscussion]
  Thread --> Discussion
  Channel --> PinnedItem[置顶项 ChannelPinnedItem]
  Discussion --> Signal[Signal]
  Discussion --> IdeaFromDiscussion[IdeaRecord]
  Channel --> Topic[主题 Topic]
  Channel --> Diff[Daily Diff CognitiveDiff]
  Message --> Summary[频道总结 ChannelSummarySnapshot]
  Topic --> Summary
  Diff --> Summary
  Summary --> Packet[频道知识包 ChannelKnowledgePacket]
  Summary --> IdeaCandidate[Idea 候选 ChannelIdeaCandidate]
  Packet --> KB[(OntoCore)]
  IdeaCandidate --> Idea[IdeaRecord]
  Idea --> Research[IdeaResearchDossier]
  Research --> Package[ProjectInitiationPackage]
  Package --> Pipeline[ProductionPipeline]
  Pipeline --> WorkOrder[ProductionWorkOrder]
  WorkOrder --> Learning[WorkOrderLearningEntry]
  Learning --> KB
  Package --> Handoff[ProjectHandoffPayload]
  Handoff --> ConnectorJob[Connector Job]
  ConnectorJob --> PM[(DeliveryHub / 项目管理系统)]
  Packet --> Outbox[WorkflowOutboxItem]
  WorkOrder --> Outbox
  Handoff --> Outbox
  Outbox --> WorkerRun[WorkflowOutboxWorkerRun]
  Action[ActionItem] --> Audit[AuditEvent]
  Action --> Outbox
  Packet --> Audit
  IdeaCandidate --> Audit
  Research --> Audit
  WorkOrder --> Audit
  ConnectorJob --> Audit
  WorkerRun --> Audit
```

这个图的核心不是“把所有内容都变成文档”，而是把沟通中隐含的关系、结构、模式、场景和判断依据，变成后续 AI 能继续使用的对象关系。

Opportunity Discovery P0 会把 `SignalCandidate -> OntoCore Opportunity -> Idea / Decision` 中间层产品化为独立工作面，而不是继续让原始讨论直接跳到 Idea。专题设计见 [Opportunity Management Overview](./opportunity-management/00-overview-and-boundaries.md)。该层新增的 `SignalCandidateReviewState`、`SignalClusterSuggestion`、`OpportunityWorkspaceProjection`、`OpportunityCanvasDraftSection`、`OpportunityClaimDraft`、`OpportunityBusinessCaseDraft`、`SignalHubDecisionDraft` 和 `OntoCoreSyncReceipt` 都属于 SignalHub 的发现过程状态；ReviewedSignal、Opportunity、BusinessCase、Decision、ActionRequest、官方知识抽取、本体对象发布、动作治理和公司级记忆由 OntoCore 承担，项目执行状态由 DeliveryHub 或外部项目系统承担。

P0 目标关系摘要：

```mermaid
flowchart LR
  Message[ChannelMessage] --> Candidate[SignalCandidate]
  Diff[CognitiveDiff] --> Candidate
  Scan[ExternalScan] --> Candidate
  Candidate --> Review[SignalCandidateReviewState]
  Candidate --> Cluster[SignalClusterSuggestion]
  Review --> Sync[OntoCoreSyncReceipt]
  Cluster --> Sync
  Sync --> ReviewedSignal[ReviewedSignal in OntoCore]
  ReviewedSignal --> Opportunity[Opportunity in OntoCore]
  Opportunity --> Projection[OpportunityWorkspaceProjection in SignalHub]
  Projection --> Canvas[OpportunityCanvasDraftSection]
  Projection --> Claim[OpportunityClaimDraft]
  Claim --> BusinessCaseDraft[OpportunityBusinessCaseDraft]
  BusinessCaseDraft --> DecisionDraft[SignalHubDecisionDraft]
  DecisionDraft --> Decision[Decision in OntoCore]
  Decision --> Idea[IdeaRecord / validation]
  Decision --> ActionRequest[ActionRequest in OntoCore]
  ActionRequest --> Delivery[(DeliveryHub / External Project System)]
```

P1 频道协作关系摘要：

```mermaid
flowchart LR
  Channel --> Message
  Message --> Thread
  Message --> Discussion
  Thread --> Discussion
  Channel --> PinnedItem
  Discussion --> Signal
  Discussion --> Idea
```

## 频道状态机

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Decision: 讨论形成候选决策/管理员要求确认
  Decision --> Execution: 立项或行动通过
  Execution --> Review: 工单/实验产生结果
  Review --> Active: 经验回流后继续讨论
  Active --> Archived: 频道关闭
  Review --> Archived: 议题结束
```

频道内 AI 参与模式独立于频道状态：

- `观察`：只捕获信息，不主动插话。
- `响应`：被明确提及时回应。
- `协作`：可在满足治理规则时主动建议。
- `主持`：可推动总结、议程和后续动作，但高风险动作仍需确认。

## 频道线程与讨论状态机

线程状态：

```mermaid
stateDiagram-v2
  [*] --> open: 从频道消息创建
  open --> resolved: 结论明确或行动已转出
  resolved --> open: 继续出现新信息
```

线程保存根消息、参与者、关注者、回复计数和链接对象。P1 的线程创建继承频道写权限，后续可扩展独立的 follow、unread 和 resolve 命令。

讨论状态：

```mermaid
stateDiagram-v2
  [*] --> open: 从消息、线程或业务来源创建
  open --> decision_pending: 需要确认决策或结论
  decision_pending --> closed: 结论落到 Signal、Idea、验证计划或决策记录
  open --> closed: 无需单独决策即可关闭
  closed --> archived: 频道运营归档
```

讨论是频道下的聚焦子空间，保留 `sourceRefs`、参与者、敏感级别、结论类型和链接对象。它不能放宽父频道权限，只能在频道权限内进一步收紧参与范围。

## 知识包状态机

```mermaid
stateDiagram-v2
  [*] --> pending_admin_review: AI 从频道总结生成
  pending_admin_review --> approved_for_sync: 频道管理员确认
  pending_admin_review --> rejected: 管理员驳回
  approved_for_sync --> [*]: 同步到 OntoCore
  rejected --> [*]
```

治理要点：

- 推荐内容必须符合频道权限。
- 同步到 OntoCore 前由频道管理员确认。
- 每个知识包必须保留 `traceability`，能回到消息、主题、diff、Idea。

## Idea 候选与 Idea 状态机

```mermaid
stateDiagram-v2
  [*] --> suggested: AI 从频道知识包启发
  suggested --> accepted_for_research: 人类确认进入 Idea 中心
  suggested --> rejected: 人类驳回
  accepted_for_research --> IdeaResearching
  IdeaResearching --> IdeaResearched: 调研论证完成
  IdeaResearched --> ProjectDraftCreated: 生成立项包
  ProjectDraftCreated --> ApprovedProject: 立项批准
  ApprovedProject --> InProduction: 进入生产 pipeline
  InProduction --> Completed: 上线和复盘完成
  InProduction --> Archived: 停止推进
```

对应产品行为：

- 频道内只展示“候选”，确认后才进入 Idea 中心。
- Idea 中心负责调研论证、可行性评分和是否进入项目。
- 立项通过后，生产 pipeline 自动拆解工作流和 AI 工单。

## 调研论证状态机

```mermaid
stateDiagram-v2
  [*] --> ready_for_human_review: AI 汇总内外部信号
  ready_for_human_review --> completed: 产品负责人确认
  ready_for_human_review --> rejected: 判断不可行
  completed --> [*]: 允许生成/提交立项包
  rejected --> [*]
```

判断维度：

- 内部信号：频道讨论、主题、Daily Diff、已有知识候选。
- 外部信号：市场、竞品、行业实践、法规、可采购资源。
- 可行性建议：推进立项、先做实验、继续研究、不推进。

## 立项包状态机

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> pending_approval: 质量门通过后提交
  draft --> draft: 质量门阻塞，补证据/指标/风险
  pending_approval --> approved: 项目管理员批准
  pending_approval --> rejected: 项目管理员驳回
  approved --> [*]: 可交接 DeliveryHub/外部项目系统并进入生产
  rejected --> [*]
```

质量门最少检查：

- 证据强度足够。
- 假设状态清楚。
- 成功指标可观测。
- 风险有处理路径。
- 知识链接可追溯。

## 生产 Pipeline 和 AI 工单状态机

Pipeline 生命周期：

```mermaid
stateDiagram-v2
  [*] --> needs_project_approval
  needs_project_approval --> waiting_project_approval: 已提交立项
  waiting_project_approval --> ready_for_production: 已批准
  ready_for_production --> blocked: 关键阶段门未通过
  ready_for_production --> [*]: 生产完成
```

AI 工单状态：

```mermaid
stateDiagram-v2
  [*] --> awaiting_human
  awaiting_human --> ready: 人类批准
  ready --> running: AI 开始执行
  running --> completed: 验收产物
  running --> blocked: 执行失败/权限不足
  blocked --> awaiting_human: 请求人类介入
```

工单执行结果会产生 `WorkOrderLearningEntry`，进入知识回流和复盘闭环。

## 项目管理连接器状态机

```mermaid
stateDiagram-v2
  [*] --> queued: 创建交接作业
  queued --> running: 开始调用连接器
  running --> succeeded: 外部系统接受
  running --> failed: 临时失败
  running --> blocked: 缺配置/权限/审批
  failed --> queued: 重试
  blocked --> queued: 配置修复后重试
  succeeded --> [*]
```

连接器不是 SignalHub 的核心生产系统，而是边界适配层。它应该只负责：

- 校验目标系统配置。
- 转换立项包和 pipeline payload。
- 创建外部项目、任务、里程碑或飞书事项。
- 回写 receipt 和审计事件。

## Workflow Outbox 状态机

```mermaid
stateDiagram-v2
  [*] --> queued: command 产生外部副作用意图
  queued --> running: worker 获取执行权
  running --> succeeded: 目标系统接受
  running --> failed: 临时失败且未达上限
  running --> blocked: 权限/策略/幂等阻塞
  failed --> queued: 到达 nextAttemptAt 后重试
  blocked --> queued: 人工修复或策略解除后重试
  failed --> dead_letter: 达到 maxAttempts
  dead_letter --> [*]: 人工排查或离线补偿
  succeeded --> [*]
```

运营要点：

- 每个 outbox item 必须有稳定 `idempotencyKey`。
- worker 批次会生成 `WorkflowOutboxWorkerRun`，记录逐项回执和批次审计。
- 旧数据中残留的重复幂等键会被阻塞，并写入结构化 `blockedReason`。
- dead-letter 不是失败消失，而是明确进入人工排查队列。

## 权限和确认点

| 动作 | 默认触发方 | 是否需要人确认 | 确认人 |
| --- | --- | --- | --- |
| AI 在频道观察 | AI | 否，除非频道关闭观察 | 频道管理员 |
| AI 主动插话 | AI | 视频道 AI mode 和风险等级 | 频道管理员 |
| 知识包同步 | AI 建议 | 是 | 频道管理员 |
| Idea 候选进入研究 | AI 建议 | 是 | 频道管理员/产品负责人 |
| 调研论证完成 | AI 准备 | 是 | 产品负责人 |
| 立项包提交/批准 | 人或 AI 建议 | 是 | 项目 owner/项目管理员 |
| AI 工单开始执行 | AI 建议 | 视风险等级 | 业务负责人/工单 owner |
| DeliveryHub/外部项目系统交接 | AI 或人 | 高风险时需要 | 平台管理员/项目管理员 |
| 跨频道关联推荐 | AI 建议 | 是 | 来源频道管理员 + 目标频道管理员 |
| Workflow dead-letter 重新入队 | Worker/管理员 | 是 | 系统管理员/连接器 owner |
