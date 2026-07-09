// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import type { ProjectInitiationSnapshot } from './projectChannelGovernance';
import type { ChannelMessage } from './types';
import { createDemoProjectPriorityItems, rankProjectPriorityItems } from './projectPriority';
import { formatEvaluationBreakdown, formatScore, getCommitteeScore } from './projectPriorityCommitteeScoreModel';
import {
  buildProjectPriorityReviewDrawerComments,
  buildProjectPriorityReviewDrawerScoreDetail,
  buildProjectPriorityReviewDrawerVoteSummary,
  initialProjectPriorityReviewDrawerState,
  projectPriorityReviewDrawerVoteOptionLabels,
  reduceProjectPriorityReviewDrawer,
  shouldCloseProjectPriorityReviewDrawerOnEscape,
} from './projectPriorityReviewDrawerModel';

const createSnapshot = (overrides: Partial<ProjectInitiationSnapshot> = {}): ProjectInitiationSnapshot => ({
  auditId: 'audit-initiation-channel-project-owned-cars-1',
  brdDocumentId: 'brd-channel-project-owned-cars',
  brdVersion: 1,
  committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-product'],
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
  ...overrides,
});

const createChannelMessage = (overrides: Partial<ChannelMessage> = {}): ChannelMessage => ({
  authorId: 'member-pmo',
  authorKind: 'human',
  authorName: 'PMO',
  authorRole: 'PMO',
  channelId: 'channel-project-management',
  content: '立项评审：自营收车',
  createdAt: '2026-06-24T10:00:00.000Z',
  id: 'message-review-root',
  kind: 'message',
  ...overrides,
});

