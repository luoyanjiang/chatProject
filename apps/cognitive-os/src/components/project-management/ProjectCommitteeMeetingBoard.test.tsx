/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementCommitteeMeeting } from '../../domain/projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectCommitteeMeetingBoard } from './ProjectCommitteeMeetingBoard';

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
  sourceRefs: ['project-management:overview'],
});

const meeting = buildProjectManagementCommitteeMeeting({
  cadence,
  committeeName: '项目管理委员会',
  facilitatorId: 'member-pmo',
  now: '2026-07-02T12:30:00.000Z',
});

describe('ProjectCommitteeMeetingBoard', () => {
  it('renders a 20-slot committee meeting cockpit with decision queue and minutes draft', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectCommitteeMeetingBoard meeting={meeting} onOpenScenario={onOpenScenario} />);

    const board = screen.getByRole('region', { name: '项目委员会会议模式' });
    expect(within(board).getByRole('heading', { name: '委员会会议模式' })).toBeTruthy();
    expect(within(board).getByText('20 项议程')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '会议决策槽' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '会议阶段' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '会议纪要草稿' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('项目管理委员会会议纪要草稿')).toBeTruthy();

    await user.click(within(board).getByRole('button', { name: '处理会议阶段：优先级发布' }));

    expect(onOpenScenario).toHaveBeenCalledWith('priority');
  });
});
