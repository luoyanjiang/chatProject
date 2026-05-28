# Channel Collaboration Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Channel Collaboration Suite in staged increments, starting with a working P1 conversation foundation for sections, attention rail, threads, discussions, and pinned/decision items.

**Architecture:** Extend the existing Cognitive OS channel aggregate and normalized resource pattern instead of introducing a separate chat service. New collaboration objects are persisted through snapshot v3, resource projections, backend command endpoints, RBAC gates, audit events, and later Postgres migrations. P1 is independently shippable and does not require Canvas, Lists, Workflow Commands, DMs, external rooms, search, AI answer, or huddle media integration.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, React Testing Library, Node fetch-style backend service, Postgres-ready resource repository, existing RBAC/audit/outbox patterns.

---

## Scope Check

The Scheme C spec spans multiple subsystems:

- P1 Conversation Foundation: sections, attention rail, threads, discussions, pins. Status: implemented through Task 7; Task 8 reconciles contracts and docs.
- P2 Work Artifacts: Canvas and Lists.
- P3 Workflow Commands: slash-command and button command registry.
- P4 Governance, DM, External Rooms.
- P5 Search, AI Summaries, Huddle artifacts.

This document is the master implementation plan and contains an executable P1 plan. P2-P5 are intentionally scoped as follow-on implementation plans because each phase can ship independently and has separate risk.

## Technical References

- Product design: `docs/superpowers/specs/2026-05-28-channel-collaboration-suite-design.md`
- Technical architecture: `docs/superpowers/specs/2026-05-28-channel-collaboration-suite-technical-architecture.md`
- Current channel shell: `apps/cognitive-os/src/App.tsx`
- Current channel navigation: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Current snapshot: `apps/cognitive-os/src/domain/mockApi.ts`
- Current resource tables: `apps/cognitive-os/server/resourceRepository.ts`
- Current channel message domain: `apps/cognitive-os/src/domain/channelMessages.ts`

## File Structure Map

### P1 Files

- Modify: `apps/cognitive-os/src/domain/types.ts`
  - Add channel suite P1 types: `ChannelVisibility`, `ChannelRoomMode`, `ChannelTemplateKind`, `ChannelPostingPolicy`, `ChannelSection`, `ChannelThread`, `ChannelDiscussion`, `ChannelPinnedItem`.
  - Extend `Channel` with optional governance and suite fields.
  - Extend `ChannelWorkspace` with `threads`, `discussions`, and `pinnedItems`.

- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
  - Upgrade snapshot schema to v3.
  - Add P1 arrays and normalization defaults.
  - Preserve old snapshots by filling empty arrays and default channel fields.

- Create: `apps/cognitive-os/src/domain/channelThreads.ts`
  - Build deterministic thread records from messages.
  - Follow/unfollow and resolve thread.
  - Compute attention rail counts.

- Create: `apps/cognitive-os/src/domain/channelDiscussions.ts`
  - Create discussion from message/thread/signal/Daily Diff/Idea source refs.
  - Close discussion with outcome and audit-ready summary.

- Create: `apps/cognitive-os/src/domain/channelPins.ts`
  - Create pinned item records for messages, threads, discussions, decisions, and lifecycle objects.
  - Prevent duplicate pins by `channelId + sourceRef`.

- Create: `apps/cognitive-os/src/domain/channelAttention.ts`
  - Build left-rail sections, unread/followed thread entries, pending action counts, and favorites.

- Modify: `apps/cognitive-os/src/domain/selectors.ts`
  - Pass P1 objects into `buildChannelWorkspace`.
  - Add smart link counts for threads, discussions, and pins where useful.

- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
  - Project P1 arrays into normalized backend resources.

- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
  - Hydrate P1 resources from backend mode.

- Modify: `apps/cognitive-os/server/resourceRepository.ts`
  - Add P1 resource table names and row mappings.

- Modify: `apps/cognitive-os/server/backendService.ts`
  - Add P1 endpoints for threads, discussions, and pins.
  - Apply enterprise authorization and audit event writes.

- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
  - Add client methods for P1 endpoints.

