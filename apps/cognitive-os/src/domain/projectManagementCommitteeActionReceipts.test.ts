import { describe, expect, it } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from './projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeFollowThrough } from './projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from './projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

const followThrough = buildProjectManagementCommitteeFollowThrough({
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
});

describe('projectManagementCommitteeActionReceipts', () => {
  it('builds 20 owner receipts with overdue escalation and sanitized evidence', () => {
    const receipts = buildProjectManagementCommitteeActionReceipts({
      followThrough,
      now: '2026-07-03T02:30:00.000Z',
    });

    expect(receipts.summary).toEqual({
      acknowledgedActions: 2,
      atRiskActions: 3,
      escalationActions: 3,
      laneCount: 5,
      pendingActions: 12,
      totalActions: 20,
    });
    expect(receipts.receipts).toHaveLength(20);
    expect(receipts.lanes).toHaveLength(5);
    expect(receipts.receipts.flatMap((receipt) => receipt.evidenceRefs)).not.toContain('secret://jira/token');
    expect(receipts.escalationQueue[0]).toMatchObject({
      label: '高风险项目处理',
      ownerRole: 'PMO',
      receiptStatus: 'escalated',
      requiredIntervention: '升级到项目管理委员会主持人，并同步项目频道风险讨论。',
    });
    expect(receipts.lanes.find((lane) => lane.key === 'execution_resource')).toMatchObject({
      atRiskCount: 2,
      escalationCount: 2,
      label: '执行风险协调',
      pendingCount: 0,
    });
  });

  it('keeps a healthy follow-through receipt set lightweight', () => {
    const healthyFollowThrough = buildProjectManagementCommitteeFollowThrough({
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
    });
    const receipts = buildProjectManagementCommitteeActionReceipts({
      followThrough: healthyFollowThrough,
      now: '2026-07-03T02:30:00.000Z',
    });

    expect(receipts.summary.escalationActions).toBe(0);
    expect(receipts.broadcastReminder.body).toContain('无需升级');
  });
});
