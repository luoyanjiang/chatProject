# Channel Workbench P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first SignalHub channel `工作台` surface so users can see attention items, start work, open recent documents/Lists, and reach workflow/Huddle actions from channel context.

**Architecture:** Add a projection-only workbench model and a focused React overview component, then route a new `workbench` channel tab through the existing channel shell. The implementation reuses existing ChannelWorkspace data plus existing workflow drafts/runs/outbox props from `AppChannelsRoute`; it does not add new persistence or make SignalHub canonical owner of workflow, decision, project, or agent lifecycle truth.

**Tech Stack:** Vite React, TypeScript, Vitest, Testing Library, lucide-react, existing SignalHub mock snapshot state.

---

## File Structure

- Modify `apps/cognitive-os/src/domain/workspaceNavigation.ts`
  - Add `workbench` to `ChannelWorkspaceTabKey`.
  - Add `工作台` metadata before `讨论`.
  - Exclude `workbench` from lifecycle stage tabs.
  - Keep `resolveChannelTabFromView('channels')` mapped to `discussion` for compatibility.
- Modify `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`
  - Update navigation compatibility expectations.
  - Assert `workbench` routes to `channels` and does not enter tools/lifecycle/governance.
- Create `apps/cognitive-os/src/components/channelWorkbenchModel.ts`
  - Pure selector for attention items, work starters, recent documents, active Lists, workflow summaries, and Huddle follow-ups.
- Create `apps/cognitive-os/src/components/channelWorkbenchModel.test.ts`
  - Unit tests for projection behavior with real domain-shaped objects.
- Create `apps/cognitive-os/src/components/ChannelWorkbenchOverview.tsx`
  - Dense operational overview with action callbacks.
- Create `apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx`
  - Component tests for rendering and callback routing.
- Modify `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`
  - Render `工作台` as the first channel tab.
  - Add a `LayoutDashboard` icon mapping.
- Modify `apps/cognitive-os/src/components/ChannelsView.tsx`
  - Accept workflow drafts/runs/outbox props.
  - Render `ChannelWorkbenchOverview` when `activeTab === 'workbench'`.
  - Route overview cards into existing Canvas/List/workflow/Huddle actions.
- Modify `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
  - Pass filtered `workflowDrafts`, `workflowRuns`, and `snapshotState.workflowOutboxItems` to `ChannelsView`.
- Modify `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
  - Add integration coverage for opening workbench and routing cards to Canvas/List/workflow builder.
- Modify `apps/cognitive-os/src/App.css`
  - Add restrained enterprise layout for workbench overview sections, cards, list rows, and mobile wrapping.

---

### Task 1: Add The Channel `workbench` Tab

**Files:**
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`
- Modify: `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`

- [ ] **Step 1: Write the failing navigation test**

Update `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`:

```ts
  it('keeps a compatibility list for resolving channel surfaces', () => {
    expect(channelWorkspaceTabs.map((item) => item.label)).toEqual([
      '工作台',
      '讨论',
      '每日洞察',
      '文档',
      'Lists',
      'Idea 池',
      '可行性验证',
      '立项包',
      '项目交接',
      '生产工单',
      '复盘学习',
      '知识资产',
      '频道治理',
    ]);

    expect(channelWorkspaceTabs.map((item) => item.view)).toEqual([
      'channels',
      'channels',
      'channels',
      'channels',
      'channels',
      'ideas',
      'ideas',
      'package',
      'pipeline',
      'workOrders',
      'review',
      'knowledge',
      'channels',
    ]);

    expect(resolveWorkspaceViewForChannelTab('workbench')).toBe('channels');
    expect(resolveWorkspaceViewForChannelTab('package')).toBe('package');
    expect(resolveWorkspaceViewForChannelTab('handoff')).toBe('pipeline');
    expect(resolveWorkspaceViewForChannelTab('workOrders')).toBe('workOrders');
    expect(resolveChannelTabFromView('channels')).toBe('discussion');
  });
```

Also update the `separates channel tools, lifecycle stages, and governance entry` test:

```ts
    expect(channelLifecycleStages.map((item) => item.label)).not.toContain('工作台');
    expect(channelTools.map((item) => item.label)).not.toContain('工作台');
```

- [ ] **Step 2: Run the navigation test and verify RED**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/domain/workspaceNavigation.test.ts
```

Expected: FAIL because `工作台` is not in `channelWorkspaceTabs` and `resolveWorkspaceViewForChannelTab('workbench')` is not accepted by the current type.

- [ ] **Step 3: Implement the navigation model**

Edit `apps/cognitive-os/src/domain/workspaceNavigation.ts`:

```ts
export type ChannelWorkspaceTabKey =
  | 'workbench'
  | 'discussion'
  | 'summary'
  | 'canvas'
  | 'lists'
  | 'ideas'
  | 'validation'
  | 'package'
  | 'handoff'
  | 'workOrders'
  | 'review'
  | 'knowledge'
  | 'governance';
```

Update lifecycle exclusion:

```ts
export type ChannelLifecycleStageKey = Exclude<
  ChannelWorkspaceTabKey,
  'workbench' | 'discussion' | ChannelToolKey | 'governance'
>;
```

Add the first `channelWorkspaceTabs` entry:

```ts
  {
    key: 'workbench',
    label: '工作台',
    description: '频道运行概览、待处理事项、最近文档、Lists、工作流和抱团 follow-up。',
    view: 'channels',
  },
```

- [ ] **Step 4: Implement tab rendering**

Edit `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`.

Update imports:

```ts
  LayoutDashboard,
```

Update icon map:

