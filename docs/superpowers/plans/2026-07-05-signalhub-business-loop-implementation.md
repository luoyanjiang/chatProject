# SignalHub 业务闭环线实施计划（Phase 5）

> **For agentic workers:** implement task-by-task with TDD. Steps use checkbox (`- [ ]`). Run targeted tests per task; run `npm test && npm run build && npm run lint` from `apps/cognitive-os` before pushing.

**Goal:** 兑现 PR #6（UX 重构）记录的 5 个业务闭环遗留项，让 AI 真正进入治理闭环、跨系统写入走真实契约、离线写入不丢失、协作数据真正落库。

**背景**：PR #6（commit `6d8c15e`）落地了编辑器内核 / AI 确认流 / Slack 导航 / 项目管理页；其计划文档 `2026-07-03-signalhub-ux-redesign-implementation.md` 记录的遗留项即本计划范围。

**分支**：`claude/signalhub-onboarding-a6r8p7`（PR #6 已合并，本轮从最新 main 重建同名分支，全新变更）。

## 依赖与顺序（探查确认）

1. **P5-1 表格 meta 迁出**（S–M，独立，快照迁移范式现成）
2. **P5-2 离线队列持久化**（M，描述符层已备，是所有写入类闭环的跨刷新地基）
3. **P5-3 OntoCore 实体解析卡**（M，解锁 OntoCore 数据面出站，是 P5-5 的前置）
4. **P5-4 评审投票落 poll + 审计**（M，投票落频道消息 poll + 审计，享受 P5-2 离线保障）
5. **P5-5 三类意图动作接真实下游**（M–L，handoff→connector 无前置可先做；query/propose→OntoCore 依赖 P5-3）

## Tasks

### P5-1 · 表格样式 meta 迁出 body HTML 注释
- [x] `ChannelCanvasBlock` 加结构化 `tableMetadata?` 字段（types.ts，与 `noteFormat` 同层）；快照 v8→v9 一次性迁移（对 table note 块 `parseChannelCanvasTableMetadata(body)` 抽出→写字段→body 剥注释），`COGNITIVE_OS_MIGRATABLE_SNAPSHOT_VERSIONS` 加 v8；读写点（`channelCanvasTableModel.ts` parse/format/strip、`useChannelCanvasTableMetadata`、`channelCanvasTableOperations`）改读字段；旧正则函数收敛为迁移专用 @deprecated。沿用 1.6/1.7 迁移范式。TDD + 全量测试。
  - 结构化字段 `ChannelCanvasBlock.tableMetadata?: ChannelCanvasTableMetadata`（`src/domain/types.ts`，与 `noteFormat` 同层，类型上移至 types.ts 并从 `channelCanvasTableModel.ts` 再导出）；`ChannelCanvasBlockPatch` 加 `tableMetadata`，块更新 handler（`appChannelArtifactActions.ts`）透传该字段。
  - 迁移模块 `src/domain/channelCanvasTableMetadataMigration.ts::migrateChannelCanvasBlockTableMetadata`（幂等），链式挂在 `normalizeCognitiveOsSnapshot` + `hydrateSnapshotWithBackendResources` 的 `stampChannelCanvasBlockNoteFormat` 之后；快照 v8→v9，`COGNITIVE_OS_MIGRATABLE_SNAPSHOT_VERSIONS` 加 v8。
  - 读路径（`ChannelCanvasTableBlockEditor`）优先读 `block.tableMetadata`，旧 body 注释仅作兼容回退；写路径改经 `useChannelCanvasTableMetadata` 的 `onCommit(cleanBody, tableMetadata)` 落结构化字段，`formatChannelCanvasTableBody` 只产出纯 markdown；旧正则 `parseChannelCanvasTableMetadata` / `stripChannelCanvasTableMetadata` / `formatLegacyChannelCanvasTableBodyWithMetadata` 标 `@deprecated` 仅供迁移。
  - 后端无需改：`channel_canvas_blocks` 走通用 `resource_rows.row_data jsonb`，`tableMetadata` 自动往返。

