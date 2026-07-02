/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementCommitteeFollowThrough } from '../../domain/projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from '../../domain/projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectCommitteeFollowThroughBoard } from './ProjectCommitteeFollowThroughBoard';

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
    sourceRefs: ['project-management:overview'],
  }),
  committeeName: '项目管理委员会',
  facilitatorId: 'member-pmo',
  now: '2026-07-02T12:30:00.000Z',
});

const followThrough = buildProjectManagementCommitteeFollowThrough({
  meeting,
  now: '2026-07-02T13:00:00.000Z',
  publishedBy: 'member-pmo',
});

describe('ProjectCommitteeFollowThroughBoard', () => {
  it('renders a compact follow-through board for the 20 committee actions', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectCommitteeFollowThroughBoard followThrough={followThrough} onOpenScenario={onOpenScenario} />);

    const board = screen.getByRole('region', { name: '委员会会后动作追踪' });
    expect(within(board).getByRole('heading', { name: '会后动作追踪' })).toBeTruthy();
    expect(within(board).getByText('20 项动作')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '会后动作队列' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '按协作场景分流' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '同步草稿' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('项目频道 / 风险讨论')).toBeTruthy();

    await user.click(within(board).getByRole('button', { name: '打开动作：高风险项目处理' }));

    expect(onOpenScenario).toHaveBeenCalledWith('handoff');
  });
});
