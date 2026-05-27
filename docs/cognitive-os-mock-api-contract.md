# Cognitive OS Mock API 契约

## 当前实现

前端已经加入本地 mock API，路径为 [mockApi.ts](../apps/cognitive-os/src/domain/mockApi.ts)。它不是临时散落的 `localStorage` 写法，而是未来真实后端的同构边界。

核心导出：

- `createInitialCognitiveOsSnapshot()`：生成完整初始工作区。
- `normalizeCognitiveOsSnapshot()`：迁移旧 snapshot，补齐缺失字段。
- `createBrowserSnapshotStorage()`：浏览器 `localStorage` 适配器。
- `createMemorySnapshotStorage()`：测试和非浏览器环境适配器。
- `createCognitiveOsMockApi()`：应用层调用入口。

## API 方法

```ts
interface CognitiveOsMockApi {
  loadSnapshot(): Promise<CognitiveOsSnapshot>;
  saveSnapshot(snapshot: CognitiveOsSnapshot): Promise<CognitiveOsSnapshot>;
  patchSnapshot(patch: Partial<CognitiveOsSnapshot>): Promise<CognitiveOsSnapshot>;
  appendAuditEvent(event: AuditEvent, limit?: number): Promise<CognitiveOsSnapshot>;
  clearSnapshot(): Promise<CognitiveOsSnapshot>;
}
```

## 前端接入方式

[App.tsx](../apps/cognitive-os/src/App.tsx) 现在在启动时执行：

1. `loadSnapshot()`：恢复频道、消息、Idea、审批状态、工单状态、连接器作业和审计事件。
2. 将 snapshot 注入 React state。
3. 当关键 state 变化时，组装新的 `CognitiveOsSnapshot` 并调用 `saveSnapshot()`。

这意味着以下交互刷新后仍保留：

- 当前视图、选中频道、选中 Idea、频道智能链接和目标项目管理系统。
- 频道内发送的新消息和 AI 插话。
- 频道知识包审批状态。
- Idea 候选是否进入 Idea 中心。
- Idea 调研论证状态。
- 立项包提交/批准状态。
- AI 工单状态变更。
- 连接器配置、作业和回执。
- Workflow Outbox：知识包同步、执行学习同步、项目交接、Agent 执行和人工审批归档等异步自动化意图。
- Workflow Worker Runs：outbox 批量执行记录、逐项回执和成功/失败/阻塞统计。
- AI 事件抽屉的审计事件。

## 后端资源边界

当前已经补充 [backendResources.ts](../apps/cognitive-os/src/domain/backendResources.ts)，用于把一个完整 snapshot 投影成真实后端可落库的资源集合，而不是继续把所有状态理解成一个大 JSON。

第一版后端服务骨架已经放在 [server](../apps/cognitive-os/server)，详见 [后端服务骨架](./cognitive-os-backend-service.md)。它使用同一套领域模型，先提供内存 store，后续可替换为数据库 repository。

后端现在也提供 `FileWorkspaceStore`。设置 `WORKSPACE_STORE_FILE` 后，workspace snapshot 会写入本地 JSON 文件，作为数据库落地前的第一版持久化边界。

前端现在通过 [backendApi.ts](../apps/cognitive-os/src/domain/backendApi.ts) 选择数据源：

- 未配置 `VITE_COGNITIVE_OS_API_BASE_URL`：继续使用 localStorage mock。
- 配置 `VITE_COGNITIVE_OS_API_BASE_URL=http://127.0.0.1:4180`：通过后端 snapshot API 读写。
- `VITE_COGNITIVE_OS_WORKSPACE_ID` 用于指定 workspace，默认是 `default`。

在 backend mode 下，关键工作流按钮还会优先调用 `createCognitiveOsBackendCommandApi()`：

- `channel_knowledge_packet_review`：频道知识包批准/驳回，并写入知识同步 outbox。
- `channel_idea_candidate_review`：频道 Idea 候选接受/驳回，并沉淀为 Idea 与候选知识。
- `idea_research_complete`：确认 AI 调研论证，并更新 Idea 状态。
- `action_decision`：高风险行动批准/驳回。
- `project_submit`：一键从 Idea 生成并提交立项包。
- `project_approve`：批准立项包并写入项目交接 outbox。
- `work_order_transition`：批准、启动或完成生产工单，并在启动时写入 Agent Run outbox。
- `learning_sync`：同步已完成工单的执行学习，并写入知识同步 outbox。
- `runConnectorJob(jobId)`：调用后端 connector job route，执行真实 Generic adapter，并用返回 snapshot 刷新连接器作业与 handoff 状态。

命令返回新的 snapshot、审计事件、导航效果和本次新增 outbox intents；本地 mock 模式仍走前端同构领域命令。

核心资源集合：

