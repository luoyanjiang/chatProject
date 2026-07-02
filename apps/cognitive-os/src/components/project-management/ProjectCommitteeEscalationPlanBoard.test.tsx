/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from '../../domain/projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeEscalationPlan } from '../../domain/projectManagementCommitteeEscalationPlan';
import { buildProjectManagementCommitteeFollowThrough } from '../../domain/projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from '../../domain/projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectCommitteeEscalationPlanBoard } from './ProjectCommitteeEscalationPlanBoard';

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
  actionReceipts,
  generatedBy: 'member-pmo',
  now: '2026-07-03T03:00:00.000Z',
});

describe('ProjectCommitteeEscalationPlanBoard', () => {
  it('renders a compact escalation intervention board for the 20 receipt items', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectCommitteeEscalationPlanBoard onOpenScenario={onOpenScenario} plan={plan} />);

    const board = screen.getByRole('region', { name: '委员会升级处置计划' });
    expect(within(board).getByRole('heading', { name: '升级处置计划' })).toBeTruthy();
    expect(within(board).getByText('20 项处置')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '立即处置' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '处置分流' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '处置摘要' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('15 分钟内拉齐 PMO、Owner 和风险讨论上下文，确认是否调整范围、资源或里程碑。')).toBeTruthy();

    await user.click(within(board).getByRole('button', { name: '打开处置：高风险项目处理' }));

    expect(onOpenScenario).toHaveBeenCalledWith('handoff');
  });
});