- Modify: `apps/cognitive-os/src/App.tsx`
  - Add attention rail rendering.
  - Add message actions for thread, discussion, pin.
  - Add thread/discussion panels inside channel workspace.

- Modify: `apps/cognitive-os/src/App.css`
  - Add dense rail, thread panel, discussion panel, and message action styling.

### P2-P5 Files

P2:

- Create: `src/domain/channelCanvas.ts`
- Create: `src/domain/channelLists.ts`
- Add resources: `channel_canvases`, `channel_canvas_blocks`, `channel_lists`, `channel_list_items`
- Add UI: `src/components/channel/ChannelCanvasSurface.tsx`, `ChannelListSurface.tsx`

P3:

- Create: `src/domain/channelCommands.ts`
- Add resources: `channel_workflow_definitions`, `channel_command_invocations`
- Add UI: `src/components/channel/ChannelCommandPalette.tsx`

P4:

- Create: `src/domain/channelPrivacy.ts`
- Create: `src/domain/dmRooms.ts`
- Add resources: `dm_rooms`, `dm_room_members`, `external_channel_orgs`

P5:

- Create: `src/domain/channelSearch.ts`
- Create: `src/domain/channelHuddles.ts`
- Add resources: `channel_huddle_sessions`
- Add backend endpoints: `/search`, `/search/ai-answer`

## P1 Detailed Tasks

### Task 1: Domain Types And Snapshot Compatibility

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Test: `apps/cognitive-os/src/domain/mockApi.test.ts`

- [ ] **Step 1: Write failing snapshot tests**

Add expectations to `apps/cognitive-os/src/domain/mockApi.test.ts`:

```ts
it('creates channel collaboration suite defaults in the initial snapshot', () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-28T00:00:00.000Z');

  expect(snapshot.schemaVersion).toBe('cognitive-os.snapshot.v3');
  expect(snapshot.channelSections).toEqual([]);
  expect(snapshot.channelThreads).toEqual([]);
  expect(snapshot.channelDiscussions).toEqual([]);
  expect(snapshot.channelPinnedItems).toEqual([]);
  expect(snapshot.channels[0]).toMatchObject({
    visibility: 'public',
    roomMode: 'standard',
    aiMemoryMode: 'standard',
  });
});

it('normalizes legacy snapshots into channel collaboration suite v3', () => {
  const normalized = normalizeCognitiveOsSnapshot({
    schemaVersion: 'cognitive-os.snapshot.v2',
    channels: [
      {
        id: 'channel-legacy',
        name: '旧频道',
        type: '领域型',
        status: 'Active',
        aiMode: '协作',
        members: 2,
        summary: '旧频道摘要',
      },
    ],
  });

  expect(normalized.schemaVersion).toBe('cognitive-os.snapshot.v3');
  expect(normalized.channelThreads).toEqual([]);
  expect(normalized.channelDiscussions).toEqual([]);
  expect(normalized.channelPinnedItems).toEqual([]);
  expect(normalized.channels[0]).toMatchObject({
    visibility: 'public',
    roomMode: 'standard',
    templateKind: 'domain_knowledge',
    aiMemoryMode: 'standard',
  });
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- src/domain/mockApi.test.ts
```

Expected: tests fail because snapshot v3 and new arrays do not exist.

- [ ] **Step 3: Add P1 types**

In `apps/cognitive-os/src/domain/types.ts`, add:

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

export interface ChannelSection {
  id: string;
  workspaceId: string;
  title: string;
  kind: 'attention' | 'channel_collection' | 'dm' | 'template' | 'custom';
  channelIds: string[];
  collapsedByUserIds: string[];
  order: number;
}

