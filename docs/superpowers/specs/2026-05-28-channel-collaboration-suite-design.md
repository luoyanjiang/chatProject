# Cognitive OS Channel Collaboration Suite Detailed Design

Date: 2026-05-28
Status: proposed design
Scope: Scheme C, full collaboration-suite channel upgrade

Technical architecture: [Channel Collaboration Suite 技术选型与架构方案](./2026-05-28-channel-collaboration-suite-technical-architecture.md)

Implementation plan: [Channel Collaboration Suite Implementation Plan](../plans/2026-05-28-channel-collaboration-suite-implementation.md)

## 1. Design Intent

Cognitive OS should upgrade from "channel-first opportunity workspace" to a fuller collaboration suite while preserving its core identity: turning daily organizational conversation into governed signals, ideas, feasibility work, project handoff, and post-launch learning.

The target is not a generic Slack clone. The product should cover the collaboration surface users expect from Slack, Mattermost, and Rocket.Chat, but every surface must connect back to Cognitive OS objects:

- Messages become evidence, signals, decisions, tasks, and research inputs.
- Threads and discussions preserve tacit context instead of burying it.
- Canvases, lists, huddles, and workflows remain channel-scoped artifacts with audit trails.
- Direct messages and external collaboration remain privacy-first and do not enter the innovation loop unless explicitly promoted.
- AI roles can summarize, search, suggest, and orchestrate, but cannot bypass channel permissions or human governance.

## 2. External Product Research Summary

### 2.1 Mattermost

Mattermost reinforces the channel as a secure operational hub. Relevant patterns:

- Public/private channel types with explicit purpose, membership, and visibility.
- Sidebar categories, favorites, recent channels, and manual organization to keep high-signal rooms findable.
- Threaded discussions that reduce main-channel clutter while keeping replies tied to source messages.
- Workflow Automation and Playbooks for recurring operational processes.
- Custom slash commands and integrations for ChatOps-style actions.
- Mattermost Agents as AI participants that work inside the collaboration context.

Product implication for Cognitive OS: channel actions should not be scattered buttons only. They should also be reusable command/playbook triggers that can start research, promote signals, generate project packages, or run retrospectives from inside the channel.

### 2.2 Rocket.Chat

Rocket.Chat is strongest around room governance and room variants. Relevant patterns:

- Public/private channels, read-only channels, broadcast channels, encrypted channels, room-level retention, and archived rooms.
- Teams that group related channels under one access and organization umbrella.
- Threads with following/unread filters.
- Discussions as child spaces created under a parent team or channel for focused topics.
- Room options for threads, discussions, search, pins, mentions, notifications, and calls.
- Permission and role management as explicit product concepts.
- Intelligent Search that works across room content while respecting room access.

Product implication for Cognitive OS: we should distinguish a quick thread from a focused discussion. A thread is a lightweight reply branch; a discussion is a governed child workspace that can become a signal cluster, validation room, or project initiation room.

### 2.3 Slack

Slack shows how a collaboration suite becomes a work surface rather than only a chat stream. Relevant patterns:

- Public/private channels, topic/description, general announcements, and channel templates.
- Threads with notification control and a global threads view.
- Huddles started from channels or DMs, with links, screen share, a huddle thread, and meeting notes.
- Canvas as a channel/DM-attached surface for long-lived context, docs, plans, and workflow entry points.
- Lists for tasks, deliverables, board/table views, message-to-list conversion, comments, and version history.
- Workflow Builder for automating everyday processes and connecting apps.
- Search modifiers, filtered result types, and AI summaries/answers grounded in accessible conversations.

Product implication for Cognitive OS: channel templates should bundle conversation, canvas, list, and workflows. For example, an "Idea Validation Channel" template can create a validation canvas, an experiment list, an evidence discussion, and playbook workflows in one step.

## 3. Product Positioning For Scheme C

Scheme C should be named `Channel Collaboration Suite`.

It adds broad collaboration capabilities, but they are organized into three layers:

