# SignalHub 数据模型与持久化设计

## 设计目标

SignalHub 是 NexaOS 的企业沟通、信号发现和机会识别平台。旧文档和代码路径仍可能使用 `Cognitive OS`，但产品边界已校正为 [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md) 中的 `SignalHub`。

SignalHub 不是普通的协作 IM，也不是 OntoCore 的知识/本体前端。它要把讨论、AI 观察、每日变化、SignalCandidate、机会工作空间、论证草案、交付交接意图和复盘反馈串成一个可追踪的发现闭环。因此数据模型按“可被 AI 继续推理”和“可被人治理确认”两个原则组织：

- 每个关键对象都保留来源、状态、证据和审计事件，避免 AI 生成内容脱离上下文。
- 频道讨论是默会知识捕获入口，OntoCore 是语义、知识、决策、动作与治理核心，DeliveryHub 或外部项目管理系统是生产执行系统。
- 前端当前先用本地 mock API 持久化，后续替换为真实后端时保持同一组聚合根和 API 语义。

## 聚合根

| 聚合根 | 代码类型 | 职责 | 关键关系 |
| --- | --- | --- | --- |
| 频道 | `Channel` | IM 工作空间、主题讨论、AI 参与规则入口 | 拥有成员、消息、主题、Daily Diff、行动建议 |
| 频道成员 | `ChannelMember` | 人类成员、AI 角色、频道管理员 | 绑定频道；管理员控制知识同步与 AI 建议 |
| 频道消息 | `ChannelMessage` | 人类沟通记录和 AI 插话记录 | 绑定频道；可引用同频道消息；可触发总结、知识包、Idea 候选 |
| 频道分组 | `ChannelSection` | 左侧频道导航分组、顺序和折叠状态 | 绑定 workspace；P1 作为频道协作套件的导航资源 |
| 频道线程 | `ChannelThread` | 从消息派生的回复分支、关注和未读上下文 | 绑定频道和根消息；可连接讨论、Signal、Idea |
| 频道讨论 | `ChannelDiscussion` | 从消息、线程或业务来源创建的聚焦讨论空间 | 绑定频道；保留来源 refs、参与者、敏感级别和结论对象 |
| 频道置顶项 | `ChannelPinnedItem` | 频道内消息、线程、讨论、决策和生命周期对象的快捷入口 | 绑定频道；按 `sourceRef` 去重并进入审计 |
| 频道 Canvas | `ChannelCanvas` | 机会发现、Idea 验证、立项准备和复盘的长期结构化上下文 | 绑定频道；由模板物化，权限继承频道 |
| Canvas 内容块 | `ChannelCanvasBlock` | 证据、假设、决策、实验和立项引用等轻量内容块 | 绑定 Canvas 和频道；保留来源 refs 与生命周期对象链接 |
| 频道 List | `ChannelList` | 信号、实验、决策和风险等 pre-handoff 工作表 | 绑定频道；字段 schema 随模板生成 |
| List 条目 | `ChannelListItem` | 结构化工作项、实验或决策记录 | 绑定 List 和频道；后续可转 ActionItem、立项任务或证据 |
| 主题 | `Topic` | 跨频道主题生命周期与热度 | 可关联多个频道，是检索和总结的结构化线索 |
| 认知变化 | `CognitiveDiff` | 每日与历史对比后的变化信号 | 绑定频道；进入知识候选和 Idea 论证 |
| 行动项 | `ActionItem` | AI 触发或复盘产生的后续动作 | 受风险等级和人工审批约束；通过 `origin` 追溯到 Idea、验证实验、Daily Diff 或复盘来源 |
| 频道知识包 | `ChannelKnowledgePacket` | 面向 OntoCore 的同步单元 | 从频道总结生成；需管理员确认 |
| 频道 Idea 候选 | `ChannelIdeaCandidate` | 从讨论/知识包启发出的新机会 | 确认后进入 Idea 中心 |
| Idea | `IdeaRecord` | 机会、假设、证据、反证、指标和风险的业务对象 | 可生成调研论证、立项包、生产 pipeline |
| Idea 调研论证 | `IdeaResearchDossier` | 内外部信号、可行性建议、实验建议和当次 Research Playbook 快照 | 完成后允许创建立项草案 |
| 立项包 | `ProjectInitiationPackage` | 一键转入 DeliveryHub 或外部项目系统前的产品/服务拆解入口 | 经质量门和人类批准后进入生产 |
| 生产 Pipeline | `ProductionPipeline` | 按业务领域知识自动拆出的工作流 | 生成 AI 工单、阶段门和交付物 |
| AI 工单 | `ProductionWorkOrder` | 可被 AI 执行或请求人类批准的生产任务 | 状态变化进入审计和复盘学习 |
| Agent 运行记录 | `AgentRuntimeRun` | AI 每次总结、插话、调研和工具调用的事实流水 | 绑定频道或 Idea；连接输入引用、输出引用和审计事件 |
| 学习条目 | `WorkOrderLearningEntry` | 从执行结果抽取的经验教训 | 可同步到 OntoCore |
| 连接器作业 | `ProjectManagementConnectorJob` | 与 DeliveryHub 或外部项目系统的交接任务 | 绑定目标系统、请求 payload 和回执 |
| Workflow Outbox | `WorkflowOutboxItem` | 知识同步、项目交接、Agent 执行等异步意图 | 由 command 产生，由 worker 消费 |
| Worker 执行记录 | `WorkflowOutboxWorkerRun` | 每次 outbox worker 批量执行的运行流水和逐项回执 | 绑定 outbox item、幂等键和执行结果 |
| 审计事件 | `AuditEvent` | 所有 AI/人类关键动作的事实日志 | 触发 AI 事件抽屉，也支撑追溯 |

