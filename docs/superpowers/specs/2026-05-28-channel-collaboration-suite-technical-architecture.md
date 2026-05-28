# Channel Collaboration Suite 技术选型与架构方案

日期：2026-05-28
状态：技术方案设计
关联产品设计：[Channel Collaboration Suite Detailed Design](./2026-05-28-channel-collaboration-suite-design.md)

## 1. 目标与边界

本方案把 `Channel Collaboration Suite` 从产品设计推进到可实施的技术蓝图。目标是让 Cognitive OS 具备 Slack、Mattermost、Rocket.Chat 级别的频道协作基本面，同时保持产品主线：机会信号、Idea 孵化、调研论证、立项交接、复盘学习和知识回流。

关键边界：

- 不重写现有前端 shell。继续在 `apps/cognitive-os/src/App.tsx` 和现有 domain 模块上增量演进。
- 不把 Cognitive OS 改造成纯 IM。DM、外部协作、huddle 等是协作入口，只有经显式提升和治理确认的内容进入创新对象链。
- 不自研实时音视频。Huddle 先建模为会话记录、笔记和适配器边界。
- 不直接引入重型富文本编辑器。Canvas 先用可治理 block model，后续需要协同富文本时再接 Lexical/Tiptap 适配层。
- 不把 Lists 做成独立项目管理系统。Lists 只负责立项前和复盘中的轻量结构化跟踪，生产执行继续交给 Jira、Plane、飞书或 Linear。

## 2. 当前技术基线

仓库当前基线：

- 前端：React 19、TypeScript、Vite、lucide-react。
- 测试：Vitest、React Testing Library、jsdom、Playwright 可用于浏览器 smoke。
- 本地持久化：`CognitiveOsSnapshot` + localStorage mock API。
- 后端：Node fetch-style service，`server/backendService.ts` 统一路由。
- 资源边界：`server/resourceRepository.ts` 的 normalized resource tables。
- 数据库方向：Postgres repositories、migrations、durable outbox/connector workers。
- 治理：enterprise RBAC、role bindings、audit events、approval outbox。
- 异步副作用：Workflow Outbox、Agent Runtime、Connector Worker。

结论：频道套件应复用这套“领域对象 -> snapshot/resource 投影 -> command/API -> audit/RBAC/outbox”的本地架构，不新增独立服务。

## 3. 总体架构

```mermaid
flowchart TB
  UI[React Channel Workspace UI] --> Domain[Domain Services and Selectors]
  UI --> ApiClient[Backend API Client]
  Domain --> Snapshot[CognitiveOsSnapshot v3]
  Snapshot --> ResourceProjection[Normalized Resource Projection]
  ApiClient --> Backend[Node Backend Service]
  Backend --> ResourceRepo[Resource Repository]
  Backend --> Commands[Command Handlers]
  Commands --> RBAC[Enterprise RBAC Gate]
  Commands --> Audit[Audit Events]
  Commands --> Outbox[Workflow Outbox]
  Commands --> AgentRuntime[Agent Runtime]
  ResourceRepo --> Postgres[(Postgres)]
  Outbox --> Workers[Durable Workers]
  AgentRuntime --> Workers
```

### 3.1 分层职责

| 层 | 职责 | 主要文件 |
| --- | --- | --- |
| UI Shell | 频道左栏、频道头、消息流、线程/讨论/Canvas/List surface、右侧上下文栏 | `apps/cognitive-os/src/App.tsx`, `App.css` |
| Navigation | 频道 tabs、attention rail、section grouping、view mapping | `src/domain/workspaceNavigation.ts`, `src/domain/channelAttention.ts` |
| Domain Objects | 类型、状态机、对象创建、关系约束 | `src/domain/types.ts`, `src/domain/channelThreads.ts`, `src/domain/channelDiscussions.ts` |
| Work Artifacts | Canvas/List/Command/Huddle 的领域逻辑 | 当前 P2 foundation: `src/domain/channelWorkArtifacts.ts`; 后续拆出 `channelCommands.ts`, `channelHuddles.ts` |
| Persistence | snapshot v4 兼容、resource 投影、hydration | `src/domain/mockApi.ts`, `backendResources.ts`, `backendResourceHydration.ts`, `server/resourceRepository.ts` |
| Backend Commands | REST/command 入口、RBAC、audit、idempotency | `server/backendService.ts`, `src/domain/backendApi.ts` |
| Operations | worker/outbox/agent runtime、metrics、audit export | 复用现有 `workflowOutbox`, `agentRuntime`, `workerOperations` |