| 资源集合 | 聚合根 | 写入模型 | 典型 API |
| --- | --- | --- | --- |
| `channels` | `Channel` | command controlled | `GET /api/workspaces/:workspaceId/channels` |
| `channel_members` | `ChannelMember` | approval required | `POST /api/workspaces/:workspaceId/channels/:channelId/members` |
| `channel_messages` | `ChannelMessage` | append-only audit | `POST /api/workspaces/:workspaceId/channels/:channelId/messages`；支持同频道 `replyToMessageId` 引用回复 |
| `cognitive_diffs` | `CognitiveDiff` | command controlled | `POST /api/workspaces/:workspaceId/channels/:channelId/daily-diffs` |
| `actions` | `ActionItem` | approval required | `PATCH /api/workspaces/:workspaceId/actions/:actionId/decision`; action rows should preserve `origin.sourceRefs` for traceability |
| `knowledge_candidates` | `KnowledgeCandidate` | approval required | `GET /api/workspaces/:workspaceId/knowledge-candidates` |
| `channel_knowledge_packets` | `ChannelKnowledgePacket` | approval required | `POST /api/workspaces/:workspaceId/channels/:channelId/knowledge-packets/:packetId/review` |
| `production_work_orders` | `ProductionWorkOrder` | command controlled | `PATCH /api/workspaces/:workspaceId/production-work-orders/:workOrderId/transition` |
| `workflow_outbox_items` | `WorkflowOutboxItem` | outbox worker | `POST /api/workflow-outbox/run-batch` |
| `workflow_outbox_worker_runs` | `WorkflowOutboxWorkerRun` | append-only audit | `GET /api/workflow-outbox/worker-runs` |
| `audit_events` | `AuditEvent` | append-only audit | `GET /api/workspaces/:workspaceId/audit-events` |

这组资源目录已在“连接器作业”页面展示，方便从前端原型直接过渡到后端服务设计。

## 测试覆盖

测试文件为 [mockApi.test.ts](../apps/cognitive-os/src/domain/mockApi.test.ts)，覆盖三类风险：

- 初始 snapshot 是否包含完整聚合根。
- 部分或旧版本 snapshot 是否能迁移，且不丢弃用户 workflow 状态。
- mock API 是否能跨 storage 读写并追加审计事件。

## 替换为真实后端的路径

后续接真实后端时，前端调用层可以保持不变，替换 `createCognitiveOsMockApi()` 的实现即可。

业务动作建议通过 Workflow Command 层进入后端，而不是让 UI 直接拼写状态变化。当前命令层见 [Workflow Command 层设计](./cognitive-os-workflow-command-layer.md)。

推荐服务端 API：

```ts
POST /api/workspaces/:workspaceId/commands/action-decision
POST /api/workspaces/:workspaceId/commands/validation-experiment-action-queue
POST /api/workspaces/:workspaceId/commands/research-playbook-task-action-queue
POST /api/workspaces/:workspaceId/commands/channel-knowledge-packet-review
POST /api/workspaces/:workspaceId/commands/channel-idea-candidate-review
POST /api/workspaces/:workspaceId/commands/idea-research-complete
POST /api/workspaces/:workspaceId/commands/project-submit
POST /api/workspaces/:workspaceId/commands/project-approve
POST /api/workspaces/:workspaceId/commands/work-order-transition
POST /api/workspaces/:workspaceId/commands/learning-sync
GET /api/workspaces/:workspaceId/snapshot
PUT /api/workspaces/:workspaceId/snapshot
PATCH /api/workspaces/:workspaceId/snapshot
POST /api/workspaces/:workspaceId/audit-events
POST /api/knowledge/intake
POST /api/project-handoffs
POST /api/connector-jobs/:jobId/run
POST /api/connector-jobs/:jobId/retry
POST /api/workflow-outbox/:itemId/run
POST /api/workflow-outbox/:itemId/retry
POST /api/workflow-outbox/run-batch
GET /api/workflow-outbox/worker-runs
POST /api/agent-runs
POST /api/human-approval-records
GET /api/workspaces/:workspaceId/channels/:channelId/governance-policy
POST /api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision
GET /api/health
GET /api/readiness
GET /api/workspaces/:workspaceId/backend-resources
POST /api/connectors/generic/projects
POST /api/connector-jobs/:jobId/run
```

生产级实现建议：

- 使用事件日志保存所有状态变化，snapshot 作为读模型。
- 使用 workspace/tenant 维度隔离数据。
- 对高风险 AI 动作引入审批 token，避免绕过频道管理员，并把审批记录写入 human approval outbox。
- 为知识库同步、项目管理连接器、Agent runtime 作业和人工审批归档加入幂等键。
- 给每个外部回执保留 request payload、response summary 和错误原因。
- 给每次 worker 批量执行保留 run id、触发者、时间、逐项结果、阻塞原因、dead-letter 结果、批次审计轨迹和聚合统计。
- 第一版真实 connector 先采用 Generic HTTP adapter：向 `GENERIC_PM_CONNECTOR_URL` 发起 `POST`，传递 `Idempotency-Key`，并把远端响应映射为 `ProjectManagementConnectorReceipt`。