## Snapshot 持久化

当前前端实现了一个版本化 snapshot，定义在 [mockApi.ts](../apps/cognitive-os/src/domain/mockApi.ts)：

```ts
interface CognitiveOsSnapshot {
  schemaVersion: 'cognitive-os.snapshot.v4';
  persistedAt: string;
  uiState: CognitiveOsUiState;
  channels: Channel[];
  channelMembers: ChannelMember[];
  channelMessages: ChannelMessage[];
  channelSections: ChannelSection[];
  channelThreads: ChannelThread[];
  channelDiscussions: ChannelDiscussion[];
  channelPinnedItems: ChannelPinnedItem[];
  channelCanvases: ChannelCanvas[];
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelLists: ChannelList[];
  channelListItems: ChannelListItem[];
  topics: Topic[];
  cognitiveDiffs: CognitiveDiff[];
  actions: ActionItem[];
  ideas: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  handoffStatuses: Record<string, ProjectHandoffPayload['status']>;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
  promotedReviewActionIds: Record<string, boolean>;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  channelIdeaCandidateFeedbackCounts: Record<string, IdeaCandidateFeedbackCounts>;
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  agentRuntimeRuns: AgentRuntimeRun[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  auditEvents: AuditEvent[];
}
```

本地运行时使用 `localStorage`，key 为 `cognitive-os:workspace-snapshot:v1`。在非浏览器环境或测试环境中使用内存 storage。

P1 已将频道分组、线程、讨论和置顶项落到 snapshot 与 normalized resources；P2 foundation 已将 snapshot 升级到 `cognitive-os.snapshot.v4`，并把 `channelCanvases`、`channelCanvasBlocks`、`channelLists`、`channelListItems`、`channelHuddleNotes`、`channelWorkflowDrafts`、`channelWorkflowRuns` 加入必备数组。旧 snapshot 通过 `normalizeCognitiveOsSnapshot()` 水合时会补齐这些数组和频道默认治理字段，再投影到 normalized resources：`channel_sections`、`channel_threads`、`channel_discussions`、`channel_pinned_items`、`channel_canvases`、`channel_canvas_blocks`、`channel_lists`、`channel_list_items`、`channel_huddle_notes`。Workflow Commands、External Rooms、Search、AI Answer 和 Huddle artifacts 已进入 SignalHub 原型能力；Search/AI Answer 是派生读模型，`channel_huddle_notes` 是可资源化的会议沉淀事实，`channelWorkflowRuns` 是 Workflow Builder activity log 的运行事实，音视频传输仍作为外部服务边界处理。DM 仍属于后续阶段。

`ActionItem.origin` 是行动队列的来源元数据，至少包含 `type`、`label` 和 `sourceRefs`。Validation Lab 生成的实验动作会写入 `idea:*`、`validation-dossier:*`、`validation-experiment:*`，如有关联假设还会写入 `hypothesis:*`，用于审批、运营排查、复盘和 OntoCore 回链。

`uiState` 只保存工作连续性所需的轻量状态，包括当前视图、选中频道、选中 Idea、频道内智能链接和目标 DeliveryHub/项目系统。它不替代业务状态，但能保证刷新后人继续停留在刚刚推进的业务上下文中。