## 4. 技术选型

### 4.1 前端框架

选择：继续使用 React + TypeScript + Vite。

理由：

- 项目已经稳定在 Vite React 架构上，测试和构建都通过。
- 频道套件核心风险在领域模型、权限和交互密度，不在前端框架。
- 不引入 Next.js、Remix 或全新路由框架，避免迁移成本。

取舍：

- 短期继续单页状态管理，不引入 Redux/Zustand。
- 当 `App.tsx` 继续膨胀时，按 surface 抽组件，而不是先换状态框架。

### 4.2 Canvas 编辑能力

选择：Phase 2 使用自研 block model + React 表单/卡片编辑。

不立即引入 Lexical/Tiptap/ProseMirror。

理由：

- Cognitive OS 的 Canvas 首要目标是源引用、决策、证据、风险和知识同步资格，不是复杂富文本。
- 自研 block model 能更直接地绑定 `sourceRefs`、`linkedObjectRefs`、`createdBy`、audit 和 RBAC。
- 协同富文本、评论定位、复杂嵌套结构可以作为后续 adapter。

后续触发条件：

- 需要多人实时协同编辑富文本。
- 需要复杂嵌套文档、表格、mention、嵌入对象和富评论。
- Canvas 编辑本身成为高频核心工作，而不只是频道上下文表面。

### 4.3 Lists 与轻量任务板

选择：产品自有 `ChannelList` / `ChannelListItem` 模型，UI 初期使用本地 React table/board。

不立即引入 TanStack Table、Airtable 类 SDK 或独立任务系统。

理由：

- Lists 只是立项前和复盘中的结构化中间层。
- 当前列表字段规模小，字段类型有限，可用简单渲染支撑。
- 外部生产执行继续交给 Jira/Plane/飞书/Linear，避免重复建设。

后续触发条件：

- 列表字段、排序、分组、筛选、虚拟滚动和批量编辑复杂度显著提升。
- 需要上千条列表项的高性能表格。

### 4.4 Workflow Commands

选择：内部 command registry + deterministic parser + existing command/outbox/approval path。

不引入独立工作流引擎。

理由：

- 当前系统已有 `ActionItem`、Workflow Outbox、Agent Runtime、approval outbox、audit event。
- `/signal`、`/idea`、`/research`、`/decision`、`/experiment` 本质是领域命令，不需要 BPMN/Temporal 级编排。
- 高风险动作继续用现有人工审批和 worker 执行边界。

后续触发条件：

- 命令需要跨小时/跨天持久编排、多节点补偿、复杂可视化状态机。
- 需要用户自定义任意工作流图，而不仅是模板化命令。

### 4.5 搜索与 AI 回答

选择：分阶段建设。

Phase 1-2：

- 前端/domain 级过滤和本地搜索，用于演示和测试。
- 后端资源 API 保证权限过滤。

Phase 5：

- Postgres full text search 作为默认全文搜索。
- `pg_trgm` 用于模糊匹配。
- 语义搜索和 AI answer 通过权限过滤后的候选上下文进入 Agent Runtime 或知识平台查询网关。

不立即引入独立 Elastic/OpenSearch/Meilisearch。

理由：

- 当前核心是权限正确性和源引用，不是大规模搜索性能。
- Postgres 已是生产部署方向，可支撑早期全文检索、审计和事务一致性。
- 独立搜索引擎会带来权限同步、索引延迟和泄漏风险。

后续触发条件：

- 搜索量级、复杂排序和聚合需求超过 Postgres 可接受范围。
- 需要独立多租户搜索集群、复杂高亮、跨资源近实时索引。

### 4.6 实时能力

选择：先使用 append-only command + backend hydration/polling；后续加 SSE，再考虑 WebSocket。

理由：

- 当前原型重点是对象正确、权限正确、审计正确。
- 线程、讨论、Canvas/List 初期可以接受刷新或轮询。
- SSE 比 WebSocket 更适合只读更新流，服务端状态更简单。

后续触发条件：

- 多人同时高频频道聊天。
- 需要在线 presence、typing indicator、实时协同编辑。
- 需要 huddle 状态实时同步。

### 4.7 Huddle / Calls / Clips

选择：先建模为 governed artifact 和 adapter boundary。

不自研 WebRTC 或媒体服务。

理由：