export interface ChannelThread {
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

export interface ChannelDiscussion {
  id: string;
  parentChannelId: string;
  sourceRefs: string[];
  title: string;
  topic: string;
  sensitivity: 'public' | 'internal' | 'restricted' | 'sensitive';
  participantIds: string[];
  status: 'open' | 'decision_pending' | 'closed' | 'archived';
  outcome: 'none' | 'signal_cluster' | 'idea_candidate' | 'validation_plan' | 'project_package' | 'decision_record';
  linkedSignalIds: string[];
  linkedOpportunityIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  closedAt?: string;
}

export interface ChannelPinnedItem {
  id: string;
  channelId: string;
  sourceRef: string;
  label: string;
  kind: 'message' | 'thread' | 'discussion' | 'decision' | 'idea' | 'package' | 'review';
  pinnedBy: string;
  pinnedAt: string;
}
```

Extend `Channel` with optional fields from the technical architecture.

- [ ] **Step 4: Update snapshot schema and defaults**

In `apps/cognitive-os/src/domain/mockApi.ts`:

- change `COGNITIVE_OS_SNAPSHOT_VERSION` to `cognitive-os.snapshot.v3`.
- add P1 arrays to `CognitiveOsSnapshot`.
- initialize the arrays in `createInitialCognitiveOsSnapshot`.
- normalize missing arrays with `arrayOr`.
- normalize missing channel fields with a helper:

```ts
const normalizeChannelSuiteFields = (channel: Channel): Channel => ({
  ...channel,
  visibility: channel.visibility ?? 'public',
  roomMode: channel.roomMode ?? 'standard',
  templateKind:
    channel.templateKind ??
    (channel.type === '议题型'
      ? 'opportunity_discovery'
      : channel.type === '项目型'
        ? 'project_handoff'
        : channel.type === '复盘型'
          ? 'post_launch_review'
          : 'domain_knowledge'),
  aiMemoryMode: channel.aiMemoryMode ?? 'standard',
});
```

- [ ] **Step 5: Run tests and commit**

Run:

```bash
npm test -- src/domain/mockApi.test.ts
```

Expected: `mockApi.test.ts` passes.

Commit:

```bash
git add apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/domain/mockApi.ts apps/cognitive-os/src/domain/mockApi.test.ts
git commit -m "feat: add channel suite snapshot types"
```

### Task 2: Thread Domain Service

**Files:**
- Create: `apps/cognitive-os/src/domain/channelThreads.ts`
- Test: `apps/cognitive-os/src/domain/channelThreads.test.ts`

- [ ] **Step 1: Write failing tests**

Create `apps/cognitive-os/src/domain/channelThreads.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { ChannelMessage } from './types';
import { buildChannelThread, followChannelThread, resolveChannelThread } from './channelThreads';

const rootMessage: ChannelMessage = {
  id: 'message-root',
  channelId: 'channel-sales',
  authorId: 'user-product',
  authorName: '产品经理',
  authorKind: 'human',
  authorRole: '产品',
  content: '客户希望 ROI 材料能被 champion 转发给预算委员会。',
  createdAt: '2026-05-28T01:00:00.000Z',
  kind: 'message',
};

describe('channel thread domain', () => {
  it('creates a deterministic thread from a root message', () => {
    const thread = buildChannelThread({
      actorId: 'user-product',
      now: '2026-05-28T01:05:00.000Z',
      rootMessage,
    });

    expect(thread).toMatchObject({
      id: 'thread-message-root',
      channelId: 'channel-sales',
      rootMessageId: 'message-root',
      participantIds: ['user-product'],
      followerIds: ['user-product'],
      replyCount: 0,
      status: 'active',
    });
  });

  it('follows and resolves a thread without dropping existing followers', () => {
    const thread = buildChannelThread({
      actorId: 'user-product',
      now: '2026-05-28T01:05:00.000Z',
      rootMessage,
    });

    const followed = followChannelThread(thread, 'user-sales', '2026-05-28T01:06:00.000Z');
    const resolved = resolveChannelThread(followed, '2026-05-28T01:07:00.000Z');

    expect(followed.followerIds).toEqual(['user-product', 'user-sales']);
    expect(resolved.status).toBe('resolved');
    expect(resolved.updatedAt).toBe('2026-05-28T01:07:00.000Z');
  });
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- src/domain/channelThreads.test.ts
```

Expected: failure because `channelThreads.ts` does not exist.

- [ ] **Step 3: Implement thread service**

Create `apps/cognitive-os/src/domain/channelThreads.ts`:

```ts
import type { ChannelMessage, ChannelThread } from './types';

export interface BuildChannelThreadInput {
  actorId: string;
  now: string;
  rootMessage: ChannelMessage;
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export function buildChannelThread({ actorId, now, rootMessage }: BuildChannelThreadInput): ChannelThread {
  return {
    id: `thread-${rootMessage.id}`,
    channelId: rootMessage.channelId,
    rootMessageId: rootMessage.id,
    title: rootMessage.content.slice(0, 48),
    participantIds: unique([rootMessage.authorId, actorId]),
    followerIds: unique([actorId]),
    replyCount: 0,
    unreadByUserIds: [],
    status: 'active',
    linkedSignalIds: [],
    linkedIdeaIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function followChannelThread(thread: ChannelThread, actorId: string, now: string): ChannelThread {
  return {
    ...thread,
    followerIds: unique([...thread.followerIds, actorId]),
    updatedAt: now,
  };
}

export function resolveChannelThread(thread: ChannelThread, now: string): ChannelThread {
  return {
    ...thread,
    status: 'resolved',
    updatedAt: now,
  };
}
```

- [ ] **Step 4: Run tests and commit**

Run:

```bash
npm test -- src/domain/channelThreads.test.ts
```

Expected: `channelThreads.test.ts` passes.

Commit:

```bash
git add apps/cognitive-os/src/domain/channelThreads.ts apps/cognitive-os/src/domain/channelThreads.test.ts
git commit -m "feat: add channel thread domain service"
```

### Task 3: Discussion And Pin Domain Services

**Files:**
- Create: `apps/cognitive-os/src/domain/channelDiscussions.ts`
- Create: `apps/cognitive-os/src/domain/channelPins.ts`
- Test: `apps/cognitive-os/src/domain/channelDiscussions.test.ts`
- Test: `apps/cognitive-os/src/domain/channelPins.test.ts`

- [ ] **Step 1: Write failing tests**

Create discussion tests that assert deterministic ids, source refs, status, and close outcome. Create pin tests that assert duplicate source refs are replaced rather than duplicated.

Core test body:

```ts
const discussion = buildChannelDiscussion({
  actorId: 'channel-admin',
  channelId: 'channel-sales',
  now: '2026-05-28T02:00:00.000Z',
  sourceRefs: ['channel-message:message-sales-1'],
  title: 'ROI 材料讨论',
  topic: '预算委员会转述材料',
});

expect(discussion).toMatchObject({
  id: 'discussion-channel-sales-channel-message-message-sales-1',
  parentChannelId: 'channel-sales',
  status: 'open',
  outcome: 'none',
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- src/domain/channelDiscussions.test.ts src/domain/channelPins.test.ts
```

Expected: failure because new services do not exist.

- [ ] **Step 3: Implement services**

Implement:

```ts
export function buildChannelDiscussion(input: BuildChannelDiscussionInput): ChannelDiscussion
export function closeChannelDiscussion(input: CloseChannelDiscussionInput): ChannelDiscussion
export function buildChannelPinnedItem(input: BuildChannelPinnedItemInput): ChannelPinnedItem
export function upsertChannelPinnedItem(items: ChannelPinnedItem[], item: ChannelPinnedItem): ChannelPinnedItem[]
```

ID rules:

- Discussion id: `discussion-${channelId}-${compactSourceRefs(sourceRefs)}`.
- Pin id: `pin-${channelId}-${compactSourceRef(sourceRef)}`.
- Compact refs replace non-alphanumeric characters with `-` and collapse duplicate dashes.

- [ ] **Step 4: Run tests and commit**

Run:

```bash
npm test -- src/domain/channelDiscussions.test.ts src/domain/channelPins.test.ts
```

Expected: both test files pass.

Commit:

```bash
git add apps/cognitive-os/src/domain/channelDiscussions.ts apps/cognitive-os/src/domain/channelPins.ts apps/cognitive-os/src/domain/channelDiscussions.test.ts apps/cognitive-os/src/domain/channelPins.test.ts
git commit -m "feat: add channel discussion and pin services"
```

### Task 4: Workspace Projection And Attention Rail

**Files:**
- Create: `apps/cognitive-os/src/domain/channelAttention.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Test: `apps/cognitive-os/src/domain/channelAttention.test.ts`
- Test: `apps/cognitive-os/src/domain/selectors.test.ts`

- [ ] **Step 1: Write failing attention tests**

Create tests for attention sections:

```ts
expect(buildChannelAttentionRail({
  channels,
  preferences,
  threads,
  discussions,
  actions,
  actorId: 'user-product',
})).toEqual([
  expect.objectContaining({ key: 'unread', label: '我的未读' }),
  expect.objectContaining({ key: 'followed_threads', count: 1 }),
  expect.objectContaining({ key: 'pending', label: '待我处理' }),
  expect.objectContaining({ key: 'favorites', label: '收藏' }),
]);
```

- [ ] **Step 2: Update `buildChannelWorkspace` tests**

Add expectations that `workspace.threads`, `workspace.discussions`, and `workspace.pinnedItems` only contain rows scoped to the selected channel.

- [ ] **Step 3: Run tests and confirm failure**

Run:

```bash
npm test -- src/domain/channelAttention.test.ts src/domain/selectors.test.ts
```

Expected: failure because new projection fields do not exist.

- [ ] **Step 4: Implement attention and selector projection**

Add:

```ts
export interface ChannelAttentionRailItem {
  key: 'unread' | 'followed_threads' | 'pending' | 'favorites';
  label: string;
  count: number;
  targetView: 'channels';
}
```

Extend `buildChannelWorkspace` signature carefully. Existing callers should receive default empty arrays so tests outside this task do not break.

- [ ] **Step 5: Run tests and commit**

Run:

```bash
npm test -- src/domain/channelAttention.test.ts src/domain/selectors.test.ts
```

Expected: both pass.

Commit:

```bash
git add apps/cognitive-os/src/domain/channelAttention.ts apps/cognitive-os/src/domain/channelAttention.test.ts apps/cognitive-os/src/domain/selectors.ts apps/cognitive-os/src/domain/selectors.test.ts
git commit -m "feat: project channel suite workspace context"
```

### Task 5: Resource Projection And Backend Hydration

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Test: `apps/cognitive-os/src/domain/backendResources.test.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`
- Test: `apps/cognitive-os/server/resourceRepository.test.ts`

- [ ] **Step 1: Write failing projection tests**

Assert that `projectBackendResources(snapshot)` includes:

```ts
expect(resources.channel_threads.rows['thread-message-sales-1']).toMatchObject({
  channelId: 'channel-sales',
  rootMessageId: 'message-sales-1',
});
expect(resources.channel_discussions.rows['discussion-channel-sales-channel-message-message-sales-1']).toBeDefined();
expect(resources.channel_pinned_items.rows['pin-channel-sales-channel-message-message-sales-1']).toBeDefined();
```

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- src/domain/backendResources.test.ts src/domain/backendResourceHydration.test.ts server/resourceRepository.test.ts
```

Expected: failure because resource tables are missing.

- [ ] **Step 3: Add P1 resource tables**

Update `resourceTableNames`, `ResourceRowByTable`, snapshot projection, and hydration lists for:

```text
channel_sections
channel_threads
channel_discussions
channel_pinned_items
```

- [ ] **Step 4: Run tests and commit**

Run:

```bash
npm test -- src/domain/backendResources.test.ts src/domain/backendResourceHydration.test.ts server/resourceRepository.test.ts
```

Expected: all pass.

Commit:

```bash
git add apps/cognitive-os/src/domain/backendResources.ts apps/cognitive-os/src/domain/backendResourceHydration.ts apps/cognitive-os/server/resourceRepository.ts apps/cognitive-os/src/domain/backendResources.test.ts apps/cognitive-os/src/domain/backendResourceHydration.test.ts apps/cognitive-os/server/resourceRepository.test.ts
git commit -m "feat: expose channel suite resources"
```

### Task 6: Backend Command Endpoints

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [ ] **Step 1: Write failing backend service tests**

Add tests for:

- `POST /api/workspaces/:workspaceId/channels/:channelId/threads`
- `POST /api/workspaces/:workspaceId/channels/:channelId/discussions`
- `POST /api/workspaces/:workspaceId/channels/:channelId/pins`

Each test must assert:

- request requires source channel permission in enterprise mode.
- response includes created object.
- repository contains object after command.
- audit event action is written.
- duplicate idempotency key returns existing result.

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- server/backendService.test.ts src/domain/backendApi.test.ts
```

Expected: failure because endpoints and client methods are missing.

- [ ] **Step 3: Implement backend routes**

Use existing backend route style. For each command:

- load snapshot/resources.
- validate channel exists.
- authorize actor.
- build domain object.
- persist through resource repository or resource mutation batch.
- append audit event.
- return JSON response.

Audit actions:

```text
channel.thread_created
channel.discussion_created
channel.item_pinned
```

- [ ] **Step 4: Implement backend API client methods**

Add client methods:

```ts
createChannelThread(input)
createChannelDiscussion(input)
pinChannelItem(input)
```

Return typed domain objects and propagate backend error messages.

- [ ] **Step 5: Run tests and commit**

Run:

```bash
npm test -- server/backendService.test.ts src/domain/backendApi.test.ts
```

Expected: targeted backend and API tests pass.

Commit:

```bash
git add apps/cognitive-os/server/backendService.ts apps/cognitive-os/src/domain/backendApi.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/src/domain/backendApi.test.ts
git commit -m "feat: add channel suite backend commands"
```

### Task 7: Frontend Channel Workspace Integration

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing UI tests**

Create tests for:

- attention rail shows `我关注的线程`.
- message row has actions for thread, discussion, and pin.
- creating discussion from a message renders discussion in the channel workspace.
- pinning a message shows it in the right context rail.

Use Testing Library role/name queries. Avoid brittle text that changes with counts.

- [ ] **Step 2: Run tests and confirm failure**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx
```

Expected: failure because UI does not render the new suite controls.

- [ ] **Step 3: Implement UI minimally**

In `App.tsx`:

- wire P1 arrays into local state.
- pass P1 arrays into `buildChannelWorkspace`.
- add handlers for local/mock mode and backend mode.
- add message actions with icon buttons and accessible labels:
  - `创建线程`
  - `创建讨论`
  - `置顶`
- add a compact attention rail above or beside the existing channel list.
- add a discussion panel for selected channel discussions.
- add pinned item list to the context rail.

In `App.css`:

- add stable dimensions for attention rail and message actions.
- keep dense operational styling.
- prevent message action buttons from resizing message rows.

- [ ] **Step 4: Run UI tests and commit**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx
```

Expected: UI tests pass.

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.css apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: surface channel suite conversation controls"
```

### Task 8: P1 Contract And Documentation Updates

**Files:**
- Modify: `docs/cognitive-os-api-contract.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/cognitive-os-object-relations-and-state-machines.md`
- Modify: `docs/superpowers/specs/2026-05-28-channel-collaboration-suite-design.md`
- Modify: `docs/superpowers/specs/2026-05-28-channel-collaboration-suite-technical-architecture.md`
- Modify: `docs/superpowers/plans/2026-05-28-channel-collaboration-suite-implementation.md`

- [x] **Step 1: Update API contract**

Document P1 endpoints, request bodies, response bodies, idempotency, RBAC, and audit actions.

- [x] **Step 2: Update data model docs**

Add new aggregate rows for `ChannelSection`, `ChannelThread`, `ChannelDiscussion`, and `ChannelPinnedItem`.

- [x] **Step 3: Update object relation docs**

Add thread/discussion/pin relationships:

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

- [x] **Step 4: Run documentation checks**

Run:

```bash
git diff --check
rg -n "待""定|FIX""ME" docs/cognitive-os-api-contract.md docs/cognitive-os-data-model-and-persistence.md docs/cognitive-os-object-relations-and-state-machines.md docs/superpowers/specs/2026-05-28-channel-collaboration-suite-design.md docs/superpowers/specs/2026-05-28-channel-collaboration-suite-technical-architecture.md docs/superpowers/plans/2026-05-28-channel-collaboration-suite-implementation.md
```

Expected: `git diff --check` exits 0; `rg` exits 1 with no matches.

- [x] **Step 5: Commit docs**

```bash
git add docs/cognitive-os-api-contract.md docs/cognitive-os-data-model-and-persistence.md docs/cognitive-os-object-relations-and-state-machines.md docs/superpowers/specs/2026-05-28-channel-collaboration-suite-design.md docs/superpowers/specs/2026-05-28-channel-collaboration-suite-technical-architecture.md docs/superpowers/plans/2026-05-28-channel-collaboration-suite-implementation.md
git commit -m "docs: document channel suite p1 contracts"
```

### Task 9: P1 Verification

**Files:**
- No production file changes.

- [ ] **Step 1: Run targeted P1 tests**

```bash
npm test -- src/domain/mockApi.test.ts src/domain/channelThreads.test.ts src/domain/channelDiscussions.test.ts src/domain/channelPins.test.ts src/domain/channelAttention.test.ts src/domain/selectors.test.ts src/domain/backendResources.test.ts src/domain/backendResourceHydration.test.ts server/resourceRepository.test.ts server/backendService.test.ts src/domain/backendApi.test.ts src/App.channelSuite.test.tsx
```

Expected: all targeted tests pass.

- [ ] **Step 2: Run full verification**

```bash
npm test
npm run build
npm run lint
```

Expected: all pass. Build may still report an existing chunk-size warning; do not treat that warning as a P1 failure unless the command exits non-zero.

- [ ] **Step 3: Browser smoke**

Run app and validate:

```bash
npm run dev
```

Smoke flow:

1. Open channel workspace.
2. Send a message.
3. Create a thread from that message.
4. Follow the thread and see it in `我关注的线程`.
5. Create discussion from the message.
6. Pin the message.
7. Confirm Daily Diff and Idea tabs still open for the same channel.

- [ ] **Step 4: Commit verification note**

If browser smoke needs a handoff note, add a short entry under `docs/superpowers/handoffs/`.

## P2-P5 Plan Decomposition

### P2 Work Artifacts Plan

Create a separate plan:

```text
docs/superpowers/plans/2026-05-29-channel-canvas-lists-implementation.md
```

Status: plan created; template materialization, current mixed Canvas/List tabs, and message-to-list are implemented. Before decision-to-canvas, the next P2 UI slice should split Canvas/Lists into a Slack-like channel tools area and keep lifecycle/workflow items in a separate stage strip. See `docs/superpowers/specs/2026-05-28-channel-tools-and-lifecycle-interaction-design.md`.

Scope:

- `ChannelCanvas`
- `ChannelCanvasBlock`
- `ChannelList`
- `ChannelListItem`
- template materialization
- message-to-list
- decision-to-canvas

Exit criteria:

- Idea Validation template creates Canvas and Lists.
- Message can become List item.
- Decision can become Canvas block.
- Canvas/List source refs appear in evidence and audit.

### P3 Workflow Commands Plan

Create a separate plan:

```text
docs/superpowers/plans/2026-05-30-channel-workflow-commands-implementation.md
```

Scope:

- command parser
- command registry
- `/signal`, `/idea`, `/research`, `/decision`, `/experiment`
- command preview UI
- approval/outbox integration

Exit criteria:

- Button and slash command paths call the same domain command.
- High-risk command enters approval.
- Agent Runtime and Workflow Outbox receive command outputs where required.

### P4 Governance, DM, External Rooms Plan

Create a separate plan:

```text
docs/superpowers/plans/2026-05-31-channel-governance-dm-external-implementation.md
```

Scope:

- visibility and room mode governance
- DM rooms
- DM promotion consent receipt
- external org refs
- metadata-only mode
- retention/audit filters

Exit criteria:

- DMs do not enter innovation loop by default.
- External rooms default to metadata-only.
- Promoting external feedback creates governed Signal with audit trail.

### P5 Search, AI Summary, Huddle Plan

Create a separate plan:

```text
docs/superpowers/plans/2026-06-01-channel-search-ai-huddle-implementation.md
```

Scope:

- permission-filtered search
- AI answer endpoint
- channel/thread/discussion summaries
- huddle session metadata
- notes canvas extraction

Exit criteria:

- Search cannot return unauthorized channel rows.
- AI answer cites source refs.
- Huddle notes can become decisions/actions only after policy permits.

## Final Branch Verification

Before merging the full P1 branch:

```bash
npm test
npm run build
npm run lint
git diff --check
```

After merging to `main`, run the same verification on `main`.
