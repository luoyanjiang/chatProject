import { describe, expect, it } from 'vitest';
import { buildProjectManagementCommitteeFollowThrough } from './projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from './projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

const meeting = buildProjectManagementCommitteeMeeting({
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
});

describe('projectManagementCommitteeFollowThrough', () => {
  it('turns every committee meeting slot into a sanitized follow-through action', () => {
    const followThrough = buildProjectManagementCommitteeFollowThrough({
      meeting,
      now: '2026-07-02T13:00:00.000Z',
      publishedBy: 'member-pmo',
    });

    expect(followThrough.summary).toEqual({
      blockedActions: 6,
      dueSoonActions: 18,
      laneCount: 5,
      minutesRef: meeting.minutesDraft.id,
      publishableActions: 2,
      totalActions: 20,
    });
    expect(followThrough.lanes).toHaveLength(5);
    expect(followThrough.actions).toHaveLength(20);
    expect(followThrough.actions.flatMap((action) => action.evidenceRefs)).not.toContain('secret://jira/token');
    expect(followThrough.actions[0]).toMatchObject({
      channelTarget: '项目频道 / 风险讨论',
      dueAt: '2026-07-03T01:00:00.000Z',
      label: '高风险项目处理',
      status: 'blocked',
    });
    expect(followThrough.actions[0].prompt).toContain('确认风险处理动作');
  });

  it('keeps healthy ready items publishable without creating urgent noise', () => {
    const healthyMeeting = buildProjectManagementCommitteeMeeting({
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
    });
    const followThrough = buildProjectManagementCommitteeFollowThrough({
      meeting: healthyMeeting,
      now: '2026-07-02T13:00:00.000Z',
      publishedBy: 'member-pmo',
    });

    expect(followThrough.summary.blockedActions).toBe(0);
    expect(followThrough.summary.publishableActions).toBeGreaterThan(0);
    expect(followThrough.broadcastDraft.body).toContain('低频同步');
  });
});