- 媒体基础设施复杂度高，偏离机会孵化主线。
- Slack/Mattermost/Rocket.Chat 的启发是“实时讨论回到频道上下文”，不是必须自建音视频。
- 先保存 session metadata、notes canvas、thread、transcript ref、consent/audit，后续接 Zoom、Teams、Meet、LiveKit 或企业内部会议系统。

### 4.8 DM 与外部协作

选择：DM/外部 room 使用独立聚合，不进入默认创新索引。

理由：

- 隐私边界和频道证据边界不同。
- DMs 只有通过显式 promotion 才能进入 channel evidence。
- 外部 room 默认 metadata-only，避免客户/伙伴内容被 AI 或知识同步误处理。

## 5. 领域对象设计

### 5.1 扩展现有 Channel

新增可选字段，兼容旧 snapshot：

```ts
export type ChannelVisibility = 'public' | 'private' | 'restricted' | 'external';
export type ChannelRoomMode = 'standard' | 'announcement' | 'broadcast' | 'read_only' | 'encrypted_metadata_only';
export type ChannelTemplateKind =
  | 'blank'
  | 'domain_knowledge'
  | 'opportunity_discovery'
  | 'idea_validation'
  | 'project_handoff'
  | 'post_launch_review'
  | 'external_customer_feedback'
  | 'incident_or_risk_review';

export interface ChannelPostingPolicy {
  rootMessageAllowedRoleIds: string[];
  threadReplyAllowedRoleIds: string[];
  allowMemberReactions: boolean;
  allowMemberThreadCreation: boolean;
}
```

`Channel` 保持现有字段不破坏：

```ts
export interface Channel {
  id: string;
  name: string;
  type: ChannelType;
  status: 'Active' | 'Decision' | 'Execution' | 'Review' | 'Archived';
  aiMode: '观察' | '响应' | '协作' | '主持';
  members: number;
  summary: string;
  visibility?: ChannelVisibility;
  roomMode?: ChannelRoomMode;
  templateKind?: ChannelTemplateKind;
  sectionIds?: string[];
  externalOrgRefs?: string[];
  retentionPolicyId?: string;
  postingPolicy?: ChannelPostingPolicy;
  aiMemoryMode?: 'standard' | 'metadata_only' | 'no_long_term_memory' | 'ai_excluded';
}
```

### 5.2 新增对象分组

| 对象 | 归属 | P0/P1 |
| --- | --- | --- |
| `ChannelSection` | 频道左栏组织 | P1 |
| `ChannelThread` | message reply branch | P1 |
| `ChannelDiscussion` | focused child workspace | P1 |
| `ChannelPinnedItem` | pin/decision/search shortcut | P1 |
| `ChannelCanvas`, `ChannelCanvasBlock` | long-lived context | P2 |
| `ChannelList`, `ChannelListItem` | structured work artifacts | P2 |
| `ChannelWorkflowDefinition`, `ChannelCommandInvocation` | command/workflow | P3 |
| `ChannelHuddleSession` | huddle artifact | P5 |
| `DmRoom`, `DmRoomMember`, `ExternalChannelOrg` | DM/external room | P4 |

### 5.3 Source Refs 约定

所有被提升为 evidence 或 workflow input 的对象必须产生稳定 source refs：

```text
channel:{channelId}
channel-message:{messageId}
channel-thread:{threadId}
channel-discussion:{discussionId}
channel-canvas:{canvasId}
channel-canvas-block:{blockId}
channel-list:{listId}
channel-list-item:{itemId}
channel-command:{invocationId}
channel-huddle:{huddleId}
dm-message:{redactedMessageId}
external-org:{externalOrgId}
```

DM 相关 source ref 默认 redacted，不暴露原始内容。

## 6. API 与持久化方案

### 6.1 Snapshot 版本

Snapshot 已分两步升级：P1 从 `cognitive-os.snapshot.v2` 升到 `cognitive-os.snapshot.v3`；P2 foundation 从 v3 升到 `cognitive-os.snapshot.v4`。

P1 status: implemented. `cognitive-os.snapshot.v3` requires the channel suite arrays for sections, threads, discussions, and pinned items.

P2 status: implemented for foundation plus the first write interaction. `cognitive-os.snapshot.v4` additionally requires Canvas/List work artifact arrays for opportunity discovery and Idea validation templates, the current channel workspace exposes Canvas / Lists through mixed tabs, and messages can be converted into experiment List items through an auditable resource mutation path. The next IA slice should split Canvas/Lists into a dedicated channel tools area, separate from lifecycle stages, per [Channel Tools And Lifecycle Interaction Design](./2026-05-28-channel-tools-and-lifecycle-interaction-design.md). Workflow commands, huddles, DM rooms, and external rooms remain later-phase design targets.

