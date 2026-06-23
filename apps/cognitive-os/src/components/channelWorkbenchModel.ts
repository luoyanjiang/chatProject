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
