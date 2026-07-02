import { describe, expect, it } from 'vitest';
import { buildProjectManagementAgentQueue } from './projectManagementAgentQueue';
import type { ProjectManagementLifecycleProjectFact } from './projectManagementLifecycleProjection';

const project = (
  overrides: Partial<ProjectManagementLifecycleProjectFact> = {},
): ProjectManagementLifecycleProjectFact => ({
  channelId: 'channel-project-owned-cars',
  id: 'project-owned-cars',
  ownerId: 'member-owner',
  projectTitle: '自营收车',
  sourceRefs: ['canvas:brd-owned-cars', 'channel:channel-project-owned-cars'],
  submittedAt: '2026-07-02T08:00:00.000Z',
  ...overrides,
});

describe('projectManagementAgentQueue', () => {
  it('plans agent work across BRD review, priority scoring, risk and retrospective synthesis', () => {
    const queue = buildProjectManagementAgentQueue({
      now: '2026-07-02T12:00:00.000Z',
      projects: [
        project({
          reviewStartedAt: '2026-07-02T08:30:00.000Z',
        }),
        project({
          approvedAt: '2026-07-02T09:00:00.000Z',
          channelId: 'channel-project-dcn',
          id: 'project-dcn',
          priorityRank: 2,
          projectTitle: 'DCN',
          sourceRefs: ['canvas:brd-dcn'],
        }),
        project({
          approvedAt: '2026-07-02T09:30:00.000Z',
          channelId: 'channel-project-store-sales',
          id: 'project-store-sales',
          projectTitle: '门店销售',
          sourceRefs: ['canvas:brd-store-sales'],
          tracking: {
            effectRecorded: false,
            progressPercent: 61,
            requirementDone: 5,
            requirementTotal: 9,
            riskStars: 5,
          },
        }),
        project({
          channelId: 'channel-project-category-motion',
          id: 'project-category-motion',
          projectTitle: '品类动效',
          retrospective: {
            hasEffectEvidence: true,
            hasKnowledgeProposal: false,
            isArchived: false,
          },
          sourceRefs: ['canvas:retro-category-motion'],
        }),
      ],
    });

    expect(queue.summary).toEqual({
      blocked: 0,
      ready: 4,
      total: 4,
    });
    expect(queue.items.map((item) => item.task)).toEqual([
      'tracking_risk_review',
      'brd_review',
      'priority_parameter_suggestion',
      'retrospective_synthesis',
    ]);
    expect(queue.items[0]).toMatchObject({
      expectedHumanConfirmation: 'PMO 确认风险动作后再写入项目频道或外部系统。',
      projectTitle: '门店销售',
      priority: 'P0',
      task: 'tracking_risk_review',
    });
    expect(queue.items[0].agentInput.context.requirementSummary).toContain('需求 5/9');
    expect(queue.items[1].agentInput.sourceRefs).toContain('canvas:brd-owned-cars');
  });

  it('keeps completed and archived projects out of the active queue', () => {
    const queue = buildProjectManagementAgentQueue({
      now: '2026-07-02T12:00:00.000Z',
      projects: [
        project({
          archivedAt: '2026-07-02T11:00:00.000Z',
          retrospective: {
            hasEffectEvidence: true,
            hasKnowledgeProposal: true,
            isArchived: true,
          },
        }),
      ],
    });

    expect(queue.items).toEqual([]);
    expect(queue.summary.total).toBe(0);
  });
});
