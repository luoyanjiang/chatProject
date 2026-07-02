import { describe, expect, it } from 'vitest';
import { buildProjectManagementGovernanceCadence } from './projectManagementGovernanceCadence';

describe('projectManagementGovernanceCadence', () => {
  it('builds a fixed 20-point governance cadence with grouped agenda and redacted sources', () => {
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
      sourceRefs: ['project-management:overview', 'secret://jira/api-token', 'channel:project-owned-cars'],
    });

    expect(cadence.summary.total).toBe(20);
    expect(cadence.groups).toHaveLength(5);
    expect(cadence.groups.every((group) => group.items.length === 4)).toBe(true);
    expect(cadence.summary.blocked).toBeGreaterThan(0);
    expect(cadence.summary.nextMeetingFocus).toBe('优先处理阻塞项，再确认需人工审批的动作包。');
    expect(cadence.agenda[0]).toMatchObject({
      label: '高风险项目处理',
      ownerRole: 'PMO',
      status: 'blocked',
    });
    expect(cadence.items.find((item) => item.id === 'external-mapping')?.nextAction).toBe(
      '在设置中补齐字段映射，完成试运行后再允许外部写入。',
    );
    expect(cadence.items.flatMap((item) => item.sourceRefs)).not.toContain('secret://jira/api-token');
  });

  it('keeps the cadence readable when the portfolio is healthy', () => {
    const cadence = buildProjectManagementGovernanceCadence({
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

    expect(cadence.summary).toMatchObject({
      attention: 0,
      blocked: 0,
      ready: 20,
      readinessScore: 100,
      total: 20,
    });
    expect(cadence.summary.nextMeetingFocus).toBe('本轮可进入发布、归档或低频巡检。');
    expect(cadence.agenda[0].status).toBe('ready');
  });
});
