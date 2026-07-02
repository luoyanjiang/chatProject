import { describe, expect, it } from 'vitest';
import { buildProjectManagementCommitteeMeeting } from './projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

const cadence = buildProjectManagementGovernanceCadence({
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
});

describe('projectManagementCommitteeMeeting', () => {
  it('turns the governance cadence into a 20-slot committee meeting run', () => {
    const meeting = buildProjectManagementCommitteeMeeting({
      cadence,
      committeeName: '项目管理委员会',
      facilitatorId: 'member-pmo',
      now: '2026-07-02T12:30:00.000Z',
    });

    expect(meeting.summary).toEqual({
      blockedSlots: 6,
      decisionSlots: 18,
      followUpSlots: 7,
      phaseCount: 5,
      readySlots: 2,
      totalMinutes: 110,
      totalSlots: 20,
    });
    expect(meeting.phases).toHaveLength(5);
    expect(meeting.phases.every((phase) => phase.slots.length === 4)).toBe(true);
    expect(meeting.slots.some((slot) => slot.label === '高风险项目处理')).toBe(true);
    expect(meeting.decisionQueue[0]).toMatchObject({
      label: '高风险项目处理',
      requiredOutput: '确认风险处理动作、责任人和截止时间。',
    });
    expect(meeting.minutesDraft.sections[0]).toMatchObject({
      heading: '本次会议焦点',
    });
    expect(meeting.slots.flatMap((slot) => slot.sourceRefs)).not.toContain('secret://jira/token');
  });

  it('keeps a healthy portfolio meeting lightweight', () => {
    const healthyCadence = buildProjectManagementGovernanceCadence({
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
    });
    const meeting = buildProjectManagementCommitteeMeeting({
      cadence: healthyCadence,
      committeeName: '项目管理委员会',
      facilitatorId: 'member-pmo',
      now: '2026-07-02T12:30:00.000Z',
    });

    expect(meeting.summary.blockedSlots).toBe(0);
    expect(meeting.decisionQueue).toHaveLength(1);
    expect(meeting.decisionQueue[0].label).toBe('S级资源保障');
    expect(meeting.minutesDraft.sections.at(-1)?.body).toContain('低频巡检');
  });
});
