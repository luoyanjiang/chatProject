/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from '../../domain/projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeFollowThrough } from '../../domain/projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from '../../domain/projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectCommitteeActionReceiptBoard } from './ProjectCommitteeActionReceiptBoard';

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
  followThrough,
  now: '2026-07-03T02:30:00.000Z',
});

describe('ProjectCommitteeActionReceiptBoard', () => {
  it('renders a compact owner receipt and escalation board for 20 actions', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectCommitteeActionReceiptBoard receipts={receipts} onOpenScenario={onOpenScenario} />);

    const board = screen.getByRole('region', { name: '委员会动作回执看板' });
    expect(within(board).getByRole('heading', { name: '动作回执 / SLA' })).toBeTruthy();
    expect(within(board).getByText('20 项回执')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '升级队列' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '回执分流' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '提醒草稿' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('升级到项目管理委员会主持人，并同步项目频道风险讨论。')).toBeTruthy();

    await user.click(within(board).getByRole('button', { name: '打开回执：高风险项目处理' }));

    expect(onOpenScenario).toHaveBeenCalledWith('handoff');
  });
});