新增字段：

```ts
channelSections: ChannelSection[];
channelThreads: ChannelThread[];
channelDiscussions: ChannelDiscussion[];
channelPinnedItems: ChannelPinnedItem[];
channelCanvases: ChannelCanvas[];
channelCanvasBlocks: ChannelCanvasBlock[];
channelLists: ChannelList[];
channelListItems: ChannelListItem[];
// P3-P5 follow-on fields:
channelWorkflowDefinitions: ChannelWorkflowDefinition[];
channelCommandInvocations: ChannelCommandInvocation[];
channelHuddleSessions: ChannelHuddleSession[];
dmRooms: DmRoom[];
dmRoomMembers: DmRoomMember[];
externalChannelOrgs: ExternalChannelOrg[];
```

兼容规则：

- 旧 snapshot 缺字段时补空数组。
- 旧 `Channel` 缺 visibility 时补 `public`。
- 旧 `Channel` 缺 roomMode 时补 `standard`。
- 旧 `Channel` 缺 templateKind 时根据 `Channel.type` 和现有用途推断基础值，不写回不可解释的业务含义。

### 6.2 Resource Tables

在 `resourceRepository.ts` 中新增表：

```text
channel_sections
channel_threads
channel_discussions
channel_pinned_items
channel_canvases
channel_canvas_blocks
channel_lists
channel_list_items
```

P1/P2 foundation status: implemented for the eight tables above through snapshot projection, resource catalog rows, backend resource repository mappings, backend hydration, and channel-scoped enterprise RBAC.

P3-P5 planned tables:

```text
channel_workflow_definitions
channel_command_invocations
channel_huddle_sessions
dm_rooms
dm_room_members
external_channel_orgs
```

读写权限映射：

| Table | Read | Write |
| --- | --- | --- |
| `channel_sections` | `channel.read` | `channel.manage` |
| `channel_threads` | `channel.read` | `thread.create` / `channel.write` |
| `channel_discussions` | `channel.read` | `channel.write` in P1; later `discussion.create` / `discussion.manage` |
| `channel_pinned_items` | `channel.read` | `channel.write` 或 `channel.manage` |
| `channel_canvases` | `channel.read` | `channel.manage` |
| `channel_canvas_blocks` | `channel.read` | `channel.write` |
| `channel_lists` | `channel.read` | `channel.manage` |
| `channel_list_items` | `channel.read` | `channel.write` |
| `channel_workflow_definitions` | `channel.read` | `workflow.manage` |
| `channel_command_invocations` | `audit.read` 或 source-context read | `workflow.run` |
| `channel_huddle_sessions` | `channel.read` | `huddle.start` |
| `dm_rooms` | participant only | system or participant |
| `dm_room_members` | participant only | system or participant |
| `external_channel_orgs` | `channel.read` | `channel.external_invite` |

### 6.3 Command API

P1 先做 focused endpoints：

```text
POST /api/workspaces/:workspaceId/channels/:channelId/threads
POST /api/workspaces/:workspaceId/channels/:channelId/discussions
POST /api/workspaces/:workspaceId/channels/:channelId/pins
```

P1 implemented request/response contract:

- `POST /threads`: body `{ actorId, rootMessageId }`; creates/replays `ChannelThread`; returns `{ thread, auditEvent, receipt, idempotentReplay, snapshot }`; requires `channel.write`; audit action `channel.thread_created`.
- `POST /discussions`: body `{ actorId, title, topic, sourceRefs, participantIds?, sensitivity? }`; creates/replays `ChannelDiscussion`; returns `{ discussion, auditEvent, receipt, idempotentReplay, snapshot }`; requires `channel.write`; audit action `channel.discussion_created`.
- `POST /pins`: body `{ actorId, sourceRef, label, kind }`; creates/replays `ChannelPinnedItem`; returns `{ pinnedItem, auditEvent, receipt, idempotentReplay, snapshot }`; allows `channel.write` or `channel.manage`; audit action `channel.item_pinned`.
- All three endpoints accept the `idempotency-key` header and otherwise derive a deterministic default key from channel/source inputs.

Follow-on focused endpoints:

```text
PATCH /api/workspaces/:workspaceId/channels/:channelId/threads/:threadId
PATCH /api/workspaces/:workspaceId/channels/:channelId/discussions/:discussionId
DELETE /api/workspaces/:workspaceId/channels/:channelId/pins/:pinId
```