`ChannelMessage` 支持 IM 式引用回复：`replyToMessageId` 指向同频道内被引用消息，`replyToAuthorName` 和 `replyToContentPreview` 保存发送当时的轻量上下文快照。这样后续知识抽取、Idea 调研和复盘可以保留人类对话中的“针对哪句话回应”的默会结构，即使原消息后来被归档或迁移也能保留审计上下文。

频道内分享帖子和链接同样落在 `ChannelMessage`，`kind=shared_post`，并通过 `sharedPost.title`、`sharedPost.url` 和可选 `sourceLabel` 保存结构化上下文。Signal 生成会同时读取消息正文和分享标题，并把 URL 写入 `shared-post:*` evidence ref；它和普通 IM 一起进入 Daily Diff、Signal 和知识包候选，使“分享了一篇文章/案例”成为 AI 可检索的证据，而不是埋在自然语言里。

`channelIdeaCandidateFeedbackCounts` 保存频道成员对 AI 生成 Idea 候选的赞、踩、疑问、补充证据和请求调研计数。它不是审批状态，但会影响候选 Idea 的置信度提示和优先级标签，后续可作为 AI 调研、管理员判断和机会排序的轻量反馈信号。

## 持久化策略

当前 MVP 采用“前端事件后保存完整 snapshot”的方式：

- 首次加载：`loadSnapshot()` 读取本地 snapshot；不存在或损坏时用 sample data 初始化。
- 用户/AI 动作：React state 更新后通过 `saveSnapshot()` 写回 snapshot。
- 兼容旧结构：`normalizeCognitiveOsSnapshot()` 对缺失字段补默认值，不丢弃已有 workflow 状态。
- 审计事件：保留最新事件，用于 AI 事件抽屉、追溯和后续统计。
- Workflow Outbox：保留外部副作用意图，例如 OntoCore 同步、DeliveryHub/项目系统交接、Agent 运行和人工审批归档；AI 工单启动后会生成 agent runtime 作业，执行学习确认同步后会生成 OntoCore 同步作业，高风险行动审批后会生成 human approval 作业，避免刷新后丢失自动化任务。
- Worker 执行记录：每次批量执行 outbox 都会生成 `WorkflowOutboxWorkerRun`，保留 processed/succeeded/failed/blocked 计数、每个 item 的回执和 `auditTrail`，方便之后接真实任务队列、重试和审计。
- Dead-letter：`WorkflowOutboxItem` 支持 `dead_letter` 状态、`deadLetteredAt`、`blockedReason` 和 `nextAttemptAt`。失败未达上限时进入 `failed` 并计算下次重试时间，达到 `maxAttempts` 后进入 dead-letter，避免无限重试污染外部系统。
- Worker lease：Postgres outbox worker 认领 item 时写入 `claimedBy`、`claimedAt`、`leaseExpiresAt`。认领查询按 `tenant_id/workspace_id` 限定，并通过 `FOR UPDATE SKIP LOCKED` 保护并发；`running` 且 lease 过期的 item 可以重新进入 claim，避免 worker 崩溃导致任务永久悬挂。
- 幂等检查：`checkWorkflowOutboxIdempotency()` 以 `idempotencyKey` 检查重复意图；worker 批次内部也会阻塞旧数据中残留的重复 key，保证同一外部副作用不会被重复执行。

真实后端落地时建议改为“事件日志 + 读模型”：

- 写模型：所有人类确认、AI 自动动作、连接器回执先写 `AuditEvent` 或领域事件。
- 读模型：频道页、Idea 中心、Pipeline 看板用投影表/视图查询。
- Snapshot：继续作为前端缓存、离线草稿或调试导出格式。
- 幂等性：所有事件和连接器作业使用稳定 id，避免重放时重复创建外部任务。

当前已新增第一版后端服务骨架：

- `MemoryWorkspaceStore`：以内存保存 workspace snapshot，作为数据库 repository 的替身。
- `backendService`：以 fetch-style handler 暴露健康检查、snapshot、资源目录、outbox worker 和 connector job API。
- `nodeServer`：Node HTTP 入口，默认监听 `127.0.0.1:4180`。
- `genericProjectManagementAdapter`：第一个真实 connector adapter，通过 HTTP POST 调用外部项目系统或 webhook。

这一步仍不是最终数据库设计，但已经把“前端 localStorage mock”推进到“后端服务边界 + 可替换 store + 真实外部调用 adapter”。

当前已进一步补齐三类硬边界：