```ts
const channelTabIconByKey: Record<ChannelWorkspaceTabKey, LucideIcon> = {
  workbench: LayoutDashboard,
  discussion: MessageSquareText,
  summary: FileText,
  canvas: FileText,
  lists: ListChecks,
  knowledge: DatabaseZap,
  ideas: Lightbulb,
  validation: Search,
  package: PackageCheck,
  handoff: GitBranch,
  workOrders: ListChecks,
  review: RefreshCw,
  governance: ShieldCheck,
};
```

Add a `工作台` button before the existing `讨论` button:

```tsx
      <button
        aria-label="工作台"
        className={activeTab === 'workbench' ? 'channel-tab channel-home-tab active' : 'channel-tab channel-home-tab'}
        onClick={() => onSelectTab('workbench')}
        title="频道运行概览、待处理事项、最近文档、Lists、工作流和抱团 follow-up。"
        type="button"
      >
        <LayoutDashboard size={16} aria-hidden="true" />
        <span>工作台</span>
      </button>
```

- [ ] **Step 5: Verify GREEN**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/domain/workspaceNavigation.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit Task 1**

```bash
git add apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/domain/workspaceNavigation.test.ts apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx
git commit -m "Add channel workbench navigation tab"
```

---

### Task 2: Build The Workbench Projection Model

**Files:**
- Create: `apps/cognitive-os/src/components/channelWorkbenchModel.ts`
- Create: `apps/cognitive-os/src/components/channelWorkbenchModel.test.ts`

- [ ] **Step 1: Write the failing model tests**

