import { describe, expect, it } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from './projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeClosureEvidence } from './projectManagementCommitteeClosureEvidence';
import { buildProjectManagementCommitteeEscalationPlan } from './projectManagementCommitteeEscalationPlan';
import { buildProjectManagementCommitteeFollowThrough } from './projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from './projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

const escalationPlan = buildProjectManagementCommitteeEscalationPlan({
  actionReceipts: buildProjectManagementCommitteeActionReceipts({
    followThrough: buildProjectManagementCommitteeFollowThrough({
      meeting: buildProjectManagementCommitteeMeeting({
        cadence: buildProjectManagementGovernanceCadence({
          counts: {
            actionPacketsRequiringApproval: 3,
            automationConfirmations: 2,
            averageRequirementProgress: 42,
            brdGapCount: 6,
            highRiskProjects: 2,
            intakeEvidenceGaps: 1,
            learningArchived: 1,
            mappingMissingFields: 3,
            pendingInitiationReviews: 4,
            priorityCalibrationGaps: 2,
            publishReceiptsAttention: 2,
            readyForPriority: 5,
            resourceConflicts: 2,
            retrospectiveEffectBlocked: 2,
            retrospectiveKnowledgePending: 1,
            retrospectiveReady: 3,
            sGradeProjects: 2,
            trackingMissingOwners: 3,
            trackingMissingPrd: 4,
            trackingNeedsEffect: 2,
            votingPending: 2,
          },
          mappingStatus: 'blocked',
          now: '2026-07-02T12:00:00.000Z',
          sourceRefs: ['project-management:overview', 'secret://jira/token', 'channel:project-owned-cars'],
        }),
        committeeName: '项目管理委员会',
        facilitatorId: 'member-pmo',
        now: '2026-07-02T12:30:00.000Z',
      }),
      now: '2026-07-02T13:00:00.000Z',
      publishedBy: 'member-pmo',
    }),
    now: '2026-07-03T02:30:00.000Z',
  }),
  generatedBy: 'member-pmo',
  now: '2026-07-03T03:00:00.000Z',
});

describe('projectManagementCommitteeClosureEvidence', () => {
  it('turns 20 PMO interventions into closure evidence items with high-risk gaps first', () => {
    const closure = buildProjectManagementCommitteeClosureEvidence({
      escalationPlan,
      generatedBy: 'member-pmo',
      now: '2026-07-03T04:00:00.000Z',
    });

    expect(closure.summary).toEqual({
      archiveReadyItems: 2,
      evidenceRequiredItems: 6,
      laneCount: 5,
      monitorItems: 12,
      totalItems: 20,
      weakEvidenceItems: 6,
    });
    expect(closure.items).toHaveLength(20);
    expect(closure.lanes).toHaveLength(5);
    expect(closure.items.flatMap((item) => item.evidenceRefs)).not.toContain('secret://jira/token');
    expect(closure.evidenceQueue[0]).toMatchObject({
      closureStatus: 'evidence_required',
      evidenceChecklist: ['风险处理结论', 'Owner 回执截图或链接', '下一次检查时间'],
      label: '高风险项目处理',
      scenario: 'handoff',
    });
    expect(closure.lanes.find((lane) => lane.key === 'execution_resource')).toMatchObject({
      evidenceRequiredCount: 4,
      label: '执行风险协调',
    });
    expect(closure.digest.body).toContain('6 项需要补齐闭环证据');
  });

  it('keeps healthy plans ready for archive with minimal noise', () => {
    const healthyPlan = buildProjectManagementCommitteeEscalationPlan({
      actionReceipts: buildProjectManagementCommitteeActionReceipts({
        followThrough: buildProjectManagementCommitteeFollowThrough({
          meeting: buildProjectManagementCommitteeMeeting({
            cadence: buildProjectManagementGovernanceCadence({
              counts: {
                actionPacketsRequiringApproval: 0,
                automationConfirmations: 0,
                averageRequirementProgress: 92,
                brdGapCount: 0,
                highRiskProjects: 0,
                intakeEvidenceGaps: 0,
                learningArchived: 4,
                mappingMissingFields: 0,
                pendingInitiationReviews: 0,
                priorityCalibrationGaps: 0,
                publishReceiptsAttention: 0,
                readyForPriority: 0,
                resourceConflicts: 0,
                retrospectiveEffectBlocked: 0,
                retrospectiveKnowledgePending: 0,
                retrospectiveReady: 0,
                sGradeProjects: 2,
                trackingMissingOwners: 0,
                trackingMissingPrd: 0,
                trackingNeedsEffect: 0,
                votingPending: 0,
              },
              mappingStatus: 'ready',
              now: '2026-07-02T12:00:00.000Z',
              sourceRefs: ['project-management:overview'],
            }),
            committeeName: '项目管理委员会',
            facilitatorId: 'member-pmo',
            now: '2026-07-02T12:30:00.000Z',
          }),
          now: '2026-07-02T13:00:00.000Z',
          publishedBy: 'member-pmo',
        }),
        now: '2026-07-03T02:30:00.000Z',
      }),
      generatedBy: 'member-pmo',
      now: '2026-07-03T03:00:00.000Z',
    });
    const closure = buildProjectManagementCommitteeClosureEvidence({
      escalationPlan: healthyPlan,
      generatedBy: 'member-pmo',
      now: '2026-07-03T04:00:00.000Z',
    });

    expect(closure.summary.evidenceRequiredItems).toBe(0);
    expect(closure.digest.body).toContain('可归档');
  });
});
