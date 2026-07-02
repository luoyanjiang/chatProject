import { describe, expect, it } from 'vitest';
import { buildProjectExecutionModel, type ProjectExecutionWorkItem } from './projectExecutionModel';

const item = (overrides: Partial<ProjectExecutionWorkItem> = {}): ProjectExecutionWorkItem => ({
  assigneeId: 'member-pm',
  blockedReason: undefined,
  completedAt: undefined,
  dependsOn: [],
  dueDate: '2026-07-18',
  externalRef: undefined,
  id: 'work-owned-cars-1',
  kind: 'requirement',
  ownerId: 'member-owner',
  parentId: undefined,
  priority: 'P1',
  projectId: 'project-owned-cars',
  projectTitle: '自营收车',
  sourceRefs: ['canvas:brd-owned-cars', 'list:req-owned-cars'],
  startDate: '2026-07-08',
  status: 'in_progress',
  title: '收车线索自动分配',
  workflowStateId: 'state-in-progress',
  ...overrides,
});

describe('projectExecutionModel', () => {
  it('projects work items into list, board, timeline and completion metrics', () => {
    const model = buildProjectExecutionModel({
      now: '2026-07-02T12:00:00.000Z',
      workItems: [
        item(),
        item({
          completedAt: '2026-07-02T10:00:00.000Z',
          id: 'work-owned-cars-2',
          status: 'done',
          title: '门店验收口径确认',
        }),
        item({
          blockedReason: '等待数据接口排期',
          dependsOn: ['work-owned-cars-1'],
          id: 'work-owned-cars-3',
          kind: 'story',
          status: 'blocked',
          title: '线索分发接口联调',
        }),
      ],
    });

    expect(model.summary).toEqual({
      blocked: 1,
      completionPercent: 33,
      done: 1,
      inProgress: 1,
      overdue: 0,
      total: 3,
    });
    expect(model.boardColumns.map((column) => column.status)).toEqual([
      'not_started',
      'in_progress',
      'blocked',
      'done',
    ]);
    expect(model.boardColumns.find((column) => column.status === 'blocked')?.items[0].title).toBe('线索分发接口联调');
    expect(model.timeline[0]).toMatchObject({
      id: 'work-owned-cars-1',
      lane: '自营收车',
      startDate: '2026-07-08',
    });
    expect(model.dependencyWarnings).toEqual([
      {
        blockedBy: 'work-owned-cars-1',
        itemId: 'work-owned-cars-3',
        message: '线索分发接口联调 依赖未完成工作项 work-owned-cars-1。',
      },
    ]);
  });

  it('marks unfinished work as overdue when the due date is before the current day', () => {
    const model = buildProjectExecutionModel({
      now: '2026-07-20T12:00:00.000Z',
      workItems: [
        item({
          dueDate: '2026-07-18',
          status: 'in_progress',
        }),
        item({
          dueDate: '2026-07-18',
          id: 'work-owned-cars-2',
          status: 'done',
        }),
      ],
    });

    expect(model.summary.overdue).toBe(1);
  });
});