Create `apps/cognitive-os/src/components/channelWorkbenchModel.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildChannelWorkbenchModel } from './channelWorkbenchModel';
import type {
  ChannelCanvas,
  ChannelHuddleNote,
  ChannelList,
  ChannelListItem,
  ChannelThread,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  ChannelWorkspace,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

const channel = {
  id: 'channel-sales',
  aiMode: 'copilot',
  createdAt: '2026-06-01T00:00:00.000Z',
  createdBy: 'member-sales',
  description: 'Sales renewal workspace',
  name: '中型客户转化',
  sectionId: 'section-growth',
  status: 'active',
  summary: 'Track renewal risks',
  type: '项目型',
  updatedAt: '2026-06-20T00:00:00.000Z',
  visibility: 'public',
} satisfies ChannelWorkspace['channel'];

const baseWorkspace: ChannelWorkspace = {
  channel,
  admins: [],
  participants: [],
  aiParticipants: [],
  messages: [],
  threads: [],
  discussions: [],
  pinnedItems: [],
  canvases: [],
  canvasBlocks: [],
  lists: [],
  listItems: [],
  huddleNotes: [],
  smartLinks: [],
  relatedTopics: [],
  relatedDiffs: [],
  relatedActions: [],
  contextMetrics: {
    actions: 0,
    diffs: 0,
    participants: 0,
    topics: 0,
  },
};

const canvas = (input: Partial<ChannelCanvas> & Pick<ChannelCanvas, 'id' | 'title' | 'updatedAt'>): ChannelCanvas => ({
  channelId: channel.id,
  createdAt: '2026-06-01T00:00:00.000Z',
  createdBy: 'member-sales',
  id: input.id,
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: input.title,
  updatedAt: input.updatedAt,
  ...input,
});

const list = (input: Partial<ChannelList> & Pick<ChannelList, 'id' | 'title' | 'updatedAt'>): ChannelList => ({
  channelId: channel.id,
  createdAt: '2026-06-01T00:00:00.000Z',
  createdBy: 'member-sales',
  fields: [],
  id: input.id,
  kind: 'decision_tracker',
  sourceRefs: [],
  status: 'active',
  title: input.title,
  updatedAt: input.updatedAt,
  ...input,
});

const listItem = (input: Partial<ChannelListItem> & Pick<ChannelListItem, 'id' | 'listId' | 'title' | 'status'>): ChannelListItem => ({
  channelId: channel.id,
  createdAt: '2026-06-01T00:00:00.000Z',
  createdBy: 'member-sales',
  fieldValues: {},
  id: input.id,
  linkedIdeaIds: [],
  linkedSignalIds: [],
  listId: input.listId,
  order: 1,
  sourceRefs: [],
  title: input.title,
  updatedAt: '2026-06-21T00:00:00.000Z',
  ...input,
});

const workflowDraft = (input: Partial<ChannelWorkflowDraft> & Pick<ChannelWorkflowDraft, 'id' | 'title' | 'status'>): ChannelWorkflowDraft => ({
  actorId: 'member-sales',
  channelId: channel.id,
  createdAt: '2026-06-01T00:00:00.000Z',
  id: input.id,
  sourceRefs: [`channel:${channel.id}`],
  status: input.status,
  steps: ['Collect evidence'],
  title: input.title,
  trigger: 'List item status changed',
  updatedAt: '2026-06-21T08:00:00.000Z',
  ...input,
});

const workflowRun = (input: Partial<ChannelWorkflowRun> & Pick<ChannelWorkflowRun, 'id' | 'draftId' | 'status'>): ChannelWorkflowRun => ({
  actorId: 'member-sales',
  channelId: channel.id,
  draftId: input.draftId,
  id: input.id,
  retryAvailable: true,
  retryCount: 0,
  sourceRefs: [`channel-workflow-draft:${input.draftId}`],
  startedAt: '2026-06-22T08:00:00.000Z',
  status: input.status,
  stepResults: [],
  title: 'Run evidence request',
  trigger: 'Manual',
  ...input,
});

describe('channelWorkbenchModel', () => {
  it('summarizes attention across threads workflows and huddle follow-ups', () => {
    const unreadThread: ChannelThread = {
      channelId: channel.id,
      createdAt: '2026-06-20T00:00:00.000Z',
      followerIds: ['member-sales'],
      id: 'thread-risk',
      lastReplyAt: '2026-06-22T09:00:00.000Z',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: ['member-sales'],
      readReceiptsByUserId: {},
      replyCount: 3,
      rootMessageId: 'message-risk',
      status: 'active',
      title: 'Renewal risk thread',
      unreadByUserIds: ['member-sales'],
      updatedAt: '2026-06-22T09:00:00.000Z',
    };
    const huddleNote: ChannelHuddleNote = {
      actionRecommendations: ['Create recurring evidence review'],
      agenda: [],
      attendeeNames: ['Ava'],
      channelId: channel.id,
      createdAt: '2026-06-22T09:00:00.000Z',
      createdBy: 'member-sales',
      decisions: ['Escalate enterprise risk'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      id: 'huddle-renewal-risk',
      opportunityLeads: [],
      risks: [],
      sourceRefs: [`channel:${channel.id}`],
      status: 'ready',
      summary: 'Risk huddle',
      title: 'Renewal risk huddle',
      todos: ['Assign evidence owner'],
      updatedAt: '2026-06-22T09:30:00.000Z',
    };
    const pendingDraft = workflowDraft({
      approval: { requiredApproverRole: 'channel_admin', status: 'pending' },
      id: 'workflow-pending',
      status: 'draft',
      title: 'ROI evidence request',
    });
    const failedRun = workflowRun({
      draftId: pendingDraft.id,
      failureReason: 'Connector timed out',
      id: 'run-failed',
      status: 'workflow_error',
    });
    const waitingRun = workflowRun({
      draftId: pendingDraft.id,
      id: 'run-waiting',
      status: 'in_progress',
      stepResults: [{ status: 'waiting_external_receipt', step: 'Send Jira handoff' }],
    });

    const model = buildChannelWorkbenchModel({
      currentActorId: 'member-sales',
      workflowDrafts: [pendingDraft],
      workflowOutboxItems: [],
      workflowRuns: [failedRun, waitingRun],
      workspace: {
        ...baseWorkspace,
        huddleNotes: [huddleNote],
        threads: [unreadThread],
      },
    });

    expect(model.attentionItems.map((item) => item.kind)).toEqual([
      'unread_thread',
      'workflow_approval',
      'workflow_failed',
      'workflow_waiting_external',
      'huddle_follow_up',
    ]);
    expect(model.attentionItems.find((item) => item.kind === 'workflow_failed')?.count).toBe(1);
    expect(model.huddleFollowUps[0]).toMatchObject({
      id: 'huddle-renewal-risk',
      openActionCount: 3,
      title: 'Renewal risk huddle',
    });
  });

  it('projects recent documents active lists and workflow cards', () => {
    const evidenceList = list({ id: 'list-evidence', title: '证据请求', updatedAt: '2026-06-22T08:00:00.000Z' });
    const model = buildChannelWorkbenchModel({
      workflowDrafts: [
        workflowDraft({ id: 'workflow-published', status: 'published', title: 'Submit ROI evidence request' }),
      ],
      workflowOutboxItems: [],
      workflowRuns: [
        workflowRun({
          draftId: 'workflow-published',
          id: 'run-latest',
          status: 'awaiting_user_action',
          startedAt: '2026-06-22T10:00:00.000Z',
        }),
      ],
      workspace: {
        ...baseWorkspace,
        canvases: [
          canvas({ id: 'canvas-old', title: '旧文档', updatedAt: '2026-06-20T08:00:00.000Z' }),
          canvas({ id: 'canvas-new', title: 'Idea 验证文档', updatedAt: '2026-06-22T09:00:00.000Z' }),
        ],
        listItems: [
          listItem({ id: 'item-open', listId: evidenceList.id, status: 'open', title: '补 ROI 证据' }),
          listItem({ id: 'item-done', listId: evidenceList.id, status: 'done', title: '确认合同条款' }),
          listItem({
            comments: [{ authorLabel: 'Ava', createdAt: '2026-06-22T09:00:00.000Z', id: 'comment-1', text: '需要来源' }],
            id: 'item-commented',
            listId: evidenceList.id,
            status: 'in_progress',
            title: '补 churn 风险',
          }),
        ],
        lists: [evidenceList],
      },
    });

    expect(model.recentCanvases.map((item) => item.id)).toEqual(['canvas-new', 'canvas-old']);
    expect(model.activeLists[0]).toMatchObject({
      commentCount: 1,
      id: 'list-evidence',
      itemCount: 3,
      openItemCount: 2,
      title: '证据请求',
    });
    expect(model.workflowCards[0]).toMatchObject({
      id: 'workflow-published',
      latestRunStatus: 'awaiting_user_action',
      statusLabel: '已发布',
      title: 'Submit ROI evidence request',
    });
  });
});
```

