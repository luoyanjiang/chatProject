/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectInitiationSnapshot } from '../../domain/projectChannelGovernance';
import type {
  ProjectPriorityReviewDrawerComment,
  ProjectPriorityReviewDrawerScoreDetail,
  ProjectPriorityReviewDrawerVoteSummary,
} from '../../domain/projectPriorityReviewDrawerModel';
import { ProjectReviewVoteDrawer } from './ProjectReviewVoteDrawer';

afterEach(() => {
  cleanup();
});

const snapshot: ProjectInitiationSnapshot = {
  auditId: 'audit-initiation-channel-project-owned-cars-1',
  brdDocumentId: 'brd-channel-project-owned-cars',
  brdVersion: 2,
  committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
  evidenceRefs: ['canvas:project-brd-channel-project-owned-cars'],
  id: 'initiation-owned-cars-v1',
  involvedDomainIds: ['channel-owned'],
  milestones: ['M1 方案评审'],
  ownerId: 'member-owner',
  partnerIds: ['member-product'],
  projectChannelId: 'channel-project-owned-cars',
  projectTitle: '自营收车',
  projectType: 'scale_growth',
  resourceEstimate: '产品 1、研发 3',
  status: 'submitted',
  submittedAt: '2026-06-24T09:00:00.000Z',
  submittedBy: 'member-owner',
};

const scoreDetail: ProjectPriorityReviewDrawerScoreDetail = {
  aiExplanation: 'AI 建议分 452 来自 Reach x Impact x Confidence / Effort：Reach 920 · Impact 3 · Confidence 0.82 · Effort 3。',
  aiScoreLabel: '452',
  committeeScoreLabel: '461',
  differenceLabel: '9',
  evaluationBreakdown: 'Reach 920 · Impact 3 · Confidence 0.82 · Effort 3',
};

const voteSummary: ProjectPriorityReviewDrawerVoteSummary = {
  progressLabel: '1/2 票',
  verdictPreviewLabel: '裁决预览：通过 1 票领先',
};

const comments: ProjectPriorityReviewDrawerComment[] = [
  {
    authorName: 'PMO',
    content: '立项评审：自营收车\n评委请在本线程回复意见。',
    id: 'message-review-root',
    timestampLabel: '2026-06-24 10:00',
  },
  {
    authorName: '技术负责人',
    content: '数据基线需要补充门店维度。',
    id: 'message-review-reply-1',
    timestampLabel: '2026-06-24 11:30',
  },
];

const renderDrawer = (overrides: Partial<Parameters<typeof ProjectReviewVoteDrawer>[0]> = {}) => {
  const handlers = {
    onCastVote: vi.fn(),
    onClose: vi.fn(),
    onOpenBrd: vi.fn(),
    onOpenFullReviewDiscussion: vi.fn(),
    onOpenProjectChannel: vi.fn(),
  };

  render(
    <ProjectReviewVoteDrawer
      comments={comments}
      followUpDraft="待追问：请评委先在讨论区完成单选投票，并补充关键意见。"
      scoreDetail={scoreDetail}
      snapshot={snapshot}
      voteSummary={voteSummary}
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
};

describe('ProjectReviewVoteDrawer', () => {
  it('renders header, score detail, vote options, comments and direct links', () => {
    renderDrawer();

    const drawer = screen.getByRole('complementary', { name: '评审投票抽屉：自营收车' });
    expect(within(drawer).getByText('自营收车')).toBeTruthy();
    expect(within(drawer).getByText('评审')).toBeTruthy();
    expect(within(drawer).getByRole('button', { name: '关闭评审抽屉' })).toBeTruthy();

    const scoreSection = within(drawer).getByRole('region', { name: '模型得分明细：自营收车' });
    expect(within(scoreSection).getByText('综合评估值')).toBeTruthy();
    expect(within(scoreSection).getByText('Reach 920 · Impact 3 · Confidence 0.82 · Effort 3')).toBeTruthy();
    expect(within(scoreSection).getByText('AI 建议分')).toBeTruthy();
    expect(within(scoreSection).getByText('委员会分')).toBeTruthy();
    expect(within(scoreSection).getByText('分差')).toBeTruthy();
    expect(within(scoreSection).getByText(/AI 建议分 452 来自 Reach x Impact x Confidence \/ Effort/)).toBeTruthy();

    const voteSection = within(drawer).getByRole('region', { name: '我的投票：自营收车' });
    for (const optionLabel of ['通过', '有条件通过', '退回修改', '不通过']) {
      expect(within(voteSection).getByRole('button', { name: `抽屉投票：${optionLabel}` })).toBeTruthy();
    }
    const summaryStatus = within(voteSection).getByRole('status');
    expect(summaryStatus.textContent).toContain('1/2 票');
    expect(summaryStatus.textContent).toContain('裁决预览：通过 1 票领先');

    const commentsSection = within(drawer).getByRole('region', { name: '评审评论：自营收车' });
    expect(within(commentsSection).getByText('PMO')).toBeTruthy();
    expect(within(commentsSection).getByText('数据基线需要补充门店维度。')).toBeTruthy();
    expect(within(commentsSection).getByText('待追问：请评委先在讨论区完成单选投票，并补充关键意见。')).toBeTruthy();

    expect(within(drawer).getByRole('button', { name: '从评审抽屉打开 BRD：自营收车' })).toBeTruthy();
    expect(within(drawer).getByRole('button', { name: '从评审抽屉打开项目频道：自营收车' })).toBeTruthy();
    expect(within(drawer).getByRole('button', { name: '进入完整评审讨论：自营收车' })).toBeTruthy();
  });

  it('casts a single-choice vote and highlights my current vote', async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer({ myVoteLabel: '有条件通过' });

    const voteSection = screen.getByRole('region', { name: '我的投票：自营收车' });
    expect(
      within(voteSection).getByRole('button', { name: '抽屉投票：有条件通过' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(voteSection).getByText('我的投票：有条件通过')).toBeTruthy();

    await user.click(within(voteSection).getByRole('button', { name: '抽屉投票：通过' }));
    expect(handlers.onCastVote).toHaveBeenCalledWith('通过');
  });

  it('shows an empty-comment hint plus the follow-up entry before the thread exists', async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer({ comments: [] });

    const commentsSection = screen.getByRole('region', { name: '评审评论：自营收车' });
    expect(within(commentsSection).getByText(/评审讨论尚未发起/)).toBeTruthy();

    await user.click(within(commentsSection).getByRole('button', { name: '去讨论区追问：自营收车' }));
    expect(handlers.onOpenFullReviewDiscussion).toHaveBeenCalledTimes(1);
  });

  it('wires direct links and the full review discussion entry', async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer();

    await user.click(screen.getByRole('button', { name: '从评审抽屉打开 BRD：自营收车' }));
    expect(handlers.onOpenBrd).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '从评审抽屉打开项目频道：自营收车' }));
    expect(handlers.onOpenProjectChannel).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '进入完整评审讨论：自营收车' }));
    expect(handlers.onOpenFullReviewDiscussion).toHaveBeenCalledTimes(1);
  });

  it('closes on the close button and on Escape unless typing in an editable control', async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer();

    render(<input aria-label="页面输入" />);
    screen.getByRole('textbox', { name: '页面输入' }).focus();
    await user.keyboard('{Escape}');
    expect(handlers.onClose).not.toHaveBeenCalled();

    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard('{Escape}');
    expect(handlers.onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '关闭评审抽屉' }));
    expect(handlers.onClose).toHaveBeenCalledTimes(2);
  });
});