- 规范化资源写入：`resources/:tableName/:resourceId` 支持对原生可变集合做 `PATCH`/`PUT`/`POST`，并拒绝直接写入由领域读模型生成的集合。
- 频道协作 P1：线程、讨论和置顶项通过专用 command endpoint 写入，落到 `channel_threads`、`channel_discussions`、`channel_pinned_items`，同时保留 `AuditEvent` 和 resource mutation receipt；频道分组通过 `channel_sections` 进入 normalized resource catalog。
- 频道工作产物 P2/P3：`opportunity_discovery` 与 `idea_validation` 模板可以物化 Canvas/List 默认结构；`channel_canvases`、`channel_canvas_blocks`、`channel_lists`、`channel_list_items`、`channel_huddle_notes` 已进入 snapshot v4、resource catalog、启动 hydration、store-backed repository 和企业 RBAC 行级过滤。频道页已提供 Slack-like Canvas / Lists 工具区，并支持把频道消息幂等沉淀到用户选中的 List、把讨论幂等沉淀为 Canvas decision block；Huddle 会议沉淀的通用产物是会议记录、AI 总结、行动建议、议程、决策、待办、风险和生成产物引用，机会草稿必须由人确认后再从待确认机会线索派生。Workflow Builder 草稿和 activity log 运行事实通过 `POST /channels/:channelId/workflow-drafts`、`POST /channels/:channelId/workflow-drafts/:draftId/runs` 和 `POST /channels/:channelId/workflow-runs/:runId/retry` 专用命令写入 `channelWorkflowDrafts`、`channelWorkflowRuns` 与 `audit_events`，用于保留触发器、步骤、状态、失败原因、重试次数和来源引用。Canvas 块选中后提供轻量格式工具条，用 Markdown 兼容快捷格式支持加粗、斜体、项目符号和待办事项。后端模式优先通过 `POST /channels/:channelId/lists/:listId/items/from-message`、`POST /channels/:channelId/canvases/:canvasId/blocks/from-discussion`、`POST /channels/:channelId/huddle-notes`、`POST /channels/:channelId/huddle-notes/:noteId/list-items` 和 `POST /channels/:channelId/huddle-notes/:noteId/opportunity-drafts` 专用命令写入 `channel_list_items`、`channel_canvas_blocks`、`channel_huddle_notes`、`opportunities` 与 `audit_events`，其中 opportunity draft endpoint 代表人工确认后的显式派生动作，响应中的 snapshot 是前端权威状态；手工创建 List/List item/Canvas block、删除 List item/Canvas block，以及 Canvas/List 的标题、块正文、字段 schema 和行数据编辑通过对应 `PUT`/`PATCH`/`DELETE /resources/.../:id` 资源接口持久化，本地模式仍走 snapshot 更新。频道 composer 已有 `/signal`、`/idea`、`/research`、`/decision`、`/experiment` registry/preview，本地 `/idea` 会生成 accepted-for-research Idea、候选知识条目和审计事件，本地 `/research` 会生成 `ResearchPlaybookTask` 行动与 `agent_run` outbox；后端模式的五个 slash command 通过 `POST /channels/:channelId/commands` 统一写入源频道消息、衍生 workflow 资源和审计，并以显式 `idempotency-key` 或派生命令 key 复用 resource mutation receipt，防止重放时重复生成消息或产物。协同光标、冲突合并和多人富文本会话仍是后续增量。
- Canvas/List 治理发现 hook：`channelWorkArtifactGovernance` 可以扫描 `channel_canvas_blocks` 与 `channel_list_items`，对凭证/密钥、个人联系信息和外部证据引用生成 `dlp` 或 `discovery` finding，并产出 `channel_artifact.governance_discovery_recorded` 审计事件。`POST /resource-mutations/run-batch` 成功写入 Canvas block 或 List item 后会读取最终持久化行并触发该 SignalHub-local hook；幂等重放只返回既有 receipt，不重复写治理发现事件。Worker operations 的治理面板会汇总这些 finding 的 DLP/Discovery 分布、restricted/review 运营关注数和最近发现列表。当前 hook 不替代企业 DLP/eDiscovery 系统；后续可将发现结果继续接入审计导出、Discovery legal hold 或外部 DLP connector。
- SignalHub Opportunity Discovery P0 规划：现有 `Signal`、`Opportunity`、外部扫描/频道消息信号生成和 `promoteSignalsToOpportunity()` 先作为本仓库的兼容投影使用。下一步按 [Opportunity Management P0](./opportunity-management/00-overview-and-boundaries.md) 将新增资源命名校正为 `signal_candidate_review_states`、`signal_cluster_suggestions`、`opportunity_workspace_projections`、`opportunity_canvas_draft_sections`、`opportunity_claim_drafts`、`opportunity_business_case_drafts`、`signalhub_decision_drafts` 和 `ontocore_sync_receipts`。它们只保存 SignalHub 发现过程、证据引用、草案、审批入口、外部 refs 和同步回执；ReviewedSignal、Opportunity、BusinessCase、Decision、ActionRequest、知识抽取、本体管理、官方知识合并和公司级记忆由 OntoCore 负责，项目执行状态由 DeliveryHub 或外部项目管理系统负责。
- 频道邀请生命周期：邀请、接受、拒绝都由后端命令写入 `ChannelMember`、`ChannelMessage` 和 `AuditEvent`，前端后续应调用该边界而不是本地直接改 snapshot。
- Agent Run 事实流水：每次 `agent-runtime/run` 会产生 `AgentRuntimeRun`，记录输入对象、输出消息或调研对象、审计事件、风险等级和审批状态。
- Research Playbook 快照：`IdeaResearchDossier.researchPlaybook` 保存当次推荐的研究路径、技能快照、评估标准和来源引用。它借鉴外部 `scientific-agent-skills` 的方法结构，但作为内部元数据保存，不直接执行外部 skill。
- Research Playbook 任务：Playbook 可以生成调研任务计划，每个任务可转成 `ActionItem`。此类行动的 `origin.type = ResearchPlaybookTask`，并保存 `researchTaskId`、`playbookId`、`skillId` 和来源 refs，供后台运营、审批和复盘回放。
- 已采纳 Agent 调研产物：当 `AgentRuntimeResearchArtifact` 被人工采纳后，会进入 `IdeaRecord.evidence`，其 evidence id 使用 `ev-agent-artifact-${artifactId}`。立项包会从该约定派生 `traceability.agentResearchArtifactIds`，并继续写入项目交接文档、工作项 traceability 和项目管理 adapter custom fields。