- [ ] **Step 2: Run the model test and verify RED**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/channelWorkbenchModel.test.ts
```

Expected: FAIL because `channelWorkbenchModel.ts` does not exist.

- [ ] **Step 3: Implement the model**

Create `apps/cognitive-os/src/components/channelWorkbenchModel.ts` with:

```ts
import type {
  ChannelCanvas,
  ChannelHuddleNote,
  ChannelList,
  ChannelListItem,
  ChannelThread,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ChannelWorkspace,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

export type ChannelWorkbenchAttentionKind =
  | 'unread_thread'
  | 'workflow_approval'
  | 'workflow_failed'
  | 'workflow_waiting_external'
  | 'huddle_follow_up';

export interface ChannelWorkbenchAttentionItem {
  count: number;
  detail: string;
  kind: ChannelWorkbenchAttentionKind;
  label: string;
  target: 'discussion' | 'workflow' | 'huddle';
}

export interface ChannelWorkbenchCanvasCard {
  blockCount: number;
  id: string;
  sourceCount: number;
  title: string;
  updatedAt: string;
}

export interface ChannelWorkbenchListCard {
  commentCount: number;
  id: string;
  itemCount: number;
  openItemCount: number;
  title: string;
  updatedAt: string;
  viewCount: number;
}

export interface ChannelWorkbenchWorkflowCard {
  id: string;
  latestRunStatus?: ChannelWorkflowRunStatus;
  sourceCount: number;
  statusLabel: string;
  stepCount: number;
  title: string;
  updatedAt: string;
}

export interface ChannelWorkbenchHuddleFollowUpCard {
  id: string;
  openActionCount: number;
  title: string;
  updatedAt: string;
}

export interface ChannelWorkbenchModel {
  activeLists: ChannelWorkbenchListCard[];
  attentionItems: ChannelWorkbenchAttentionItem[];
  huddleFollowUps: ChannelWorkbenchHuddleFollowUpCard[];
  recentCanvases: ChannelWorkbenchCanvasCard[];
  workflowCards: ChannelWorkbenchWorkflowCard[];
}

interface BuildChannelWorkbenchModelInput {
  currentActorId?: string;
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
  workspace: ChannelWorkspace;
}

const draftStatusLabels: Record<ChannelWorkflowDraft['status'], string> = {
  archived: '已归档',
  disabled: '已禁用',
  draft: '草稿',
  published: '已发布',
};

const sortUpdatedDesc = <T extends { updatedAt: string }>(items: T[]) =>
  [...items].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

const isActiveCanvas = (canvas: ChannelCanvas) => canvas.status === 'active';
const isActiveList = (list: ChannelList) => list.status === 'active';
const isOpenListItem = (item: ChannelListItem) => item.status === 'open' || item.status === 'in_progress';
const isThreadUnreadForActor = (thread: ChannelThread, actorId?: string) =>
  actorId ? thread.unreadByUserIds.includes(actorId) : thread.unreadByUserIds.length > 0;
const isRunWaitingForExternalReceipt = (run: ChannelWorkflowRun, outboxItems: WorkflowOutboxItem[]) =>
  run.stepResults.some((step) => step.status === 'waiting_external_receipt') ||
  outboxItems.some((item) => item.sourceId === run.id && item.status === 'queued');
const getLatestRunForDraft = (draft: ChannelWorkflowDraft, runs: ChannelWorkflowRun[]) =>
  runs
    .filter((run) => run.draftId === draft.id)
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];
const getHuddleOpenActionCount = (note: ChannelHuddleNote) =>
  note.decisions.length +
  Math.max(0, note.todos.length - note.generatedListItemIds.length) +
  note.actionRecommendations.length +
  Math.max(0, note.opportunityLeads.length - note.generatedOpportunityIds.length);

const compactAttentionItems = (items: ChannelWorkbenchAttentionItem[]) => items.filter((item) => item.count > 0);

export function buildChannelWorkbenchModel({
  currentActorId,
  workflowDrafts = [],
  workflowOutboxItems = [],
  workflowRuns = [],
  workspace,
}: BuildChannelWorkbenchModelInput): ChannelWorkbenchModel {
  const unreadThreadCount = workspace.threads.filter((thread) => isThreadUnreadForActor(thread, currentActorId)).length;
  const pendingApprovalCount = workflowDrafts.filter((draft) => draft.approval?.status === 'pending').length;
  const failedRunCount = workflowRuns.filter((run) => run.status === 'workflow_error').length;
  const waitingExternalCount = workflowRuns.filter((run) =>
    isRunWaitingForExternalReceipt(run, workflowOutboxItems),
  ).length;
  const huddleFollowUps = sortUpdatedDesc(
    workspace.huddleNotes
      .filter((note) => note.status !== 'archived')
      .map((note) => ({
        id: note.id,
        openActionCount: getHuddleOpenActionCount(note),
        title: note.title,
        updatedAt: note.updatedAt,
      }))
      .filter((card) => card.openActionCount > 0),
  ).slice(0, 3);

  const recentCanvases = sortUpdatedDesc(workspace.canvases.filter(isActiveCanvas))
    .slice(0, 4)
    .map((canvas) => ({
      blockCount: workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length,
      id: canvas.id,
      sourceCount: canvas.sourceRefs.length,
      title: canvas.title,
      updatedAt: canvas.updatedAt,
    }));

  const activeLists = sortUpdatedDesc(workspace.lists.filter(isActiveList))
    .slice(0, 4)
    .map((list) => {
      const items = workspace.listItems.filter((item) => item.listId === list.id);

      return {
        commentCount: items.reduce((total, item) => total + (item.comments?.length ?? 0), 0),
        id: list.id,
        itemCount: items.length,
        openItemCount: items.filter(isOpenListItem).length,
        title: list.title,
        updatedAt: list.updatedAt,
        viewCount: list.views?.length ?? 0,
      };
    });

  const workflowCards = sortUpdatedDesc(workflowDrafts.filter((draft) => draft.status !== 'archived'))
    .slice(0, 4)
    .map((draft) => {
      const latestRun = getLatestRunForDraft(draft, workflowRuns);

      return {
        id: draft.id,
        latestRunStatus: latestRun?.status,
        sourceCount: draft.sourceRefs.length,
        statusLabel: draft.approval?.status === 'pending' ? '待审批' : draftStatusLabels[draft.status],
        stepCount: draft.steps.length,
        title: draft.title,
        updatedAt: draft.updatedAt,
      };
    });

  return {
    activeLists,
    attentionItems: compactAttentionItems([
      {
        count: unreadThreadCount,
        detail: '有新回复的频道讨论线程',
        kind: 'unread_thread',
        label: '未读线程',
        target: 'discussion',
      },
      {
        count: pendingApprovalCount,
        detail: '等待频道管理员确认的工作流发布',
        kind: 'workflow_approval',
        label: '工作流待审批',
        target: 'workflow',
      },
      {
        count: failedRunCount,
        detail: '需要检查或重试的工作流运行',
        kind: 'workflow_failed',
        label: '运行失败',
        target: 'workflow',
      },
      {
        count: waitingExternalCount,
        detail: '等待外部系统回执的工作流运行',
        kind: 'workflow_waiting_external',
        label: '等待外部回执',
        target: 'workflow',
      },
      {
        count: huddleFollowUps.length,
        detail: '可转成文档、List 或工作流草稿的抱团输出',
        kind: 'huddle_follow_up',
        label: '抱团 follow-up',
        target: 'huddle',
      },
    ]),
    huddleFollowUps,
    recentCanvases,
    workflowCards,
  };
}
```

- [ ] **Step 4: Verify GREEN**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/channelWorkbenchModel.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

```bash
git add apps/cognitive-os/src/components/channelWorkbenchModel.ts apps/cognitive-os/src/components/channelWorkbenchModel.test.ts
git commit -m "Add channel workbench projection model"
```

---

### Task 3: Build The Workbench Overview Component

**Files:**
- Create: `apps/cognitive-os/src/components/ChannelWorkbenchOverview.tsx`
- Create: `apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx`

- [ ] **Step 1: Write the failing component test**

Create `apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx`:

```tsx
/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelWorkbenchOverview } from './ChannelWorkbenchOverview';
import type { ChannelWorkbenchModel } from './channelWorkbenchModel';

