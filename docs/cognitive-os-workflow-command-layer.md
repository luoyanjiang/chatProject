# Cognitive OS Workflow Command 层设计

## 为什么需要这一层

前端原型已经能完成频道讨论、知识包确认、Idea 研究、立项和生产 pipeline。但如果所有业务动作都写在 UI 事件处理函数里，后续接真实后端、审批流、知识库、项目管理系统时会变得很脆。

Workflow Command 层的目标是把“用户/AI 触发了什么动作、系统应该改哪些状态、产生什么审计事件、后续应该去哪里”整理成稳定的应用服务边界。

当前实现路径：

- 代码：[workflowCommands.ts](../apps/cognitive-os/src/domain/workflowCommands.ts)
- 测试：[workflowCommands.test.ts](../apps/cognitive-os/src/domain/workflowCommands.test.ts)

## Command 返回结构

每个 command 都返回同一种结构：

```ts
interface WorkflowCommandResult<Patch> {
  patch: Patch;
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  outboxItems: WorkflowOutboxItem[];
}
```

含义：

- `patch`：需要写入 snapshot 或后端读模型的状态变化。
- `auditEvent`：必须记录的可追溯事实。
- `effects`：给 UI、自动化调度器或下一步 workflow 使用的副作用建议。
- `outboxItems`：需要异步 worker 消费的外部动作意图，例如知识库同步、项目交接、Agent 执行。

现在支持的 effect：

```ts
type WorkflowEffect =
  | { type: 'focus_idea'; ideaId: string }
  | { type: 'open_view'; view: WorkflowOpenView };
```

后续可以扩展：

- `{ type: 'sync_knowledge_base'; packetId: string }`
- `{ type: 'queue_project_handoff'; packageId: string; targetSystem: string }`
- `{ type: 'start_agent_run'; agentRole: string; taskId: string }`
- `{ type: 'request_human_approval'; riskLevel: RiskLevel; approverRole: string }`

## 当前已抽出的命令

| Command | 触发场景 | 状态变化 | 后续效果 |
| --- | --- | --- | --- |
| `applyChannelKnowledgePacketReview` | 频道管理员确认/驳回知识包 | 更新 `channelKnowledgePacketStatuses` | 通过后进入知识输出，并生成知识库同步 outbox |
| `applyChannelIdeaCandidateReview` | 频道管理员确认/驳回 Idea 候选 | 更新候选状态；确认后 upsert Idea 和知识候选 | 聚焦新 Idea 并进入 Idea 中心 |
| `applyActionDecision` | 频道管理员批准/驳回行动项 | 更新 `actions` | L2/L3/L4 行动生成 human approval outbox |
| `applyValidationExperimentActionQueue` | Idea 调研页将验证实验加入行动队列 | upsert 带 `origin` 的 `ActionItem` 并写审计事件 | 保持当前页面，后续由行动建议/审批/复盘视图消费 |
| `applyResearchPlaybookTaskActionQueue` | Idea 调研页将 Playbook 调研任务加入行动队列 | upsert 带 `ResearchPlaybookTask` origin 的 `ActionItem` 并写审计事件 | L2/L3/L4 任务先标记 `NeedsHuman`，生成 human approval outbox，并把关联 `agent_run` 置为 blocked；审批通过后放行同一 Agent Run；同时保留 `researchTaskId`、`playbookId`、`skillId`、`sourceRefs`；worker 成功消费 `agent_run` 后物化 `AgentRuntimeRun`、关闭来源行动并补完成审计 |
| `applyAgentResearchArtifactAcceptance` | 产品负责人/频道管理员采纳 Agent 调研产物 | 将 `AgentRuntimeResearchArtifact` 转成 Idea 证据和风险，并写 `agent_research_artifact.accepted` 审计事件 | 聚焦当前 Idea，留在 Idea 中心继续确认验证档案 |
| `applyIdeaResearchCompletion` | 产品负责人确认 AI 调研论证 | 更新 dossier 状态；更新 Idea 状态 | 进入立项包 |
| `applyProjectPackageSubmission` | 提交立项审批 | 更新项目状态 | 留在立项包 |
| `applyProjectPackageApproval` | 批准立项 | 更新项目状态 | 通过后进入生产 Pipeline，并生成项目交接 outbox |
| `applyProductionWorkOrderTransition` | 批准/启动/完成 AI 工单 | 更新 `workOrderOverrides` | 工单启动后生成 Agent runtime outbox |
| `applyWorkOrderLearningSync` | 知识管理员同步执行学习 | 更新 `learningEntryOverrides` | 生成知识库同步 outbox，回到知识输出视图 |

## 频道 Slash Command Registry

频道 composer 已加入轻量 command registry，用于把 Slack/Notion 风格的输入命令先解析为稳定预览，再逐步接入真实执行路径。当前 `/signal` 已接入执行：提交后会先生成频道消息，再复用“标记为信号”的领域逻辑创建 `Signal` 和 `signal.manual_marked` 审计事件。`/decision` 也已接入本地执行：提交后生成频道消息、`decision_pending` 讨论对象，并自动沉淀为 Canvas decision block。`/experiment` 已接入本地执行：提交后生成频道消息，并把 payload 沉淀到验证 List item。

当前 registry 支持：