## OntoCore 对接边界

OntoCore 是独立系统，SignalHub 只负责产出 AI 友好的同步单元和发现过程证据：

- `ChannelKnowledgePacket`：从频道讨论抽取关系、结构、模式、场景、开放问题和向量提示。
- `KnowledgeCandidate`：从 Daily Diff、Idea 和执行复盘中生成候选知识。
- `WorkOrderLearningEntry`：从生产结果中形成经验、失败模式、可复用约束。

推荐 OntoCore intake API 最小契约：

```ts
POST /knowledge/intake
{
  sourceSystem: 'signalhub',
  sourceObjectType: 'ChannelKnowledgePacket' | 'KnowledgeCandidate' | 'WorkOrderLearningEntry',
  sourceObjectId: string,
  permissionScope: string,
  sensitivity: 'internal',
  contentBlocks: Array<{ type: string; title: string; content: string }>,
  vectorHints: {
    topics: string[];
    entities: string[];
    relationships: string[];
    retrievalScenarios: string[];
  },
  traceability: {
    channelId?: string;
    messageIds?: string[];
    diffIds?: string[];
    ideaIds?: string[];
  }
}
```

## 后端表建议

第一阶段可以按聚合根建表，减少过早复杂化：

- `channels`, `channel_members`, `channel_messages`
- `channel_sections`, `channel_threads`, `channel_discussions`, `channel_pinned_items`
- `topics`, `cognitive_diffs`
- `actions`, `audit_events`
- `knowledge_packets`, `knowledge_candidates`
- `ideas`, `idea_research_dossiers`
- `project_packages`, `production_pipelines`, `production_work_orders`
- `learning_entries`
- `connector_configs`, `connector_requests`, `connector_jobs`
- `agent_runtime_runs`
- `workflow_outbox_items`, `workflow_outbox_worker_runs`
- `project_status_polling_runs`

当前前端同时提供 `backendResources.ts` 作为后端资源目录投影，已把 snapshot 映射为 `channels`、`channel_messages`、`ideas`、`idea_research_dossiers`、`project_initiation_packages`、`project_handoff_payloads`、`actions`、`channel_knowledge_packets`、`production_work_orders`、`workflow_outbox_items`、`workflow_outbox_worker_runs` 和 `audit_events` 等集合。真实后端可以先按这些集合建立 REST/API 边界，再逐步把读模型和事件日志拆开。

第二阶段再引入图关系层：

- `object_links(source_type, source_id, relation_type, target_type, target_id, confidence, evidence_refs)`
- 用它表达“频道消息启发了某个关系模式”“某个 Idea 依赖某些主题和知识条目”“某个工单验证或推翻某个假设”。