const model: ChannelWorkbenchModel = {
  activeLists: [
    {
      commentCount: 2,
      id: 'list-evidence',
      itemCount: 5,
      openItemCount: 3,
      title: '证据请求',
      updatedAt: '2026-06-22T08:00:00.000Z',
      viewCount: 2,
    },
  ],
  attentionItems: [
    {
      count: 2,
      detail: '等待频道管理员确认的工作流发布',
      kind: 'workflow_approval',
      label: '工作流待审批',
      target: 'workflow',
    },
  ],
  huddleFollowUps: [
    {
      id: 'huddle-risk',
      openActionCount: 3,
      title: '续约风险抱团',
      updatedAt: '2026-06-22T09:00:00.000Z',
    },
  ],
  recentCanvases: [
    {
      blockCount: 4,
      id: 'canvas-validation',
      sourceCount: 3,
      title: 'Idea 验证文档',
      updatedAt: '2026-06-22T09:00:00.000Z',
    },
  ],
  workflowCards: [
    {
      id: 'workflow-roi',
      latestRunStatus: 'awaiting_user_action',
      sourceCount: 2,
      statusLabel: '已发布',
      stepCount: 4,
      title: 'Submit ROI evidence request',
      updatedAt: '2026-06-22T10:00:00.000Z',
    },
  ],
};