### P5-2 · 离线待同步队列持久化跨刷新
- [x] `useAppOfflineSync` 队列元素从闭包 `run` 改存「序列化 batch input（`BackendResourceMutationStep` 去 run）+ RunOptions（纯数据）」→ localStorage 持久化；`persistBackendResourceMutation`（appWorkflowRuntimeActions.ts）回传可序列化 batch input 而非裸闭包；重连按序用 `runBackendResourceMutationBatch`/`api.runResourceMutationBatch` 重建执行（后写胜出 + 审计 `workspace.offline_mutations_replayed`）；跨刷新恢复：启动时读 localStorage 待同步队列，联网即重放。**不改 85 处调用点**（描述符层已齐备，改造集中在 offline sync + persist 回传）。TDD + 全量测试。
  - 队列元素新结构 `SerializableOfflineMutation { options: {operation, resourceId?, resourceTable}; request: CognitiveOsBackendResourceMutationBatchRequest }`（`src/domain/appOfflineMutationQueuePersistence.ts`），`AppOfflineQueuedMutation` 改为其别名；持久化 key `cognitive-os:offline-mutation-queue:v1:<workspaceId>`（沿用 workspacePersistence 命名 + workspaceId 隔离），入队/每条成功重放后同步落盘，队列排空即清 key。
  - persist 回传零改调用点：`persistBackendResourceMutation` 离线时用新增 `captureSerializableBackendResourceMutationBatch`（`backendResourceMutations.ts`）以「只记录不落库的捕获 api」把闭包同步捕获为纯数据请求——走 batch 的闭包经 `runResourceMutationBatch` 留存完整请求，裸 `api.upsert/patch/delete` 闭包合成单步请求（fallback 描述符补 id/idempotencyKey）。
  - 跨刷新恢复：`useAppOfflineSync` 启动读 localStorage 队列 → 联网即用 `runSerializedBackendResourceMutationBatch` 按序重放（后写胜出）→ 审计 `workspace.offline_mutations_replayed` → 清空持久化队列；未联网则保留待下次。mock 模式 `isEnabled=false` 不排队、不落盘。
  - 遗留：重放冲突仍「后写胜出」（不做逐资源 diff/合并）。

### P5-3 · 接 ontocoreClient 点亮 OntoCore 实体解析卡
- [x] backend：service options 加 `ontocore`（`createOntoCoreClient`），仿 `/knowledge-integration/query` 加 `/api/workspaces/:id/ontocore/resolve` POST（鉴权 `knowledge.query` + 转发用户 identity headers + 未配置降级）。前端：API 客户端加 `resolveOntoCoreRefs(rids)`；`ontocore:`/`ontology:` sourceRef 角标悬停 → 实体解析卡，展示 resolve 返回的实体 label/type/摘要 + notFound 降级；mock 模式（`configured:false`）纯角标不弹卡。TDD + 全量测试。
  - backend 路由 `POST /api/workspaces/:id/ontocore/resolve`（`server/backendService.ts`）：取 `rids[]` 或从 `sourceRefs` 经 `extractOntoCoreRids` 抽取；`authorizeEnterpriseRequestAction({ action: 'knowledge.query', type: 'knowledge_interaction' })` 鉴权（deny→403+审计）；`readEnterpriseRequestIdentity` 解析 actor → `OntoCoreCallerIdentity.userId`（body 可选带 roles/markingRids/organizationRids）转发给 `resolveRefs` 做 per-user CBAC；**未配置返回 `configured:false` + 200（非硬 503）**——`resolveRefs` 自身对未配置/出错优雅降级（configured:false 或 error+全 notFound），前端据此纯角标/降级卡不阻塞渲染。service option `ontocore` 由 `server/nodeServer.ts` 读 `ONTOCORE_URL`/`ONTOCORE_SERVICE_JWT` 注入。
  - 前端：`CognitiveOsBackendResourceApi.resolveOntoCoreRefs(rids)`（`backendResourceApiClient.ts`，走 `ontoCoreResolvePath`）+ 契约类型 `CognitiveOsOntoCoreResolveResult`（`backendApi.ts`）；mock 模式 `cognitiveOsResourceApi=undefined` → 不注入解析器 → 纯角标零网络。
  - 纯 model `channelCanvasOntoCoreEntityModel.ts`（rid 提取 + 缓存 reducer `request/settle/fail` + `selectOntoCoreRidsToRequest` 轻量缓存 + `buildOntoCoreEntityCardView`）；悬停卡组件 `ChannelCanvasOntoCoreEntityBadge.tsx`（自持 reducer，hover→resolve→卡片，同 rid 不重复请求）。挂点：`ChannelCanvasEvidenceWorkbench` 证据「来源」页（现状 live 面，`ChannelCanvasBlockContent` 的来源行 `showRefs` 恒 false 为休眠态故未选），解析器经 `AppChannelsRoute→ChannelsView→ChannelCanvasSurface→ChannelCanvasEvidenceWorkbench` 逐级可选透传。
  - 为 P5-5 `query_ontocore` 预留复用点：同一 `/ontocore/resolve` 端点（回执 = 解析实体摘要，只读）。

### P5-4 · 评审投票落 poll + 审计
- [x] `handleCastReviewVote` 从本地 `useState` 改为 patch 目标 review message 的 `poll.options[].voterIds`（走 `persistBackendResourceMutation` + `channel_messages` patch step，即享 P5-2 离线保障）；删本地叠加态 `localReviewVoteBySnapshotId`/`syncedReviewVoteBySnapshotId`；新增审计 `initiation_review.vote_cast`（`createAuditEventStep` 双写）；裁决/摘要仍走 `getReviewVoteDecision`（真值现来自持久 poll）。评审抽屉（4.2）与 intake 场景共用同一路径。TDD + 全量测试。
  - 纯 model `castProjectInitiationReviewVote`（一人一票：投新选项从其他选项移除 voterId、加到目标；再次点同选项＝取消）+ `buildProjectInitiationReviewVoteAuditEvent`（`initiation_review.vote_cast`，metadata 带 snapshotId/optionLabel/voterId/isCancelled），signal 加 `myVoteOptionLabel?`（`ChannelsView.projectInitiationReviewSignals` 从 `poll.voterIds` 派生当前用户已投项）。
  - 落库 `persistProjectInitiationReviewVoteResources`（`channel_messages` patch poll + `audit_events` upsert，走 batch 享 P5-2 离线队列）；app 层 `createProjectInitiationReviewVoteActions.handleCastProjectInitiationReviewVote`（`useAppChannelWorkspaceActions` 装配，`AppChannelsRoute→ChannelsView.onCastInitiationReviewVote→ProjectPriorityWorkbench.onCastReviewVote` 逐级透传）：定位评审 message → 算新 poll → `setChannelMessageRows` + `addAuditEvent` 双写 + `persistBackendResourceMutation`。
  - mock 模式（`resourceApi` undefined）：仅本地 `setChannelMessageRows` + 整快照镜像 localStorage，行为一致无网络；backend 模式 patch + 审计走后端并享离线重放。

