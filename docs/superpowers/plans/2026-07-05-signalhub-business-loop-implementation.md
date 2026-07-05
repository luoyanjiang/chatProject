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
- [ ] backend：service options 加 `ontocore`（`createOntoCoreClient`），仿 `/knowledge-integration/query` 加 `/api/workspaces/:id/ontocore/resolve` POST（鉴权 + 转发用户 identity headers + 未配置 503/降级）。前端：API 客户端加 `resolveOntoCoreRefs(rids)`；`ontocore:`/`ontology:` sourceRef 角标悬停 → 实体解析卡（挂 `ChannelCanvasBlockContent`/来源角标处，复用 PR #6 的 knowledge 组渲染点），展示 resolve 返回的实体 label/type/摘要 + notFound 降级；mock 模式（`configured:false`）纯角标不弹卡。TDD + 全量测试。

### P5-4 · 评审投票落 poll + 审计
- [ ] `handleCastReviewVote` 从本地 `useState` 改为 patch 目标 review message 的 `poll.options[].voterIds`（走 `persistBackendResourceMutation` + `channel_messages` patch step，即享 P5-2 离线保障）；删本地叠加态 `localReviewVoteBySnapshotId`/`syncedReviewVoteBySnapshotId`；新增审计 `initiation_review.vote_cast`（`createAuditEventStep` 双写）；裁决/摘要仍走 `getReviewVoteDecision`（真值现来自持久 poll）。评审抽屉（4.2）与 intake 场景共用同一路径。TDD + 全量测试。

### P5-5 · 三类意图动作接真实下游
- [ ] `handoff_deliveryhub` → connector job 队列（复用 `appConnectorJobActions.buildProjectManagementConnectorJob` + `persistConnectorJobQueueResources`，回执 = `externalProjectId`，审计 `connector.job_*`）。
- [ ] `query_ontocore` → P5-3 的 resolve 端点（只读，回执 = 解析实体摘要）。
- [ ] `propose_opportunity` → 落 `opportunities` 表（表已存在）+ 审计。
- [ ] 三类回执从 `intent-<kind>-<ts>` 占位改为真实下游回执；`create_list_item`（唯一现有真执行）作模板。TDD + 全量测试。

## Rules

- 每个 task 独立提交（`feat(loop): ...` / `refactor(loop): ...`）；跑目标测试 + 集成回归 + 全量 `npm test` + `tsc` + `eslint` 全绿才提交，主线审查后推送。
- 快照迁移保持幂等、可叠加（P5-1 的 v8→v9 叠加在既有 v6→v7→v8 之上）。
- OntoCore/DeliveryHub 未部署时一律优雅降级（未配置→降级 UI + 本地回执标注 pending），不阻塞。
- UI 文案中文；不引入渐变/卡片套卡片；圆角 ≤8px。