P3 再引入统一 command endpoint：

```text
POST /api/workspaces/:workspaceId/channels/:channelId/commands
```

统一 command endpoint 用于 `/signal`、`/idea`、`/research`、`/decision`、`/experiment` 等组合动作。

## 7. 前端技术方案

### 7.1 组件拆分

当前 `App.tsx` 已承载大量页面。频道套件建议按 surface 抽组件，但先不做大重构。

建议新增：

```text
apps/cognitive-os/src/components/channel/ChannelAttentionRail.tsx
apps/cognitive-os/src/components/channel/ChannelMessageStream.tsx
apps/cognitive-os/src/components/channel/ChannelThreadPanel.tsx
apps/cognitive-os/src/components/channel/ChannelDiscussionPanel.tsx
apps/cognitive-os/src/components/channel/ChannelContextRail.tsx
apps/cognitive-os/src/components/channel/ChannelCanvasSurface.tsx
apps/cognitive-os/src/components/channel/ChannelListSurface.tsx
apps/cognitive-os/src/components/channel/ChannelCommandPalette.tsx
```

如果项目当前没有 `components` 目录，P1 可先在 `App.tsx` 中小范围接入，但新的 surface 组件应放入 `src/components/channel`，避免继续扩大单文件复杂度。

### 7.2 状态管理

选择：沿用 React state + snapshot save。

P1 不引入全局状态库。新增状态通过 `CognitiveOsSnapshot` 持久化，UI 临时状态保持在组件本地。

### 7.3 UI 密度原则

- 频道是工作台，不做营销式 hero。
- 左栏以扫描和切换效率为主。
- 中间 surface 要稳定尺寸，线程/讨论切换不应导致布局大跳动。
- 右栏显示可操作上下文，不放解释型文案。
- Message actions 使用图标按钮 + tooltip，避免长按钮挤占消息流。

## 8. 后端技术方案

### 8.1 Backend Service 增量路由

新增路由遵循现有 `backendService.ts` 模式：

- 解析 workspace/channel id。
- 读取 body。
- 调用 enterprise authorization。
- 创建领域对象。
- 通过 resource mutation batch/upsert 持久化。
- 写 audit event。
- 返回对象和 receipt。

### 8.2 Idempotency

写命令支持 `idempotency-key`：

- `create-thread:{workspaceId}:{channelId}:{rootMessageId}:{actorId}` 用于自动 thread 创建。
- `create-discussion:{workspaceId}:{channelId}:{sourceRefsHash}` 用于从同一来源创建讨论。
- `pin-channel-item:{workspaceId}:{channelId}:{sourceRef}` 用于 pin。
- `channel-command:{workspaceId}:{channelId}:{command}:{sourceRefsHash}:{actorId}` 用于 workflow command。

### 8.3 Audit Events

新增 action names：

```text
channel.thread_created
channel.thread_followed
channel.thread_resolved
channel.discussion_created
channel.discussion_closed
channel.item_pinned
channel.canvas_block_created
channel.list_item_created
channel.command_invoked
channel.huddle_started
dm.message_promoted
external_channel.feedback_promoted
```

## 9. Postgres 与迁移方案

### 9.1 表设计原则

- 所有新表包含 `tenant_id`, `workspace_id`, `id`, `created_at`, `updated_at`。
- channel-scoped 表包含 `channel_id`。
- source refs 使用 `jsonb`。
- linked object refs 使用 `jsonb`。
- status 字段使用 text + check constraint 或应用层枚举。
- 常用过滤字段建索引：`workspace_id`, `channel_id`, `status`, `updated_at`。

### 9.2 第一批迁移

P1 只需要：

```text
channel_sections
channel_threads
channel_discussions
channel_pinned_items
```

P2 再加：

```text
channel_canvases
channel_canvas_blocks
channel_lists
channel_list_items
```

P3 再加：

```text
channel_workflow_definitions
channel_command_invocations
```

P4/P5 再加：

```text
dm_rooms
dm_room_members
external_channel_orgs
channel_huddle_sessions
```

## 10. 安全与治理

### 10.1 RBAC 原则

- 所有新 channel-scoped resource 都从 `channelId` 回溯权限。
- 线程和讨论继承 parent channel 权限。
- 讨论可以追加更严格的 participant allowlist，但不能比 parent channel 更宽。
- Canvas/List 继承 channel 权限，并可在对象层收紧为 admin-only edit。
- DM 只允许 room participant 读取。
- 外部 channel 需要额外 `channel.external_invite` 和 source policy。

