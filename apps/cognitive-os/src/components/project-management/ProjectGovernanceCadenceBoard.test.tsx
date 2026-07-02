/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectGovernanceCadenceBoard } from './ProjectGovernanceCadenceBoard';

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
  sourceRefs: ['project-management:overview', 'channel:project-owned-cars'],
});

describe('ProjectGovernanceCadenceBoard', () => {
  it('renders a compact 20-point governance cadence with agenda and grouped actions', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectGovernanceCadenceBoard cadence={cadence} onOpenScenario={onOpenScenario} />);

    const board = screen.getByRole('region', { name: '项目治理节奏中心' });
    expect(within(board).getByRole('heading', { name: '治理节奏中心' })).toBeTruthy();
    expect(within(board).getByText('20 项')).toBeTruthy();
    expect(within(board).getByText('优先处理阻塞项，再确认需人工审批的动作包。')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '会前议程' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('自动化与外接')).toBeTruthy();
    expect(within(board).getAllByRole('article')).toHaveLength(10);

    await user.click(within(board).getByRole('button', { name: '处理治理组：自动化与外接' }));

    expect(onOpenScenario).toHaveBeenCalledWith('handoff');
  });
});
