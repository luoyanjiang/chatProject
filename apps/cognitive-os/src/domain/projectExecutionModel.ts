export type ProjectExecutionWorkItemKind = 'requirement' | 'story' | 'task';
export type ProjectExecutionWorkItemStatus = 'blocked' | 'done' | 'in_progress' | 'not_started';
export type ProjectExecutionPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface ProjectExecutionWorkItem {
  assigneeId?: string;
  blockedReason?: string;
  completedAt?: string;
  dependsOn: string[];
  dueDate?: string;
  externalRef?: string;
  id: string;
  kind: ProjectExecutionWorkItemKind;
  ownerId?: string;
  parentId?: string;
  priority: ProjectExecutionPriority;
  projectId: string;
  projectTitle: string;
  sourceRefs: string[];
  startDate?: string;
  status: ProjectExecutionWorkItemStatus;
  title: string;
  workflowStateId: string;
}

export interface ProjectExecutionModel {
  boardColumns: Array<{
    count: number;
    items: ProjectExecutionWorkItem[];
    label: string;
    status: ProjectExecutionWorkItemStatus;
  }>;
  dependencyWarnings: Array<{
    blockedBy: string;
    itemId: string;
    message: string;
  }>;
  listItems: ProjectExecutionWorkItem[];
  summary: {
    blocked: number;
    completionPercent: number;
    done: number;
    inProgress: number;
    overdue: number;
    total: number;
  };
  timeline: Array<{
    dueDate?: string;
    id: string;
    lane: string;
    startDate?: string;
    status: ProjectExecutionWorkItemStatus;
    title: string;
  }>;
}

const statusLabels: Record<ProjectExecutionWorkItemStatus, string> = {
  blocked: '阻塞',
  done: '完成',
  in_progress: '进行中',
  not_started: '未开始',
};

const statusOrder: ProjectExecutionWorkItemStatus[] = ['not_started', 'in_progress', 'blocked', 'done'];

const isBeforeDay = (date: string | undefined, day: string) => Boolean(date && date < day);

export const buildProjectExecutionModel = ({
  now,
  workItems,
}: {
  now: string;
  workItems: ProjectExecutionWorkItem[];
}): ProjectExecutionModel => {
  const today = now.slice(0, 10);
  const itemById = new Map(workItems.map((item) => [item.id, item]));
  const listItems = [...workItems].sort(
    (left, right) =>
      left.projectTitle.localeCompare(right.projectTitle, 'zh-CN') ||
      (left.startDate ?? '').localeCompare(right.startDate ?? '') ||
      left.id.localeCompare(right.id) ||
      left.title.localeCompare(right.title, 'zh-CN'),
  );
  const done = workItems.filter((item) => item.status === 'done').length;
  const blocked = workItems.filter((item) => item.status === 'blocked').length;
  const inProgress = workItems.filter((item) => item.status === 'in_progress').length;

  return {
    boardColumns: statusOrder.map((status) => {
      const items = listItems.filter((item) => item.status === status);

      return {
        count: items.length,
        items,
        label: statusLabels[status],
        status,
      };
    }),
    dependencyWarnings: listItems.flatMap((workItem) =>
      workItem.dependsOn
        .filter((dependencyId) => itemById.get(dependencyId)?.status !== 'done')
        .map((dependencyId) => ({
          blockedBy: dependencyId,
          itemId: workItem.id,
          message: `${workItem.title} 依赖未完成工作项 ${dependencyId}。`,
        })),
    ),
    listItems,
    summary: {
      blocked,
      completionPercent: Math.round((done / Math.max(workItems.length, 1)) * 100),
      done,
      inProgress,
      overdue: workItems.filter((item) => item.status !== 'done' && isBeforeDay(item.dueDate, today)).length,
      total: workItems.length,
    },
    timeline: listItems.map((item) => ({
      dueDate: item.dueDate,
      id: item.id,
      lane: item.projectTitle,
      startDate: item.startDate,
      status: item.status,
      title: item.title,
    })),
  };
};