| Slash command | 预览动作 | 风险等级 | 目标对象 |
| --- | --- | --- | --- |
| `/signal` | 标记为信号 | L1 | 频道信号 |
| `/idea` | 生成 Idea | L1 | Idea 候选 |
| `/research` | 发起调研 | L2 | AI 调研任务 |
| `/decision` | 记录决策 | L2 | 频道决策 |
| `/experiment` | 设计实验 | L2 | 验证实验 |

实现位置：

- 代码：[channelWorkflowCommands.ts](../apps/cognitive-os/src/domain/channelWorkflowCommands.ts)
- 测试：[channelWorkflowCommands.test.ts](../apps/cognitive-os/src/domain/channelWorkflowCommands.test.ts) 和 [App.channelSuite.test.tsx](../apps/cognitive-os/src/App.channelSuite.test.tsx)
- 计划：[2026-05-30-channel-workflow-commands-implementation.md](./superpowers/plans/2026-05-30-channel-workflow-commands-implementation.md)

当前 slice 已覆盖 registry、parser、composer preview，本地 `/signal`、`/decision`、`/experiment` 执行，以及 `/idea`、`/research` 的领域执行器。`/idea` 会把频道命令消息转成 accepted-for-research Idea 和候选知识条目；`/research` 会把频道命令消息转成 `ResearchPlaybookTask` 行动与 `agent_run` outbox，L2/L3/L4 调研任务会同步进入 `NeedsHuman` 和 human approval outbox，关联 `agent_run` 会先以 `manual_block` 阻断，待审批通过后再回到 queued。后端模式已通过 `POST /api/workspaces/:workspaceId/channels/:channelId/commands` 承接 `/signal`、`/idea`、`/research`、`/decision`、`/experiment` 的组合写入，保证源消息、衍生 workflow 资源和审计在同一命令边界内落库；每个业务审计事件都会在 `metadata.sourceRefs` 保留 `channel:*`、`channel-command:/*` 和 `channel-message:*`，AI 事件抽屉会直接展示这些引用，便于从审计、详情页或后续 AI 复盘追回原始频道消息。

## 与 UI 的关系

App 现在只做四件事：

1. 收集当前页面上下文和 actor。
2. 调用 workflow command。
3. 把 `patch` 写入 React state，随后自动持久化到 snapshot。
4. 执行 `effects`，例如打开某个视图或聚焦某个 Idea。

这意味着后续把 React state 换成真实后端时，UI 层不用重新理解业务规则。

## 与真实后端的关系

后端服务可以复用同样的命令语义：

```ts
POST /api/workflow-commands
{
  command: 'channel_idea_candidate.review',
  actor: { id: 'user-1', role: '频道管理员' },
  targetId: 'cic-channel-sales-2026-05-21',
  decision: 'accept',
  idempotencyKey: 'workspace-1:cic-channel-sales-2026-05-21:accept'
}
```

服务端执行后返回：

```ts
{
  patch: { ... },
  auditEvent: { ... },
  effects: [
    { type: 'focus_idea', ideaId: 'idea-channel-sales-2026-05-21' },
    { type: 'open_view', view: 'ideas' }
  ]
}
```

生产级建议：

- command 必须有 `idempotencyKey`，防止重复点击或重试产生重复外部动作。
- 高风险 command 先进入审批队列，关联 outbox item 以结构化 `blockedReason` 阻断，批准后再放行执行。
- `effects` 不应直接做不可逆外部写入，而是进入 outbox，由 worker 异步处理。
- 所有 command 必须落审计事件，审计事件不可由 UI 伪造。

## 下一步演进

当前已加入 `Workflow Outbox`：

- 知识库同步 outbox：知识包批准后生成同步作业。
- 执行学习同步 outbox：AI 工单完成后形成的学习条目，人工确认同步时进入知识库作业。
- 项目管理 outbox：立项批准后生成外部项目系统交接作业。
- Agent run outbox：AI 工单从 `ready` 启动到 `running` 时生成执行作业；即使该工单先经过人工批准，真正启动时仍进入 agent runtime。
- Human approval outbox：L2/L3/L4 风险行动在进入行动队列或被批准/驳回时生成审批记录，审批通过会放行同一 ActionItem 的 blocked `agent_run`，便于异步归档、通知或回调外部系统。

Outbox 当前支持：

- 幂等入队：按 `idempotencyKey` 去重，重复 command 不会制造重复外部动作。
- 状态流转：`queued -> running -> succeeded/failed/blocked/dead_letter`，失败未达上限时计算 `nextAttemptAt`，达到 `maxAttempts` 后进入 dead-letter。
- 阻塞原因：`blockedReason` 使用结构化 code 和 message 表达策略阻塞、外部依赖、重复幂等键等原因。
- Worker 批次执行：操作台可一次处理所有 `queued` 意图，并生成 `WorkflowOutboxWorkerRun`，保留成功、失败、阻塞、逐项回执、重试状态和 `auditTrail`。
- 批次审计：worker run 记录 `batch_started`、`item_succeeded`、`item_failed`、`item_blocked` 和 `batch_completed`，后续可直接落库为 append-only 审计流水。
- 操作台观察：连接器作业页面展示 outbox 总数、排队、运行、完成、失败、阻塞、dead-letter 和可重试数量。

这样系统会从“可交互原型”进一步变成“有可靠事件、可异步执行、可审计恢复”的 AI 原生组织操作系统。