describe('ChannelWorkbenchOverview', () => {
  afterEach(() => cleanup());

  it('renders work starters attention and operational objects', () => {
    render(
      <ChannelWorkbenchOverview
        model={model}
        onCreateCanvas={vi.fn()}
        onCreateHuddleNote={vi.fn()}
        onCreateList={vi.fn()}
        onOpenCanvas={vi.fn()}
        onOpenDiscussion={vi.fn()}
        onOpenList={vi.fn()}
        onOpenWorkflow={vi.fn()}
      />,
    );

    const overview = screen.getByRole('region', { name: '频道工作台' });
    expect(within(overview).getByText('工作流待审批')).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '新建文档' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '新建 List' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '创建工作流' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '记录抱团' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开文档：Idea 验证文档' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开 List：证据请求' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开工作流：Submit ROI evidence request' })).toBeTruthy();
    expect(within(overview).getByText('续约风险抱团')).toBeTruthy();
  });

  it('routes workbench actions through callbacks', async () => {
    const onCreateCanvas = vi.fn();
    const onCreateList = vi.fn();
    const onCreateHuddleNote = vi.fn();
    const onOpenCanvas = vi.fn();
    const onOpenList = vi.fn();
    const onOpenWorkflow = vi.fn();
    const onOpenDiscussion = vi.fn();

    render(
      <ChannelWorkbenchOverview
        model={model}
        onCreateCanvas={onCreateCanvas}
        onCreateHuddleNote={onCreateHuddleNote}
        onCreateList={onCreateList}
        onOpenCanvas={onOpenCanvas}
        onOpenDiscussion={onOpenDiscussion}
        onOpenList={onOpenList}
        onOpenWorkflow={onOpenWorkflow}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '新建文档' }));
    await userEvent.click(screen.getByRole('button', { name: '新建 List' }));
    await userEvent.click(screen.getByRole('button', { name: '创建工作流' }));
    await userEvent.click(screen.getByRole('button', { name: '记录抱团' }));
    await userEvent.click(screen.getByRole('button', { name: '打开文档：Idea 验证文档' }));
    await userEvent.click(screen.getByRole('button', { name: '打开 List：证据请求' }));
    await userEvent.click(screen.getByRole('button', { name: '打开工作流：Submit ROI evidence request' }));
    await userEvent.click(screen.getByRole('button', { name: '查看讨论' }));

    expect(onCreateCanvas).toHaveBeenCalledTimes(1);
    expect(onCreateList).toHaveBeenCalledTimes(1);
    expect(onOpenWorkflow).toHaveBeenCalledWith('workflow-roi');
    expect(onCreateHuddleNote).toHaveBeenCalledTimes(1);
    expect(onOpenCanvas).toHaveBeenCalledWith('canvas-validation');
    expect(onOpenList).toHaveBeenCalledWith('list-evidence');
    expect(onOpenDiscussion).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run the component test and verify RED**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/ChannelWorkbenchOverview.test.tsx
```

Expected: FAIL because `ChannelWorkbenchOverview.tsx` does not exist.

- [ ] **Step 3: Implement the component**

Create `apps/cognitive-os/src/components/ChannelWorkbenchOverview.tsx`:

```tsx
import { FileText, ListChecks, MessageSquareText, Mic, Plus, Workflow } from 'lucide-react';
import type { ChannelWorkbenchModel } from './channelWorkbenchModel';

interface ChannelWorkbenchOverviewProps {
  model: ChannelWorkbenchModel;
  onCreateCanvas: () => void;
  onCreateHuddleNote: () => void;
  onCreateList: () => void;
  onOpenCanvas: (canvasId: string) => void;
  onOpenDiscussion: () => void;
  onOpenList: (listId: string) => void;
  onOpenWorkflow: (workflowDraftId?: string) => void;
}

const runStatusLabels: Record<string, string> = {
  awaiting_user_action: '等待人工操作',
  canceled: '已取消',
  complete: '完成',
  in_progress: '运行中',
  workflow_error: '工作流错误',
};

export function ChannelWorkbenchOverview({
  model,
  onCreateCanvas,
  onCreateHuddleNote,
  onCreateList,
  onOpenCanvas,
  onOpenDiscussion,
  onOpenList,
  onOpenWorkflow,
}: ChannelWorkbenchOverviewProps) {
  return (
    <section aria-label="频道工作台" className="channel-workbench-overview">
      <div className="channel-workbench-header">
        <div>
          <p>SignalHub 工作台</p>
          <h2>从频道上下文继续推进工作</h2>
        </div>
        <button className="secondary-action" onClick={onOpenDiscussion} type="button">
          <MessageSquareText size={15} aria-hidden="true" />
          查看讨论
        </button>
      </div>

      <section aria-label="工作台关注事项" className="channel-workbench-attention">
        {model.attentionItems.length > 0 ? (
          model.attentionItems.map((item) => (
            <button
              className="channel-workbench-attention-item"
              key={item.kind}
              onClick={() => (item.target === 'workflow' ? onOpenWorkflow() : onOpenDiscussion())}
              type="button"
            >
              <span>{item.label}</span>
              <strong>{item.count}</strong>
              <small>{item.detail}</small>
            </button>
          ))
        ) : (
          <p className="channel-workbench-empty">当前没有需要立即处理的频道事项。</p>
        )}
      </section>

      <section aria-label="工作启动器" className="channel-workbench-starters">
        <button onClick={onCreateCanvas} type="button">
          <FileText size={16} aria-hidden="true" />
          <span>新建文档</span>
        </button>
        <button onClick={onCreateList} type="button">
          <ListChecks size={16} aria-hidden="true" />
          <span>新建 List</span>
        </button>
        <button onClick={() => onOpenWorkflow()} type="button">
          <Workflow size={16} aria-hidden="true" />
          <span>创建工作流</span>
        </button>
        <button onClick={onCreateHuddleNote} type="button">
          <Mic size={16} aria-hidden="true" />
          <span>记录抱团</span>
        </button>
      </section>

      <div className="channel-workbench-grid">
        <section aria-label="最近文档" className="channel-workbench-panel">
          <header>
            <h3>最近文档</h3>
            <small>{model.recentCanvases.length} 个活跃文档</small>
          </header>
          {model.recentCanvases.map((canvas) => (
            <button
              aria-label={`打开文档：${canvas.title}`}
              className="channel-workbench-object"
              key={canvas.id}
              onClick={() => onOpenCanvas(canvas.id)}
              type="button"
            >
              <strong>{canvas.title}</strong>
              <small>{canvas.blockCount} 块 · {canvas.sourceCount} 来源</small>
            </button>
          ))}
          {model.recentCanvases.length === 0 && <p className="channel-workbench-empty">还没有频道文档。</p>}
        </section>

        <section aria-label="活跃 Lists" className="channel-workbench-panel">
          <header>
            <h3>活跃 Lists</h3>
            <small>{model.activeLists.length} 个表</small>
          </header>
          {model.activeLists.map((list) => (
            <button
              aria-label={`打开 List：${list.title}`}
              className="channel-workbench-object"
              key={list.id}
              onClick={() => onOpenList(list.id)}
              type="button"
            >
              <strong>{list.title}</strong>
              <small>{list.openItemCount}/{list.itemCount} 未完成 · {list.commentCount} 评论 · {list.viewCount} 视图</small>
            </button>
          ))}
          {model.activeLists.length === 0 && <p className="channel-workbench-empty">还没有频道 List。</p>}
        </section>

        <section aria-label="工作流状态" className="channel-workbench-panel">
          <header>
            <h3>工作流状态</h3>
            <small>{model.workflowCards.length} 个草稿或已发布流程</small>
          </header>
          {model.workflowCards.map((workflow) => (
            <button
              aria-label={`打开工作流：${workflow.title}`}
              className="channel-workbench-object"
              key={workflow.id}
              onClick={() => onOpenWorkflow(workflow.id)}
              type="button"
            >
              <strong>{workflow.title}</strong>
              <small>
                {workflow.statusLabel} · {workflow.stepCount} 步 · {workflow.sourceCount} 来源
                {workflow.latestRunStatus ? ` · 最近${runStatusLabels[workflow.latestRunStatus]}` : ''}
              </small>
            </button>
          ))}
          {model.workflowCards.length === 0 && (
            <button className="channel-workbench-object create" onClick={() => onOpenWorkflow()} type="button">
              <Plus size={14} aria-hidden="true" />
              <strong>创建第一个频道工作流</strong>
              <small>从模板或频道讨论开始。</small>
            </button>
          )}
        </section>

        <section aria-label="抱团 follow-up" className="channel-workbench-panel">
          <header>
            <h3>抱团 follow-up</h3>
            <small>{model.huddleFollowUps.length} 个可转化输出</small>
          </header>
          {model.huddleFollowUps.map((huddle) => (
            <article className="channel-workbench-object static" key={huddle.id}>
              <strong>{huddle.title}</strong>
              <small>{huddle.openActionCount} 个决策、任务或建议待转化</small>
            </article>
          ))}
          {model.huddleFollowUps.length === 0 && <p className="channel-workbench-empty">暂无未处理抱团输出。</p>}
        </section>
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Verify GREEN**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/ChannelWorkbenchOverview.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 3**

```bash
git add apps/cognitive-os/src/components/ChannelWorkbenchOverview.tsx apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx
git commit -m "Add channel workbench overview component"
```

---

### Task 4: Route Workbench Into The Channel Shell

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`

- [ ] **Step 1: Write the failing integration test**

Append this test to `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`:

```tsx
  it('opens the channel workbench and routes cards into documents lists and workflow builder', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:15:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );
    const targetList = snapshot.channelLists.find(
      (list) => list.channelId === 'channel-sales' && list.title === '项目任务表',
    );

    if (!targetCanvas || !targetList) {
      throw new Error('Expected target canvas and list in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelWorkflowDrafts: [
          {
            actorId: 'member-sales-lead',
            channelId: 'channel-sales',
            createdAt: '2026-06-09T10:50:00.000Z',
            id: 'workflow-workbench-roi',
            sourceRefs: ['channel:channel-sales', `channel-canvas:${targetCanvas.id}`],
            status: 'published',
            steps: ['收集证据', '生成文档段落', '请求审批'],
            title: 'Submit ROI evidence request',
            trigger: 'List item status changed',
            updatedAt: '2026-06-09T11:00:00.000Z',
          },
        ],
        channelWorkflowRuns: [
          {
            actorId: 'member-sales-lead',
            channelId: 'channel-sales',
            draftId: 'workflow-workbench-roi',
            id: 'run-workbench-roi',
            retryAvailable: true,
            retryCount: 0,
            sourceRefs: ['channel-workflow-draft:workflow-workbench-roi'],
            startedAt: '2026-06-09T11:05:00.000Z',
            status: 'awaiting_user_action',
            stepResults: [{ status: 'awaiting_user_action', step: '请求审批' }],
            title: 'Submit ROI evidence request',
            trigger: 'List item status changed',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'workbench',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const workbench = await screen.findByRole('region', { name: '频道工作台' });
    expect(within(workbench).getByRole('button', { name: `打开文档：${targetCanvas.title}` })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: `打开 List：${targetList.title}` })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '打开工作流：Submit ROI evidence request' })).toBeTruthy();

    await userEvent.click(within(workbench).getByRole('button', { name: `打开文档：${targetCanvas.title}` }));
    expect(await screen.findByRole('region', { name: '频道文档' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: '工作台' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '工作台' }));
    const reopenedWorkbench = await screen.findByRole('region', { name: '频道工作台' });
    await userEvent.click(within(reopenedWorkbench).getByRole('button', { name: `打开 List：${targetList.title}` }));
    expect(await screen.findByRole('region', { name: '频道 Lists' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '工作台' }));
    const workflowWorkbench = await screen.findByRole('region', { name: '频道工作台' });
    await userEvent.click(
      within(workflowWorkbench).getByRole('button', { name: '打开工作流：Submit ROI evidence request' }),
    );
    expect(await screen.findByRole('region', { name: 'Workflow Builder 工作区' })).toBeTruthy();
  }, 10000);
```

- [ ] **Step 2: Run the integration test and verify RED**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because `activeChannelTab: 'workbench'` is not routed to the overview.

- [ ] **Step 3: Wire `ChannelsView` props and rendering**

Edit `apps/cognitive-os/src/components/ChannelsView.tsx`.

Add imports:

```ts
import { ChannelWorkbenchOverview } from './ChannelWorkbenchOverview';
import { buildChannelWorkbenchModel } from './channelWorkbenchModel';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
```

Extend domain type imports:

```ts
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
```

Add props:

```ts
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
```

Default them in the component parameter list:

```ts
  workflowDrafts = [],
  workflowOutboxItems = [],
  workflowRuns = [],
```

Create the model near other derived state:

```ts
  const channelWorkbenchModel = useMemo(
    () =>
      buildChannelWorkbenchModel({
        currentActorId,
        workflowDrafts,
        workflowOutboxItems,
        workflowRuns,
        workspace,
      }),
    [currentActorId, workflowDrafts, workflowOutboxItems, workflowRuns, workspace],
  );
```

Add handlers inside `ChannelsView`:

```ts
  const handleOpenListFromWorkbench = (listId: string) => {
    setLocalPendingListFocusListId(listId);
    onSelectTab('lists');
  };

  const handleOpenWorkflowFromWorkbench = () => {
    onOpenToolDraft?.('workflow');
  };
```

Render before the Canvas/List branch:

```tsx
        {activeTab === 'workbench' ? (
          <ChannelWorkbenchOverview
            model={channelWorkbenchModel}
            onCreateCanvas={() => {
              const canvasId = onCreateCanvas();
              if (canvasId) {
                onOpenCanvasArtifact(canvasId);
                return;
              }
              onSelectTab('canvas');
            }}
            onCreateHuddleNote={() => {
              onCreateHuddleNote();
            }}
            onCreateList={() => {
              const listId = onCreateList();
              if (listId) {
                handleOpenListFromWorkbench(listId);
                return;
              }
              onSelectTab('lists');
            }}
            onOpenCanvas={onOpenCanvasArtifact}
            onOpenDiscussion={() => onSelectTab('discussion')}
            onOpenList={handleOpenListFromWorkbench}
            onOpenWorkflow={handleOpenWorkflowFromWorkbench}
          />
        ) : activeTab === 'canvas' ? (
```

- [ ] **Step 4: Pass workflow data from `AppChannelsRoute`**

Edit `apps/cognitive-os/src/app/AppChannelsRoute.tsx` where `<ChannelsView />` is rendered:

```tsx
      workflowDrafts={workflowDrafts}
      workflowOutboxItems={snapshotState.workflowOutboxItems}
      workflowRuns={workflowRuns}
```

- [ ] **Step 5: Verify GREEN**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/App.slackCanvasListIntegration.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit Task 4**

```bash
git add apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/app/AppChannelsRoute.tsx apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx
git commit -m "Route channel workbench overview"
```

---

### Task 5: Style The Workbench For Dense Enterprise Use

**Files:**
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write CSS contract test by extending component assertions**

Extend `apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx`:

```tsx
    expect(overview.className).toContain('channel-workbench-overview');
    expect(within(overview).getByRole('region', { name: '工作台关注事项' }).className).toContain(
      'channel-workbench-attention',
    );
```

- [ ] **Step 2: Run the component test and verify RED or existing class coverage**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/ChannelWorkbenchOverview.test.tsx
```

Expected: PASS if classes were already added in Task 3. This is acceptable because the CSS task styles existing class contracts rather than adding behavior. Do not change production logic in this task.

- [ ] **Step 3: Add restrained workbench styles**

Add to `apps/cognitive-os/src/App.css` near the channel workspace styles:

```css
.channel-workbench-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 18px 20px 28px;
}

.channel-workbench-header,
.channel-workbench-attention,
.channel-workbench-starters,
.channel-workbench-panel {
  border: 1px solid #d8dee8;
  background: #ffffff;
  border-radius: 8px;
}

.channel-workbench-header {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
}

.channel-workbench-header p,
.channel-workbench-header h2,
.channel-workbench-panel h3 {
  margin: 0;
}

.channel-workbench-header p {
  color: #5f6b7a;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}

.channel-workbench-header h2 {
  color: #18202f;
  font-size: 20px;
}

.channel-workbench-attention,
.channel-workbench-starters {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  padding: 12px;
}

.channel-workbench-attention-item,
.channel-workbench-starters button,
.channel-workbench-object {
  border: 1px solid #d8dee8;
  background: #f8fafc;
  border-radius: 8px;
  color: #18202f;
  cursor: pointer;
  min-width: 0;
  text-align: left;
}

.channel-workbench-attention-item {
  display: grid;
  gap: 4px;
  grid-template-columns: 1fr auto;
  padding: 12px;
}

.channel-workbench-attention-item small {
  color: #5f6b7a;
  grid-column: 1 / -1;
}

.channel-workbench-starters button {
  align-items: center;
  display: flex;
  gap: 8px;
  justify-content: flex-start;
  padding: 11px 12px;
}

.channel-workbench-grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.channel-workbench-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}

.channel-workbench-panel header {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.channel-workbench-panel header small,
.channel-workbench-object small,
.channel-workbench-empty {
  color: #5f6b7a;
}

.channel-workbench-object {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 11px 12px;
}

.channel-workbench-object.static {
  cursor: default;
}

.channel-workbench-object:hover,
.channel-workbench-object:focus-visible,
.channel-workbench-attention-item:hover,
.channel-workbench-attention-item:focus-visible,
.channel-workbench-starters button:hover,
.channel-workbench-starters button:focus-visible {
  background: #eef4ff;
  border-color: #8fb5ff;
  outline: none;
}

.channel-workbench-empty {
  margin: 0;
  padding: 8px 0;
}

@media (max-width: 900px) {
  .channel-workbench-grid {
    grid-template-columns: 1fr;
  }

  .channel-workbench-header {
    align-items: flex-start;
    flex-direction: column;
  }
}
```

- [ ] **Step 4: Run style-adjacent tests**

Run:

```bash
cd apps/cognitive-os
npm test -- --run src/components/ChannelWorkbenchOverview.test.tsx src/App.slackCanvasListIntegration.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 5**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/components/ChannelWorkbenchOverview.test.tsx
git commit -m "Style channel workbench overview"
```

---

### Task 6: Final Verification

**Files:**
- Verify all files changed in Tasks 1-5.

- [ ] **Step 1: Run focused tests**

```bash
cd apps/cognitive-os
npm test -- --run src/domain/workspaceNavigation.test.ts src/components/channelWorkbenchModel.test.ts src/components/ChannelWorkbenchOverview.test.tsx src/App.slackCanvasListIntegration.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run formatting whitespace check**

```bash
git diff --check
```

Expected: no output and exit code 0.

- [ ] **Step 3: Run full build and lint**

```bash
cd apps/cognitive-os
npm run build
npm run lint
```

Expected: PASS.

- [ ] **Step 4: Run full test suite if time permits before final delivery**

```bash
cd apps/cognitive-os
npm test
```

Expected: PASS.

- [ ] **Step 5: Inspect git status**

```bash
git status --short
```

Expected: only intentional code/doc changes are present. Existing unrelated `AGENTS.md` remains unstaged.

---

## Self-Review

- Spec coverage: P0 implements the visible `工作台` tab, attention strip, work starters, recent documents/Lists, workflow status, Huddle follow-up cards, and routing into existing detailed surfaces. P1 editor drag/drop and deeper workflow publish checklist work remains intentionally out of scope.
- Placeholder scan: no red-flag placeholder patterns remain in the plan.
- Type consistency: `workbench` is a `ChannelWorkspaceTabKey`, not a `ChannelToolKey` or `ChannelLifecycleStageKey`. Workbench workflow data flows as `ChannelWorkflowDraft[]`, `ChannelWorkflowRun[]`, and `WorkflowOutboxItem[]`.
- Boundary check: no new persistence, schema, OntoCore ownership, DeliveryHub execution truth, or Agent lifecycle ownership is introduced.
- Execution default: because the user said "开始", proceed with inline execution using `superpowers:executing-plans` unless the user interrupts and requests subagents.
