import { describe, expect, it } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from './projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeEscalationPlan } from './projectManagementCommitteeEscalationPlan';
import { buildProjectManagementCommitteeFollowThrough } from './projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from './projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

const actionReceipts = buildProjectManagementCommitteeActionReceipts({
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
});

describe('projectManagementCommitteeEscalationPlan', () => {
  it('turns 20 action receipts into a PMO escalation plan with immediate interventions first', () => {
    const plan = buildProjectManagementCommitteeEscalationPlan({
      actionReceipts,
      generatedBy: 'member-pmo',
      now: '2026-07-03T03:00:00.000Z',
    });

    expect(plan.summary).toEqual({
      atRiskInterventions: 3,
      committeeEscalations: 3,
      laneCount: 5,
      resolvedInterventions: 2,
      totalInterventions: 20,
      watchInterventions: 12,
    });
    expect(plan.interventions).toHaveLength(20);
    expect(plan.lanes).toHaveLength(5);
    expect(plan.interventions.flatMap((intervention) => intervention.evidenceRefs)).not.toContain('secret://jira/token');
    expect(plan.immediateQueue[0]).toMatchObject({
      actionMode: 'sync_huddle',
      interventionLevel: 'committee_escalation',
      label: '高风险项目处理',
      nextStep: '15 分钟内拉齐 PMO、Owner 和风险讨论上下文，确认是否调整范围、资源或里程碑。',
      ownerRole: 'PMO',
      scenario: 'handoff',
    });
    expect(plan.lanes.find((lane) => lane.key === 'execution_resource')).toMatchObject({
      immediateCount: 4,
      label: '执行风险协调',
    });
    expect(plan.digest.body).toContain('3 项需要委员会级处置');
  });

  it('keeps a healthy receipt set in low-noise monitoring mode', () => {
    const healthyReceipts = buildProjectManagementCommitteeActionReceipts({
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
    });
    const plan = buildProjectManagementCommitteeEscalationPlan({
      actionReceipts: healthyReceipts,
      generatedBy: 'member-pmo',
      now: '2026-07-03T03:00:00.000Z',
    });

    expect(plan.summary.committeeEscalations).toBe(0);
    expect(plan.digest.body).toContain('保持低频巡检');
  });
});
