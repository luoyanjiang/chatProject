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

const channel = {
  aiMode: '协作',
  id: 'channel-sales',
  members: 3,
  name: '中型客户转化',
  status: 'Active',
  summary: 'Track renewal risks',
  type: '项目型',
  visibility: 'public',
} satisfies ChannelWorkspace['channel'];

const baseWorkspace: ChannelWorkspace = {
  admins: [],
  aiParticipants: [],
  canvasBlocks: [],
  canvases: [],
  channel,
  contextMetrics: {
    actions: 0,
    diffs: 0,
    participants: 0,
    topics: 0,
  },
  discussions: [],
  huddleNotes: [],
  listItems: [],
  lists: [],
  messages: [],
  participants: [],
  pinnedItems: [],
  relatedActions: [],
  relatedDiffs: [],
  relatedTopics: [],
  smartLinks: [],
  threads: [],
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

const listItem = (
  input: Partial<ChannelListItem> & Pick<ChannelListItem, 'id' | 'listId' | 'status' | 'title'>,
): ChannelListItem => ({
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
  status: input.status,
  title: input.title,
  updatedAt: '2026-06-21T00:00:00.000Z',
  ...input,
});

const workflowDraft = (
  input: Partial<ChannelWorkflowDraft> & Pick<ChannelWorkflowDraft, 'id' | 'status' | 'title'>,
): ChannelWorkflowDraft => ({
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

const workflowRun = (
  input: Partial<ChannelWorkflowRun> & Pick<ChannelWorkflowRun, 'draftId' | 'id' | 'status'>,
): ChannelWorkflowRun => ({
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
          startedAt: '2026-06-22T10:00:00.000Z',
          status: 'awaiting_user_action',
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