1. Collaboration layer: channels, DMs, group DMs, external rooms, messages, threads, discussions, files, pins, huddles, notifications, and search.
2. Work artifact layer: channel canvases, lists, templates, workflow commands, decision logs, tasks, and lightweight project boards.
3. Cognitive OS layer: signal intake, Daily Diff, Opportunity, Idea, research dossier, project package, production handoff, review learning, knowledge sync, RBAC, audit, and AI runtime.

The product rule is simple: generic collaboration can exist, but only channel-scoped and explicitly promoted artifacts become innovation evidence.

## 4. Information Architecture

### 4.1 Primary Navigation

Keep the existing primary navigation:

```text
频道
后台运营
设置
```

Within `频道`, the left rail becomes a collaboration suite rail:

```text
关注
  我的未读
  我关注的线程
  待我处理
  收藏

频道集合
  领域频道
  议题频道
  项目频道
  复盘频道
  公告频道
  外部协作频道

私信
  一对一 DM
  群组 DM

模板
  新建频道
  从模板创建
```

The earlier single channel tabbar mixed tools, workflow stages, and governance. The next IA correction splits them into a Slack-inspired tool area and a Cognitive OS lifecycle area. See [Channel Tools And Lifecycle Interaction Design](./2026-05-28-channel-tools-and-lifecycle-interaction-design.md).

```text
工具: Canvas / Lists / 添加工具
流程: 每日洞察 / Idea 池 / 可行性验证 / 立项包 / 项目交接 / 生产工单 / 复盘学习 / 知识资产
治理: 频道头设置 / 右侧治理抽屉
```

On smaller screens or lower-density contexts, tools remain a compact toolbar and lifecycle stages collapse under `孵化流程`.

### 4.2 Three-Pane Channel Workspace

The default channel workspace remains three-pane:

- Left: channel rail, sections, unread counts, attention filters.
- Center: current room surface: messages, thread, discussion, canvas, list, or workflow.
- Right: context rail with AI summary, evidence refs, participants, actions, related ideas, governance warnings, and recent decisions.

The right rail changes based on active surface:

| Active surface | Right rail focus |
| --- | --- |
| Message stream | Daily summary, open questions, related signals, action suggestions |
| Thread | source message, participants, follow/unread state, extract actions |
| Discussion | parent channel, scope, decision status, related Idea/Signal |
| Canvas | source blocks, decision refs, knowledge sync eligibility |
| List | owners, due items, linked actions, handoff status |
| Huddle | notes, transcript metadata, action extraction, privacy state |
| Governance | members, roles, AI memory mode, retention, external access |

## 5. Conversation Model

### 5.1 Room Types

Keep `Channel` as the existing aggregate root, but extend it rather than replacing it with a broad new abstraction.

Add fields:

```ts
type ChannelVisibility = 'public' | 'private' | 'restricted' | 'external';
type ChannelRoomMode = 'standard' | 'announcement' | 'broadcast' | 'read_only' | 'encrypted_metadata_only';
type ChannelTemplateKind =
  | 'blank'
  | 'domain_knowledge'
  | 'opportunity_discovery'
  | 'idea_validation'
  | 'project_handoff'
  | 'post_launch_review'
  | 'external_customer_feedback'
  | 'incident_or_risk_review';

interface Channel {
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

Rules:

- `public`: visible and joinable inside the workspace, subject to tenant policy.
- `private`: invite-only; search results only reveal content to members.
- `restricted`: visible by policy but requires approval to join.
- `external`: includes outside organizations or guests; scanner/knowledge sync defaults to metadata-only until approved.
- `announcement`: only authorized posters can send root messages; reactions and threads depend on policy.
- `broadcast`: authorized posters send updates; replies route to thread/DM-style follow-up rather than cluttering the main stream.
- `read_only`: no member posting except approved roles; useful for official updates and digest channels.
- `encrypted_metadata_only`: content body is not processed by AI; only permitted metadata enters operational logs.

### 5.2 Direct Messages And Group DMs

Add DM surfaces for collaboration completeness, but with strict innovation boundaries.

Rules:

- DMs are not scanned into Daily Diff, Signal, Opportunity, or knowledge sync by default.
- Users can explicitly promote a DM message into a channel as a governed shared post.
- Promotion requires source participant consent unless the workspace policy says organizational DMs are archivable.
- Promoted DM evidence stores a redacted source ref, actor, consent receipt, and target channel.
- AI can summarize a DM only for participants in that DM and cannot use the summary outside the DM without promotion.

### 5.3 Threads

Threads are lightweight reply branches attached to one message.

Capabilities:

- Reply in thread.
- Also send reply to main channel.
- Follow/unfollow thread.
- Unread and mention counts.
- Global `我关注的线程` view.
- Thread summary.
- Extract Signal, decision, task, Idea candidate, or discussion from a thread.

New object:

```ts
interface ChannelThread {
  id: string;
  channelId: string;
  rootMessageId: string;
  title?: string;
  participantIds: string[];
  followerIds: string[];
  replyCount: number;
  unreadByUserIds: string[];
  lastReplyAt?: string;
  status: 'active' | 'resolved' | 'archived';
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdAt: string;
  updatedAt: string;
}
```

### 5.4 Discussions

Discussions are child workspaces under a parent channel or team-like channel collection.

Use discussions when a thread becomes too important, too long, or too sensitive for the main stream.

Capabilities:

- Create discussion from message, thread, signal, Daily Diff, or Idea.
- Add focused members.
- Define topic, expected outcome, sensitivity, and archive condition.
- Link back to parent channel and source refs.
- Promote to Opportunity, Idea, validation plan, or project room.
- Close with decision summary and evidence bundle.

New object:

```ts
interface ChannelDiscussion {
  id: string;
  parentChannelId: string;
  sourceRefs: string[];
  title: string;
  topic: string;
  sensitivity: Signal['sensitivity'];
  participantIds: string[];
  status: 'open' | 'decision_pending' | 'closed' | 'archived';
  outcome:
    | 'none'
    | 'signal_cluster'
    | 'idea_candidate'
    | 'validation_plan'
    | 'project_package'
    | 'decision_record';
  linkedSignalIds: string[];
  linkedOpportunityIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  closedAt?: string;
}
```

## 6. Work Artifact Model

### 6.1 Channel Canvas

Canvas is the long-lived channel context surface.

Default canvas sections by template:

| Template | Canvas sections |
| --- | --- |
| Domain knowledge | mission, core questions, ontology refs, recurring patterns, knowledge gaps |
| Opportunity discovery | target outcome, signal map, open assumptions, decision log |
| Idea validation | problem, target users, evidence, hypotheses, experiment plan, feasibility notes |
| Project handoff | project charter, business case, PRD outline, risks, metrics, handoff checklist |
| Post-launch review | shipped scope, metric outcomes, failure modes, learnings, knowledge sync notes |
| External feedback | source policy, customer/account context, consent status, triage criteria |

New objects:

```ts
interface ChannelCanvas {
  id: string;
  channelId: string;
  title: string;
  purpose: 'opportunity_discovery' | 'idea_validation' | 'project_handoff' | 'post_launch_review' | 'custom';
  status: 'active' | 'archived';
  sourceRefs: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface ChannelCanvasBlock {
  id: string;
  canvasId: string;
  channelId: string;
  kind: 'note' | 'evidence' | 'assumption' | 'decision' | 'experiment' | 'package_ref';
  title: string;
  body: string;
  sourceRefs: string[];
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  order: number;
}
```

Canvas-to-knowledge rule:

- A canvas block can become a `KnowledgeCandidate` only when it has source refs or admin confirmation.
- AI-authored canvas text is marked as AI-authored until a human confirms it.
- Decision blocks write an audit event and can update related Idea/Project state.

### 6.2 Channel Lists

Lists are lightweight structured trackers inside the channel. They do not replace Jira, Plane, Linear, or Feishu; they prepare and govern work before external handoff.

Default list types:

- Signal triage list.
- Idea candidate list.
- Validation experiment list.
- Project handoff checklist.
- Review learning backlog.
- External feedback intake queue.

New objects:

```ts
interface ChannelList {
  id: string;
  channelId: string;
  title: string;
  kind: 'signal_tracker' | 'experiment_tracker' | 'decision_tracker' | 'risk_tracker' | 'custom';
  fields: ChannelListField[];
  status: 'active' | 'archived';
  sourceRefs: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface ChannelListItem {
  id: string;
  listId: string;
  channelId: string;
  title: string;
  fieldValues: Record<string, string | number | boolean | null>;
  sourceRefs: string[];
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  status: 'open' | 'in_progress' | 'done' | 'archived';
  order: number;
}
```

Message-to-list actions:

- `Add to Signal list`
- `Add to Idea candidate list`
- `Add to Experiment list`
- `Add to Handoff checklist`
- `Add to Review learning`

Every list item keeps the source message/thread/discussion ref.

### 6.3 Huddles, Calls, And Clips

Phase 1 should not build full audio/video. It should model real-time collaboration as governed artifacts, then allow adapter integration later.

Capabilities:

- Start a governed huddle session record from channel, DM, discussion, or Idea.
- Store huddle session metadata: participants, start/end time, topic, source refs.
- Attach notes canvas and huddle thread.
- Allow AI note extraction only when recording/AI-note policy is enabled.
- Convert huddle notes into actions, decisions, risks, or knowledge candidates.

New object:

```ts
interface ChannelHuddleSession {
  id: string;
  channelId?: string;
  discussionId?: string;
  dmRoomId?: string;
  title: string;
  participantIds: string[];
  startedAt: string;
  endedAt?: string;
  notesCanvasId?: string;
  threadId?: string;
  transcriptRef?: string;
  aiNotesStatus: 'disabled' | 'requested' | 'generated' | 'approved' | 'rejected';
  sourceRefs: string[];
}
```

## 7. Workflow And Command System

### 7.1 Command Entry Points

Support both button-first UI and slash-command-style syntax.

Initial command set:

| Command | UI label | Effect |
| --- | --- | --- |
| `/signal` | 标记为 Signal | Creates or updates Signal from message/thread/discussion |
| `/idea` | 生成 Idea 候选 | Creates channel Idea candidate or links to existing Idea |
| `/research` | 启动调研 | Creates Research Playbook action and AgentRuntimeRun intent |
| `/decision` | 记录决策 | Creates decision canvas block and audit event |
| `/experiment` | 创建实验 | Adds validation experiment list item and optional ActionItem |
| `/handoff` | 生成立项包 | Opens project package flow when quality gate passes |
| `/retro` | 生成复盘 | Creates review learning entry or review action |
| `/scan` | 发起外部扫描 | Queues external scanner job through source governance |
| `/summarize` | 总结当前上下文 | AI summary scoped to current permissions |

New object:

```ts
interface ChannelWorkflowDefinition {
  id: string;
  workspaceId: string;
  channelId?: string;
  templateKind?: ChannelTemplateKind;
  command: string;
  label: string;
  description: string;
  requiredActions: string[];
  riskLevel: ActionItem['riskLevel'];
  steps: ChannelWorkflowStep[];
  status: 'draft' | 'published' | 'paused' | 'archived';
}

interface ChannelCommandInvocation {
  id: string;
  workspaceId: string;
  channelId: string;
  discussionId?: string;
  threadId?: string;
  command: string;
  actorId: string;
  inputText: string;
  sourceRefs: string[];
  status: 'accepted' | 'needs_approval' | 'running' | 'completed' | 'failed';
  outputRefs: string[];
  auditEventId: string;
  createdAt: string;
}
```

### 7.2 Workflow Templates

Channel templates bundle:

- Channel settings.
- Default canvas.
- Default lists.
- Default workflows.
- Default AI roles.
- Default governance policy.
- Default scanner/knowledge integration policy.

Templates:

1. `Opportunity Discovery`
   - Canvas: signal map, open questions, assumptions.
   - Lists: signals, idea candidates.
   - Workflows: `/signal`, `/idea`, `/scan`.
   - AI roles: discussion host, knowledge steward.

2. `Idea Validation`
   - Canvas: problem, users, evidence, assumptions, experiment design.
   - Lists: experiments, evidence gaps, decisions.
   - Workflows: `/research`, `/experiment`, `/decision`, `/handoff`.
   - AI roles: researcher, devil's advocate, data analyst.

3. `Project Handoff`
   - Canvas: charter, PRD outline, scope, metrics, risks.
   - Lists: handoff checklist, external connector readiness.
   - Workflows: `/handoff`, `/decision`, `/retro`.
   - AI roles: execution coordinator, risk reviewer.

4. `External Feedback`
   - Canvas: source policy, customer consent, context.
   - Lists: feedback queue, signal triage.
   - Workflows: `/signal`, `/scan`, `/idea`.
   - AI roles: compliance observer, customer insight analyst.

## 8. Search, AI, And Knowledge Behavior

### 8.1 Search Modes

Search should have three modes:

1. Keyword search.
2. Structured filters.
3. AI answer/search summary.

Filters:

- `in:channel`
- `in:thread`
- `in:discussion`
- `from:user`
- `has:pin`
- `has:decision`
- `has:signal`
- `source:external`
- `idea:ideaId`
- `risk:L2+`
- `after/before`
- `visibility`

Search result types:

- messages
- threads
- discussions
- canvases
- lists
- signals
- opportunities
- ideas
- project packages
- knowledge interaction records
- audit events

### 8.2 AI Summaries

AI summary surfaces:

- Channel unread summary.
- Thread summary.
- Discussion decision summary.
- Huddle notes summary.
- Daily recap for low-priority channels.
- Cross-channel opportunity summary.

Governance:

- AI answers only use objects the actor can read.
- Summaries show source refs and confidence.
- Sensitive/private/external channels can restrict AI to metadata-only mode.
- AI-generated summaries cannot become knowledge candidates until human confirmation.

### 8.3 Agent Roles

AI roles remain channel members with governance profiles.

Default suite roles:

- Discussion Host: moves threads into discussions, proposes agendas, resolves drift.
- Knowledge Steward: extracts concepts, relationships, decisions, reusable patterns.
- Researcher: starts evidence-gathering workflows and external scanner requests.
- Devil's Advocate: highlights counter-evidence, risk, and missing assumptions.
- Execution Coordinator: converts decisions into list items, actions, and handoff tasks.
- Compliance Observer: blocks unsafe external sharing, metadata policy violations, and sensitive sync.

## 9. Governance And Permissions

### 9.1 Permission Actions

Current P1/P2 foundation uses the existing channel-scoped action set for implemented resources:

```text
channel.read
channel.write
channel.manage
channel.invite
channel.archive
```

Future slices can evaluate finer-grained actions before adding them to `EnterprisePermissionAction`:

```text
channel.external_invite
thread.create
thread.follow
discussion.create
discussion.manage
canvas.read
canvas.write
canvas.lock
list.read
list.write
list.manage
workflow.run
workflow.manage
huddle.start
huddle.notes_generate
dm.promote_to_channel
ai.summarize
ai.memory_write
knowledge.sync
scanner.job_run
audit.read
```

### 9.2 Privacy Defaults

- DMs and group DMs are private collaboration spaces, not innovation evidence.
- External rooms default to metadata-only AI until compliance approval.
- Encrypted/metadata-only channels do not expose message bodies to AI or search indexing.
- Cross-channel recommendations show redacted summaries until both source and target channel policies allow details.
- Retention policies are visible in channel governance and attached to audit export.

### 9.3 External Collaboration

External channels can support partners, customers, or vendors.

Controls:

- External org refs and guest identities.
- Legal/compliance source policy.
- Allowed AI modes.
- Allowed scanner/knowledge sync modes.
- Watermark for externally visible content.
- Approval for promoting external feedback to internal idea pipeline.

Rocket.Chat-style omnichannel intake should be a later phase. For this product, external customer rooms are useful only when they feed governed Signal Intake and Opportunity Radar.

## 10. Backend And API Boundaries

Preserve the current resource API pattern and add typed tables/resources.

New resource tables:

```text
channel_sections
channel_threads
channel_discussions
channel_pinned_items
channel_canvases
channel_canvas_blocks
channel_lists
channel_list_items
channel_workflow_definitions
channel_command_invocations
channel_huddle_sessions
channel_notification_states
dm_rooms
dm_room_members
external_channel_orgs
```

P1 implementation status: `channel_sections`, `channel_threads`, `channel_discussions`, and `channel_pinned_items` are implemented as snapshot v3 arrays and normalized resources.

P2 implementation status: `channel_canvases`, `channel_canvas_blocks`, `channel_lists`, and `channel_list_items` are implemented as snapshot v4 arrays, template-materialized defaults, normalized resources, startup hydration, repository mappings, channel-scoped RBAC, split channel tools/lifecycle navigation, and message-to-experiment-list write interaction. Canvas/Lists now appear in a distinct channel tools area, lifecycle items remain in the workflow/stage area, and governance is exposed as a separate channel governance entry. Dedicated Canvas/List route handlers, decision-to-canvas, workflow commands, DM/external rooms, search, AI answer, and huddle artifacts remain future work.

Convenience endpoints:

```text
POST /api/workspaces/:workspaceId/channels/:channelId/threads

POST /api/workspaces/:workspaceId/channels/:channelId/discussions
POST /api/workspaces/:workspaceId/channels/:channelId/pins
```

Implemented P1 command endpoints write `AuditEvent`, permission decision records where enterprise RBAC is enabled, and normalized resource mutation receipts. Thread and discussion creation require `channel.write` in P1. Pin creation allows `channel.write` or `channel.manage`.

Planned P2-P5 endpoints:

```text
GET  /api/workspaces/:workspaceId/channels/:channelId/threads
PATCH /api/workspaces/:workspaceId/channels/:channelId/threads/:threadId

GET  /api/workspaces/:workspaceId/channels/:channelId/discussions
PATCH /api/workspaces/:workspaceId/channels/:channelId/discussions/:discussionId

GET  /api/workspaces/:workspaceId/channels/:channelId/canvas
PATCH /api/workspaces/:workspaceId/channels/:channelId/canvas/:canvasId
POST /api/workspaces/:workspaceId/channels/:channelId/canvas/:canvasId/blocks

GET  /api/workspaces/:workspaceId/channels/:channelId/lists
POST /api/workspaces/:workspaceId/channels/:channelId/lists
POST /api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items
PATCH /api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/:itemId

POST /api/workspaces/:workspaceId/channels/:channelId/commands
GET  /api/workspaces/:workspaceId/channels/:channelId/workflows
POST /api/workspaces/:workspaceId/channels/:channelId/workflows/:workflowId/run

GET  /api/workspaces/:workspaceId/search
POST /api/workspaces/:workspaceId/search/ai-answer
```

## 11. Key User Flows

### 11.1 Create An Idea Validation Channel From Template

1. User clicks `新建频道`.
2. Chooses `Idea Validation` template.
3. Selects visibility, AI memory mode, default participants, and source Idea.
4. System creates channel, canvas, experiment list, decision list, workflows, and AI roles.
5. Channel header shows a distinct `工具: Canvas / Lists` area and a separate `流程: 每日洞察 / Idea 池 / 验证 / 立项包 / 交接 / 生产 / 复盘 / 知识` stage area.
6. Audit records channel creation and template materialization.

### 11.2 Turn A Message Into A Signal And Discussion

1. User opens message action menu.
2. Selects `标记为 Signal`.
3. System creates Signal with source refs.
4. User selects `创建讨论`.
5. System creates discussion under parent channel, links source message and signal.
6. AI Discussion Host proposes agenda and open questions.
7. Discussion can close as `idea_candidate` or `decision_record`.

### 11.3 Convert A Thread Into A Validation Experiment

1. Thread has multiple replies and unresolved assumptions.
2. User invokes `/experiment`.
3. System opens command preview with extracted assumption, metric, owner, due date.
4. On confirmation, creates list item and ActionItem.
5. If risk level is L2+, command enters approval outbox.
6. Completion can update Idea evidence and validation dossier.

### 11.4 Run A Huddle And Capture Notes

1. User starts a governed huddle session from a discussion.
2. Participants join through internal or adapter link.
3. Notes canvas is created.
4. AI notes are generated only if policy and participant consent allow it.
5. User reviews notes and extracts decisions/actions.
6. Approved notes can become canvas blocks, list items, or knowledge candidates.

### 11.5 Promote External Feedback Into Internal Opportunity

1. External room receives feedback.
2. Compliance Observer checks source policy.
3. Admin approves metadata/body processing.
4. Feedback becomes Signal with external source refs and sensitivity.
5. Related internal channel receives redacted recommendation.
6. Source and target admins approve full cross-channel linking.

## 12. Frontend Design Requirements

### 12.1 Left Rail

- Channel sections with collapse/expand.
- Favorites and unread badges.
- Dedicated `Threads` attention entry.
- `待我处理` combines mentions, approvals, assigned list items, and followed thread replies.
- DM and group DM section clearly separated from innovation channels.

### 12.2 Channel Header

Header must show:

- channel name, visibility, mode, template, AI mode, retention warning.
- member avatars and external guest marker.
- quick buttons: huddle, invite, command, search, governance.
- tabs for active artifacts.

### 12.3 Message Stream

Message rows support:

- reply in thread
- create discussion
- add to list
- mark signal
- create idea candidate
- pin
- record decision
- share/promote
- AI summarize

### 12.4 Right Context Rail

The rail is not decoration. It is the operational cockpit:

- current AI summary
- source refs
- unresolved questions
- open actions
- linked discussions
- linked Idea/package/review
- governance warnings
- command run receipts

## 13. Phased Delivery Plan

### Phase 0: Product Spec And Contracts

- Add this design to docs.
- Update product docs/index references.
- Add API contract stubs for threads, discussions, canvas, lists, commands, and search.

### Phase 1: Conversation Suite Foundation

- Implemented in P1: channel sections as snapshot/resource data, attention rail projection, thread creation, discussion creation, pinned item creation, discussion panel, pinned list, and UI controls for create thread/discussion/pin.
- Partially implemented in P1: thread follow/unread and decision/add-to-list actions remain limited to the current P1 surface; richer global thread view, decision records and list conversion stay in later phases.
- Backend P1 endpoints: `POST /threads`, `POST /discussions`, and `POST /pins` under the channel route, with audit, idempotency and RBAC gates.

### Phase 2: Work Artifacts

- Add channel canvas and blocks.
- Add channel lists and list items.
- Add template materialization for Idea Validation and Opportunity Discovery.
- Add message-to-list and decision-to-canvas flows.

### Phase 3: Workflow Commands

- Add command parser and command invocation model.
- Add `/signal`, `/idea`, `/research`, `/decision`, `/experiment`.
- Connect command results to existing Signal, Idea, Action, Agent Runtime, and Outbox boundaries.
- Add command preview and approval handling.

### Phase 4: Governance And External Rooms

- Add room visibility/mode controls.
- Add external org refs and guest labels.
- Add metadata-only AI mode.
- Add DM promotion consent receipts.
- Add channel retention and audit export filters.

### Phase 5: Search, AI Summaries, And Huddle Artifacts

- Add scoped search across messages, threads, discussions, canvas, lists, and lifecycle objects.
- Add AI answer endpoint with permission-filtered context.
- Add huddle session metadata, huddle notes canvas, and extraction actions.
- Later integrate real audio/video provider rather than building media infrastructure first.

## 14. Testing Strategy

Domain tests:

- Thread creation/follow/unread/resolution.
- Discussion creation from source refs.
- Canvas block source refs and knowledge candidate eligibility.
- List item message conversion and status transitions.
- Command parsing, command permissions, risk classification, and idempotency.
- DM promotion consent requirements.

Backend tests:

- Enterprise RBAC read/write filters on new resources.
- Command endpoints write audit events and mutation receipts.
- Cross-channel search filters by actor permissions.
- External channel metadata-only behavior.
- Template materialization creates expected resources.

Frontend tests:

- Channel rail sections render and filter.
- Reply in thread and global thread view work.
- Create discussion from message.
- Add message to list.
- Edit canvas block and record decision.
- Run command preview and approval flow.
- Governance UI blocks unsafe AI memory and external sharing.

Smoke tests:

- Create Idea Validation channel from template.
- Send message, create thread, create discussion, mark Signal.
- Add experiment list item from thread.
- Record decision to canvas.
- Confirm Daily Diff and Idea flow still work.

## 15. Acceptance Criteria

The suite design is ready for implementation when:

- Channel collaboration features are explicitly decomposed and do not require a broad rewrite of the existing app shell.
- Current Cognitive OS lifecycle tabs remain reachable from channel context.
- DMs, external rooms, and huddles have privacy-first rules before any AI ingestion.
- Every promoted artifact has source refs, actor refs, audit events, and permission scope.
- Threads and discussions solve different jobs and are modeled separately.
- Canvas and lists are channel artifacts, not a replacement for the external knowledge platform or project management systems.
- Workflow commands reuse existing command/outbox/approval patterns.

## 16. Product Risks

- Scope creep: Scheme C can easily turn into a full Slack replacement. Keep P0/P1 focused on channel-scoped work needed for opportunity incubation.
- Navigation density: too many tabs can overwhelm users. Use progressive disclosure and collapse lifecycle tabs under `孵化闭环` when needed.
- AI privacy: DMs and external rooms must default to no ingestion or metadata-only.
- Search leakage: AI answers must use the same row-level permission filters as resource reads.
- Duplicate task systems: Lists are for incubation/pre-handoff tracking; Jira/Plane/Feishu/Linear remain production systems.
- Real-time media cost: huddles should start as artifacts and adapters, not a custom media stack.

## 17. Source Links

- Mattermost channel types: https://docs.mattermost.com/end-user-guide/collaborate/channel-types.html
- Mattermost threaded discussions: https://docs.mattermost.com/end-user-guide/collaborate/organize-conversations.html
- Mattermost sidebar categories: https://docs.mattermost.com/end-user-guide/preferences/customize-your-channel-sidebar.html
- Mattermost workflow automation: https://docs.mattermost.com/end-user-guide/workflow-automation.html
- Mattermost custom slash commands: https://developers.mattermost.com/integrate/slash-commands/custom/
- Mattermost AI Agents: https://docs.mattermost.com/end-user-guide/agents.html
- Rocket.Chat channels: https://docs.rocket.chat/docs/channels
- Rocket.Chat threads: https://docs.rocket.chat/docs/threads
- Rocket.Chat discussions: https://docs.rocket.chat/docs/create-a-new-discussion
- Rocket.Chat teams: https://docs.rocket.chat/docs/teams
- Rocket.Chat room options: https://docs.rocket.chat/docs/room-options
- Rocket.Chat permissions: https://docs.rocket.chat/docs/permissions
- Rocket.Chat intelligent search: https://docs.rocket.chat/docs/intelligent-search-app
- Slack channels: https://slack.com/help/articles/360017938993-What-is-a-channel-What-is-a-channel
- Slack threads: https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions
- Slack huddles: https://slack.com/help/articles/4402059015315-Use-huddles-in-Slack
- Slack lists: https://slack.com/help/articles/27452748828179-Use-lists-in-Slack
- Slack canvas: https://slack.com/features/canvas
- Slack channel templates: https://slack.com/help/articles/34237742189715-Work-with-templates-in-channels
- Slack Workflow Builder: https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder
- Slack search: https://slack.com/help/articles/202528808-Search-in-Slack
- Slack AI tips: https://slack.com/help/articles/27918234552979-Tips-for-working-with-AI-in-Slack
