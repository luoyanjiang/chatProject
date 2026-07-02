import { describe, expect, it } from 'vitest';
import {
  buildProjectManagementLifecycleProjection,
  type ProjectManagementLifecycleProjectFact,
} from './projectManagementLifecycleProjection';

const baseProject = (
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

describe('projectManagementLifecycleProjection', () => {
  it('projects project facts into lifecycle stage counts and deduped timelines', () => {
    const projection = buildProjectManagementLifecycleProjection({
      now: '2026-07-02T12:00:00.000Z',
      projects: [
        baseProject({
          approvedAt: '2026-07-02T09:30:00.000Z',
          priorityPublishedAt: '2026-07-02T10:00:00.000Z',
          priorityRank: 1,
          tracking: {
            effectRecorded: false,
            progressPercent: 72,
            requirementDone: 8,
            requirementTotal: 11,
            riskStars: 4,
          },
        }),
        baseProject({
          channelId: 'channel-project-dcn',
          id: 'project-dcn',
          projectTitle: 'DCN',
          rejectedAt: '2026-07-02T09:00:00.000Z',
          rejectionReason: '核心假设缺少数据分析支撑。',
          sourceRefs: ['canvas:brd-dcn'],
        }),
        baseProject({
          archivedAt: '2026-07-02T11:30:00.000Z',
          channelId: 'channel-project-category-motion',
          id: 'project-category-motion',
          projectTitle: '品类动效',
          retrospective: {
            hasEffectEvidence: true,
            hasKnowledgeProposal: true,
            isArchived: true,
          },
          sourceRefs: ['canvas:retro-category-motion'],
        }),
      ],
    });

    expect(projection.stageCounts).toMatchObject({
      archived: 1,
      rejected: 1,
      tracking: 1,
    });
    expect(projection.projects.find((project) => project.projectTitle === '自营收车')?.timeline.map((event) => event.type)).toEqual([
      'project.initiation_submitted',
      'project.initiation_approved',
      'project.priority_published',
      'project.execution_started',
    ]);
    expect(projection.projects.find((project) => project.projectTitle === '品类动效')?.summary.label).toBe('复盘归档');
  });

  it('creates an attention queue for rejected, high-risk, effect-blocked and learning-ready projects', () => {
    const projection = buildProjectManagementLifecycleProjection({
      now: '2026-07-02T12:00:00.000Z',
      projects: [
        baseProject({
          approvedAt: '2026-07-02T09:30:00.000Z',
          priorityPublishedAt: '2026-07-02T10:00:00.000Z',
          tracking: {
            effectRecorded: false,
            progressPercent: 54,
            requirementDone: 3,
            requirementTotal: 7,
            riskStars: 5,
          },
        }),
        baseProject({
          channelId: 'channel-project-dcn',
          id: 'project-dcn',
          projectTitle: 'DCN',
          rejectedAt: '2026-07-02T09:00:00.000Z',
          rejectionReason: '核心假设缺少数据分析支撑。',
          sourceRefs: ['canvas:brd-dcn'],
        }),
        baseProject({
          channelId: 'channel-project-store-sales',
          id: 'project-store-sales',
          projectTitle: '门店销售',
          retrospective: {
            hasEffectEvidence: true,
            hasKnowledgeProposal: false,
            isArchived: false,
          },
          sourceRefs: ['canvas:retro-store-sales'],
        }),
      ],
    });

    expect(projection.attentionQueue.map((item) => item.reasonCode)).toEqual([
      'tracking_high_risk',
      'tracking_effect_missing',
      'initiation_rejected',
      'retrospective_learning_pending',
    ]);
    expect(projection.attentionQueue[0]).toMatchObject({
      projectTitle: '自营收车',
      tone: 'critical',
    });
    expect(projection.attentionQueue.find((item) => item.projectTitle === 'DCN')?.nextAction).toContain('补齐 BRD');
  });
});