describe('projectPriorityReviewDrawerModel', () => {
  it('opens, switches and closes the drawer with an idempotent reducer', () => {
    expect(initialProjectPriorityReviewDrawerState.openProjectId).toBeNull();

    const openedState = reduceProjectPriorityReviewDrawer(initialProjectPriorityReviewDrawerState, {
      projectId: 'project-a',
      type: 'open',
    });
    expect(openedState.openProjectId).toBe('project-a');
    expect(reduceProjectPriorityReviewDrawer(openedState, { projectId: 'project-a', type: 'open' })).toBe(openedState);

    const switchedState = reduceProjectPriorityReviewDrawer(openedState, { projectId: 'project-b', type: 'open' });
    expect(switchedState.openProjectId).toBe('project-b');

    const closedState = reduceProjectPriorityReviewDrawer(switchedState, { type: 'close' });
    expect(closedState.openProjectId).toBeNull();
    expect(reduceProjectPriorityReviewDrawer(closedState, { type: 'close' })).toBe(closedState);
  });

  it('keeps the four single-choice vote options in review order', () => {
    expect(projectPriorityReviewDrawerVoteOptionLabels).toEqual(['通过', '有条件通过', '退回修改', '不通过']);
  });

  it('guards Escape closing while focus is inside editable controls', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.append(input, textarea, editable);
    const nestedSpan = document.createElement('span');
    editable.append(nestedSpan);

    expect(shouldCloseProjectPriorityReviewDrawerOnEscape(input)).toBe(false);
    expect(shouldCloseProjectPriorityReviewDrawerOnEscape(textarea)).toBe(false);
    expect(shouldCloseProjectPriorityReviewDrawerOnEscape(nestedSpan)).toBe(false);
    expect(shouldCloseProjectPriorityReviewDrawerOnEscape(document.createElement('button'))).toBe(true);
    expect(shouldCloseProjectPriorityReviewDrawerOnEscape(null)).toBe(true);

    input.remove();
    textarea.remove();
    editable.remove();
  });

  it('builds the score detail from the ranked entry and committee score model', () => {
    const entry = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-project-management'), 'rice')[0];
    const scoreDetail = buildProjectPriorityReviewDrawerScoreDetail(entry, 'rice');
    const committeeScore = getCommitteeScore(entry);

    expect(scoreDetail.evaluationBreakdown).toBe(formatEvaluationBreakdown(entry.item, 'rice'));
    expect(scoreDetail.aiScoreLabel).toBe(formatScore(entry.score.score));
    expect(scoreDetail.committeeScoreLabel).toBe(formatScore(committeeScore));
    expect(scoreDetail.differenceLabel).toBe(formatScore(Math.abs(committeeScore - entry.score.score)));
    expect(scoreDetail.aiExplanation).toContain('Reach x Impact x Confidence / Effort');
    expect(scoreDetail.aiExplanation).toContain(scoreDetail.evaluationBreakdown);
    expect(scoreDetail.aiExplanation).toContain(entry.review.nextAction);
  });

  it('appends the decision packet reviewer question to the AI explanation when available', () => {
    const entry = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-project-management'), 'rice')[0];
    const scoreDetail = buildProjectPriorityReviewDrawerScoreDetail(entry, 'rice', {
      decisionBrief: `${entry.item.title} 当前排名 #1，目标是提升响应`,
      id: entry.item.id,
      rank: 1,
      reviewerQuestion: '是否认可当前证据足以进入批准或暂缓决策？',
      score: entry.score.score,
      title: entry.item.title,
    });

    expect(scoreDetail.aiExplanation).toContain('是否认可当前证据足以进入批准或暂缓决策？');
  });

  it('summarizes vote progress and verdict preview against the committee size', () => {
    const snapshot = createSnapshot();

    expect(buildProjectPriorityReviewDrawerVoteSummary(snapshot, undefined)).toEqual({
      progressLabel: '0/3 票',
      verdictPreviewLabel: '裁决预览：暂无投票',
    });

    expect(
      buildProjectPriorityReviewDrawerVoteSummary(snapshot, {
        leadingVoteOptionLabel: '通过',
        messageId: 'message-review-root',
        totalVotes: 2,
        voteOptions: [
          { label: '通过', votes: 2 },
          { label: '退回修改', votes: 0 },
        ],
      }),
    ).toEqual({
      progressLabel: '2/3 票',
      verdictPreviewLabel: '裁决预览：通过 2 票领先',
    });
  });

  it('collects the review thread as read-only drawer comments in chronological order', () => {
    const snapshot = createSnapshot();
    const rootMessage = createChannelMessage({
      content: '<p>立项评审：自营收车</p><p>评委请在本线程回复意见。</p>',
      sourceRefs: [`project-initiation:${snapshot.id}`],
    });
    const laterReply = createChannelMessage({
      authorName: '技术负责人',
      content: '数据基线需要补充门店维度。',
      createdAt: '2026-06-24T11:30:00.000Z',
      id: 'message-review-reply-2',
      replyToMessageId: rootMessage.id,
    });
    const earlierReply = createChannelMessage({
      authorName: '产品负责人',
      content: '<p>范围建议先聚焦高价值车源。</p>',
      createdAt: '2026-06-24T10:30:00.000Z',
      id: 'message-review-reply-1',
      replyToMessageId: rootMessage.id,
    });
    const unrelatedMessage = createChannelMessage({
      content: '其他频道公告',
      id: 'message-unrelated',
    });

    const comments = buildProjectPriorityReviewDrawerComments(snapshot, [
      laterReply,
      unrelatedMessage,
      rootMessage,
      earlierReply,
    ]);

    expect(comments.map((comment) => comment.id)).toEqual([
      'message-review-root',
      'message-review-reply-1',
      'message-review-reply-2',
    ]);
    expect(comments[0].content).toContain('立项评审：自营收车');
    expect(comments[0].content).not.toContain('<p>');
    expect(comments[1].authorName).toBe('产品负责人');
    expect(comments[1].timestampLabel).toBe('2026-06-24 10:30');
  });

  it('returns no comments before the review discussion thread exists', () => {
    expect(buildProjectPriorityReviewDrawerComments(createSnapshot(), [createChannelMessage({ id: 'message-x' })])).toEqual([]);
  });
});
