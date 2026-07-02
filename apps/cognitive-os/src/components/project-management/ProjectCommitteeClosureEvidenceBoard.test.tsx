/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectManagementCommitteeActionReceipts } from '../../domain/projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeClosureEvidence } from '../../domain/projectManagementCommitteeClosureEvidence';
import { buildProjectManagementCommitteeEscalationPlan } from '../../domain/projectManagementCommitteeEscalationPlan';
import { buildProjectManagementCommitteeFollowThrough } from '../../domain/projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from '../../domain/projectManagementCommitteeMeeting';
import { buildProjectManagementGovernanceCadence } from '../../domain/projectManagementGovernanceCadence';
import { ProjectCommitteeClosureEvidenceBoard } from './ProjectCommitteeClosureEvidenceBoard';

const escalationPlan = buildProjectManagementCommitteeEscalationPlan({
  actionReceipts: buildProjectManagementCommitteeActionReceipts({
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
  }),
  generatedBy: 'member-pmo',
  now: '2026-07-03T03:00:00.000Z',
});

const closure = buildProjectManagementCommitteeClosureEvidence({
  escalationPlan,
  generatedBy: 'member-pmo',
  now: '2026-07-03T04:00:00.000Z',
});

describe('ProjectCommitteeClosureEvidenceBoard', () => {
  it('renders a compact closure evidence board for the 20 escalation interventions', async () => {
    const user = userEvent.setup();
    const onOpenScenario = vi.fn();

    render(<ProjectCommitteeClosureEvidenceBoard closure={closure} onOpenScenario={onOpenScenario} />);

    const board = screen.getByRole('region', { name: '委员会处置闭环证据' });
    expect(within(board).getByRole('heading', { name: '闭环证据' })).toBeTruthy();
    expect(within(board).getByText('20 项证据')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '证据缺口队列' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '证据分流' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '归档摘要' })).toBeTruthy();
    expect(within(board).getByText('高风险项目处理')).toBeTruthy();
    expect(within(board).getByText('风险处理结论 / Owner 回执截图或链接 / 下一次检查时间')).toBeTruthy();

    await user.click(within(board).getByRole('button', { name: '打开证据：高风险项目处理' }));

    expect(onOpenScenario).toHaveBeenCalledWith('handoff');
  });
});