### 10.2 AI 访问原则

- `ai_excluded`：AI 不读消息体、不总结、不写长期记忆。
- `no_long_term_memory`：AI 可临时回答，但不生成 knowledge candidate。
- `metadata_only`：AI 只能读 metadata、title、source refs、人工摘要。
- `standard`：AI 可在授权范围内总结、检索、建议。

### 10.3 审计原则

以下动作必须审计：

- 创建讨论、关闭讨论。
- 将 DM/外部内容提升到频道。
- AI 生成摘要并被采纳。
- Canvas decision block 创建或修改。
- List item 转成 ActionItem 或立项任务。
- Workflow command run。
- 外部 channel 内容进入 Signal/Opportunity/Idea。

## 11. 分阶段技术落地

### P1 Conversation Foundation

目标：频道左栏、线程、讨论、pin/decision 基础能力可用。

Status: implemented for sections, attention rail, thread/discussion/pin domain services, snapshot v3 resources, backend create endpoints, and current UI controls. Decision records remain represented through existing lifecycle objects and future work-artifact flows rather than a new P1 decision table.

产出：

- 新增 thread/discussion/pin 类型。
- Snapshot/resource/backend projection 可读写。
- 频道 UI 可从消息创建 thread/discussion。
- `我关注的线程` 和基础 unread 计数可显示。
- Message actions 支持 pin、create discussion、mark signal 保持兼容。

### P2 Work Artifacts

目标：Canvas 和 Lists 成为频道内长期上下文和结构化工作表面。

Status: foundation, read surface, and message-to-list implemented. Current code includes `ChannelCanvas`/`ChannelCanvasBlock`/`ChannelList`/`ChannelListItem` types, snapshot v4 compatibility, Opportunity Discovery and Idea Validation template materialization, normalized resource projection/hydration/repository mappings, channel-scoped RBAC, mixed channel workspace tabs, Canvas/List panels, and a message-to-experiment-list action with audit/resource persistence. The next UI architecture correction is to move Canvas/List panels behind a channel tools toolbar and keep lifecycle stages in a separate workflow strip. Rich text collaboration, decision-to-canvas, and command endpoints remain follow-on slices.

产出：

- Canvas block model。
- List field/item model。
- Template materialization for Opportunity Discovery and Idea Validation。
- Message-to-list、decision-to-canvas。

### P3 Workflow Commands

目标：按钮和 slash command 统一进入 command registry。

产出：

- `/signal`, `/idea`, `/research`, `/decision`, `/experiment`。
- Command preview。
- Risk level -> approval/outbox。
- Agent Runtime / Workflow Outbox integration。

### P4 Governance, DM, External Rooms

目标：补齐 Scheme C 的协作套件边界，但默认保护隐私。

产出：

- Channel visibility/mode governance。
- DM rooms and explicit promotion。
- External org refs and metadata-only policy。
- Retention and audit filters。

### P5 Search, AI Summaries, Huddle Artifacts

目标：跨对象检索、AI summary、huddle notes artifact。

产出：

- Permission-filtered search。
- AI answer endpoint。
- Huddle session + notes canvas。
- Adapter boundary for real meeting provider。

## 12. 主要风险与缓解

| 风险 | 缓解 |
| --- | --- |
| Scope 过大 | 每期只交付一个可验证闭环，P1 不做 Canvas/List/DM/Huddle |
| `App.tsx` 继续膨胀 | 新 surface 放 `src/components/channel`，domain logic 放独立模块 |
| 搜索泄漏权限 | AI/search 必须先过 resource read gate，再组装上下文 |
| DM 隐私风险 | DM 默认不进 innovation loop，promotion 带 consent receipt |
| Canvas 复杂度失控 | 先 block model，不做协同富文本 |
| Lists 变成项目管理系统 | 限定为 pre-handoff/review tracker，外部执行仍用 Jira/Plane/飞书/Linear |
| Huddle 媒体基础设施过重 | 只做 metadata/notes/transcript adapter，不自研媒体 |

## 13. 验收信号

技术方案进入实施计划前必须满足：

- 每个新对象有明确 owner、source refs、permission scope、audit 规则。
- P1 不依赖 P2-P5 即可独立上线。
- 现有频道讨论、Daily Diff、Idea、立项、交接、复盘流程不被破坏。
- 后端模式和本地 mock 模式都能表达同一组新资源。
- Postgres 迁移按阶段增加，不一次性铺满所有表。