### P5-5 · 三类意图动作接真实下游
- [x] `handoff_deliveryhub` → connector job 队列（复用 `buildProjectManagementConnectorJob` + `persistConnectorJobQueueResources`，回执 = 提交的 connector job id + 待执行系统回执 pending，审计 `connector.job_queued`）。
  - 纯构造器 `buildChannelCanvasHandoffConnectorRequest`（`src/domain/channelCanvasActionPacketDownstream.ts`）从行动包上下文（canvas/channel/agent/摘要）产 ready 态 adapter payload connector 请求（带 `agent:`/`canvas:` 来源标记）；app 执行器 `createChannelCanvasActionPacketActions`（`src/app/appChannelCanvasActionPacketActions.ts`）`buildProjectManagementConnectorJob` + `persistConnectorJobQueueResources`（落 `connector_requests`+`connector_jobs`）+ 审计 `connector.job_queued`（addAuditEvent + `audit_events` upsert 双写）。
- [x] `query_ontocore` → P5-3 的 resolve 端点（只读，回执 = 解析实体摘要 label/type + 命中数）；未接入降级「OntoCore 未接入」。
  - 复用已透传的 `onResolveOntoCoreRefs`（P5-3，`AppChannelsRoute→ChannelsView→ChannelCanvasSurface`）注入 hook；rid 提取 `collectChannelCanvasOntoCoreRids` + 摘要 `summarizeChannelCanvasOntoCoreResolveReceipt`（`channelCanvasOntoCoreEntityModel.ts`）；只读、无需确认语义不变；无解析器 / 无 rid / 解析异常一律降级不阻塞。
- [x] `propose_opportunity` → 落 `opportunities` 表（表已存在）+ 审计 `opportunity.proposed`。
  - 纯构造器 `buildChannelCanvasProposedOpportunity`（emerging 状态，`evidenceRefs` 带 `agent:`/`canvas:` 标记 AI 提议）；app 执行器 `setOpportunityRows` + `persistBackendResourceMutation` upsert `opportunities` + 审计 `opportunity.proposed` 双写；回执 = opportunity id + 标题。
- [x] 三类回执从 `intent-<kind>-<ts>` 占位改为真实下游回执；`create_list_item`（唯一现有真执行）作模板保持不变。
  - hook `executeDocumentDiscussionPacketAction`（`useChannelCanvasDocumentDiscussion.ts`）改 async：create_list_item 保持；handoff/opportunity 经新 prop `onExecuteCanvasActionPacketDownstream`（app 执行器，`AppChannelsRoute→ChannelsView→ChannelCanvasSurface→hook` 透传）；query_ontocore 经 `onResolveOntoCoreRefs`；执行器缺省/异常降级为意图占位回执；`handleConfirmDocumentDiscussionActionPacket` 改 async 顺序执行。回执结构/审计对齐 2.4 的 `channel_canvas.action_packet_confirmed`。
  - 降级：mock 模式（`resourceApi` undefined）`persistBackendResourceMutation` 早退，本地 `setState` 生效不阻塞；OntoCore 未配置纯降级文案；handoff 的 `externalProjectId` 由 worker 后续回填，回执先标 pending。
  - TDD：`channelCanvasActionPacketDownstream.test.ts` + `channelCanvasOntoCoreEntityModel.test.ts` + `useChannelCanvasDocumentDiscussion.test.tsx` + `appChannelCanvasActionPacketActions.test.ts` + 集成 `App.channelSuite.test.tsx`（回执/审计/降级/create_list_item 不回归）。

## Rules

- 每个 task 独立提交（`feat(loop): ...` / `refactor(loop): ...`）；跑目标测试 + 集成回归 + 全量 `npm test` + `tsc` + `eslint` 全绿才提交，主线审查后推送。
- 快照迁移保持幂等、可叠加（P5-1 的 v8→v9 叠加在既有 v6→v7→v8 之上）。
- OntoCore/DeliveryHub 未部署时一律优雅降级（未配置→降级 UI + 本地回执标注 pending），不阻塞。
- UI 文案中文；不引入渐变/卡片套卡片；圆角 ≤8px。
