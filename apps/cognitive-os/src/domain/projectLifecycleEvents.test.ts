import { describe, expect, it } from 'vitest';
import {
  createProjectLifecycleEvent,
  reduceProjectLifecycleState,
  summarizeProjectLifecycleState,
} from './projectLifecycleEvents';

describe('projectLifecycleEvents', () => {
  it('creates auditable events with deterministic idempotency keys', () => {
    const event = createProjectLifecycleEvent({
      actorId: 'member-owner',
      occurredAt: '2026-07-02T08:00:00.000Z',
      projectId: 'project-owned-cars',
      projectTitle: '自营收车',
      sourceRefs: ['canvas:brd-owned-cars', 'channel:owned-cars'],
      type: 'project.initiation_submitted',
    });

    expect(event.id).toBe('event-project-owned-cars-project-initiation-submitted-2026-07-02T08-00-00-000Z');
    expect(event.idempotencyKey).toBe(
      'project-owned-cars:project.initiation_submitted:2026-07-02T08:00:00.000Z',
    );
    expect(event.stageAfter).toBe('submitted');
    expect(event.sourceRefs).toEqual(['canvas:brd-owned-cars', 'channel:owned-cars']);
  });

  it('reduces the lifecycle timeline in occurrence order and ignores duplicate idempotency keys', () => {
    const events = [
      createProjectLifecycleEvent({
        actorId: 'member-pmo',
        occurredAt: '2026-07-02T10:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['message:review-approved'],
        type: 'project.initiation_approved',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-owner',
        occurredAt: '2026-07-02T08:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['canvas:brd-owned-cars'],
        type: 'project.initiation_submitted',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-owner',
        occurredAt: '2026-07-02T08:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['canvas:brd-owned-cars'],
        type: 'project.initiation_submitted',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-pmo',
        occurredAt: '2026-07-02T11:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['message:priority-published'],
        type: 'project.priority_published',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-owner',
        occurredAt: '2026-07-02T12:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['list:req-owned-cars'],
        type: 'project.execution_started',
      }),
    ];

    const state = reduceProjectLifecycleState(events);

    expect(state.stage).toBe('tracking');
    expect(state.eventCount).toBe(4);
    expect(state.timeline.map((event) => event.type)).toEqual([
      'project.initiation_submitted',
      'project.initiation_approved',
      'project.priority_published',
      'project.execution_started',
    ]);
    expect(state.sourceRefs).toEqual([
      'canvas:brd-owned-cars',
      'message:review-approved',
      'message:priority-published',
      'list:req-owned-cars',
    ]);
  });

  it('summarizes rejection and approved tracking states for management surfaces', () => {
    const rejected = reduceProjectLifecycleState([
      createProjectLifecycleEvent({
        actorId: 'member-owner',
        occurredAt: '2026-07-02T08:00:00.000Z',
        projectId: 'project-dcn',
        projectTitle: 'DCN',
        sourceRefs: ['canvas:brd-dcn'],
        type: 'project.initiation_submitted',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-pmo',
        occurredAt: '2026-07-02T09:00:00.000Z',
        payload: {
          reason: '核心假设缺少数据支撑。',
        },
        projectId: 'project-dcn',
        projectTitle: 'DCN',
        sourceRefs: ['message:review-rejected'],
        type: 'project.initiation_rejected',
      }),
    ]);

    expect(rejected.stage).toBe('rejected');
    expect(summarizeProjectLifecycleState(rejected)).toMatchObject({
      label: '立项退回',
      nextAction: '回到项目频道补齐 BRD、证据和委员会意见后再提交。',
      tone: 'critical',
    });

    const tracking = reduceProjectLifecycleState([
      createProjectLifecycleEvent({
        actorId: 'member-owner',
        occurredAt: '2026-07-02T08:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['canvas:brd-owned-cars'],
        type: 'project.initiation_submitted',
      }),
      createProjectLifecycleEvent({
        actorId: 'member-pmo',
        occurredAt: '2026-07-02T10:00:00.000Z',
        projectId: 'project-owned-cars',
        projectTitle: '自营收车',
        sourceRefs: ['message:priority-published'],
        type: 'project.priority_published',
      }),
    ]);

    expect(summarizeProjectLifecycleState(tracking)).toMatchObject({
      label: '已发布优先级',
      nextAction: '进入项目跟进，关注需求完成、资源压力、风险和上线效果。',
      tone: 'info',
    });
  });
});
