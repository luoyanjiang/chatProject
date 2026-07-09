import { describe, expect, it } from 'vitest';
import type { ProjectInitiationSnapshot } from './projectChannelGovernance';
import { createDemoProjectPriorityItems } from './projectPriority';
import type { ChannelMessage } from './types';
import {
  buildInitiationVersionChain,
  buildProjectInitiationReviewVoteAuditEvent,
  buildProjectInitiationTask,
  castProjectInitiationReviewVote,
  createInitiationSnapshotFromPriorityItem,
  createPriorityItemFromInitiationSnapshot,
  formatReviewVoteSummary,
  getInitiationSnapshotReviewStatus,
  getReviewVoteDecision,
  getSnapshotStatusFromReviewStatus,
} from './projectPriorityInitiationReviewModel';

const createReviewMessageWithPoll = (
  optionOverrides: Array<{ label: string; voterIds: string[] }> = [
    { label: '通过', voterIds: ['member-pmo'] },
    { label: '有条件通过', voterIds: [] },
    { label: '退回修改', voterIds: [] },
    { label: '不通过', voterIds: [] },
  ],
): ChannelMessage => ({
  authorId: 'member-pmo',
  authorKind: 'human',
  authorName: 'PMO',
  authorRole: 'PMO',
  channelId: 'channel-project-management',
  content: '<p>立项评审：自营收车</p>',
  createdAt: '2026-06-24T10:00:00.000Z',
  id: 'message-review-root',
  kind: 'message',
  poll: {
    id: 'poll-review',
    options: optionOverrides.map((option, index) => ({
      id: `poll-review-option-${index}`,
      label: option.label,
      voterIds: option.voterIds,
    })),
    selectionMode: 'single',
    title: '立项评审投票',
  },
  sourceRefs: ['project-initiation:initiation-owned-cars-v1'],
});

const createSnapshot = (overrides: Partial<ProjectInitiationSnapshot> = {}): ProjectInitiationSnapshot => ({
  auditId: 'audit-initiation-channel-project-owned-cars-1',
  brdDocumentId: 'brd-channel-project-owned-cars',
  brdVersion: 1,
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
  ...overrides,
});

describe('projectPriorityInitiationReviewModel', () => {
  it('derives snapshot review status from snapshot, local overrides and vote signals', () => {
    const snapshot = createSnapshot();

    expect(getInitiationSnapshotReviewStatus(snapshot, {}, {})).toBe('submitted');
    expect(
      getInitiationSnapshotReviewStatus(snapshot, { [snapshot.id]: 'approved' }, {}),
    ).toBe('approved');
    expect(
      getInitiationSnapshotReviewStatus(snapshot, {}, {
        [snapshot.id]: { messageId: 'message-1', totalVotes: 0 },
      }),
    ).toBe('waiting_votes');
    expect(
      getInitiationSnapshotReviewStatus(snapshot, {}, {
        [snapshot.id]: { messageId: 'message-1', totalVotes: 2 },
      }),
    ).toBe('under_review');
  });

  it('maps review status back to snapshot status', () => {
    expect(getSnapshotStatusFromReviewStatus('approved')).toBe('approved_for_priority');
    expect(getSnapshotStatusFromReviewStatus('revision_requested')).toBe('revision_requested');
    expect(getSnapshotStatusFromReviewStatus('waiting_votes')).toBe('submitted');
  });

  it('summarizes review vote decisions including ties', () => {
    expect(
      getReviewVoteDecision({
        leadingVoteOptionLabel: '通过',
        messageId: 'message-1',
        totalVotes: 3,
        voteOptions: [
          { label: '通过', votes: 2 },
          { label: '退回修改', votes: 1 },
        ],
      }),
    ).toEqual({ kind: 'approval', summary: '投票：通过 2 票领先' });
    expect(
      getReviewVoteDecision({
        messageId: 'message-1',
        totalVotes: 2,
        voteOptions: [
          { label: '通过', votes: 1 },
          { label: '不通过', votes: 1 },
        ],
      }).kind,
    ).toBe('tie');
    expect(formatReviewVoteSummary(undefined)).toBe('投票摘要：暂无投票');
  });

  it('builds a version chain only when multiple BRD versions exist', () => {
    const v1 = createSnapshot({ status: 'revision_requested' });
    const v2 = createSnapshot({
      brdVersion: 2,
      id: 'initiation-owned-cars-v2',
      submittedAt: '2026-06-26T09:00:00.000Z',
    });

    expect(buildInitiationVersionChain(v1, [v1], {}, {})).toBeUndefined();

    const chain = buildInitiationVersionChain(v2, [v1, v2], {}, {});
    expect(chain?.entries.map((entry) => entry.label)).toEqual(['v1 退回', 'v2 再审']);
    expect(chain?.summary).toContain('v2 已重新进入评审线程');
  });

  it('converts between initiation snapshots and priority items', () => {
    const snapshot = createSnapshot();
    const item = createPriorityItemFromInitiationSnapshot(snapshot, 'rice');

    expect(item.id).toBe('project-priority-channel-project-owned-cars');
    expect(item.status).toBe('approved');
    expect(item.projectTypes).toEqual(['规模']);
    expect(item.inputs).toMatchObject({ confidence: 0.7, reach: 100 });
    // ⑥ 无损晋升：保留来源立项 id 反向链接 + 原快照证据 + 一条显式 initiation: 溯源引用。
    expect(item.sourceInitiationId).toBe(snapshot.id);
    expect(item.evidenceRefs).toContain(`initiation:${snapshot.id}`);
    for (const evidenceRef of snapshot.evidenceRefs) {
      expect(item.evidenceRefs).toContain(evidenceRef);
    }

    const roundTripped = createInitiationSnapshotFromPriorityItem(item);
    expect(roundTripped.projectChannelId).toBe('channel-project-owned-cars');
    expect(roundTripped.projectType).toBe('scale_growth');
    expect(roundTripped.status).toBe('submitted');
  });

  it('asks for the first missing initiation brief section', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const gapTask = buildProjectInitiationTask({ ...item, marketOpportunity: '太短' });

    expect(gapTask.key).toBe('marketOpportunity');
    expect(gapTask.proposedValue).toContain(item.title);
  });

  it('casts a review vote by adding the voter id to the target poll option', () => {
    const message = createReviewMessageWithPoll();
    const result = castProjectInitiationReviewVote({ message, optionLabel: '通过', voterId: 'member-tech-lead' });

    expect(result?.isCancelled).toBe(false);
    expect(result?.optionId).toBe('poll-review-option-0');
    expect(result?.message.poll?.options.find((option) => option.label === '通过')?.voterIds).toEqual([
      'member-pmo',
      'member-tech-lead',
    ]);
  });

  it('enforces one vote per reviewer by moving the voter id across options', () => {
    const message = createReviewMessageWithPoll([
      { label: '通过', voterIds: ['member-tech-lead'] },
      { label: '有条件通过', voterIds: [] },
      { label: '退回修改', voterIds: [] },
      { label: '不通过', voterIds: [] },
    ]);
    const result = castProjectInitiationReviewVote({ message, optionLabel: '退回修改', voterId: 'member-tech-lead' });

    expect(result?.isCancelled).toBe(false);
    expect(result?.message.poll?.options.find((option) => option.label === '通过')?.voterIds).toEqual([]);
    expect(result?.message.poll?.options.find((option) => option.label === '退回修改')?.voterIds).toEqual([
      'member-tech-lead',
    ]);
  });

  it('cancels the vote when the reviewer re-clicks the option they already voted for', () => {
    const message = createReviewMessageWithPoll([
      { label: '通过', voterIds: ['member-tech-lead'] },
      { label: '有条件通过', voterIds: [] },
      { label: '退回修改', voterIds: [] },
      { label: '不通过', voterIds: [] },
    ]);
    const result = castProjectInitiationReviewVote({ message, optionLabel: '通过', voterId: 'member-tech-lead' });

    expect(result?.isCancelled).toBe(true);
    expect(result?.message.poll?.options.every((option) => !option.voterIds.includes('member-tech-lead'))).toBe(true);
  });

  it('ignores votes when the poll or option is missing or the voter is blank', () => {
    const message = createReviewMessageWithPoll();

    expect(castProjectInitiationReviewVote({ message, optionLabel: '不存在的选项', voterId: 'member-pmo' })).toBeUndefined();
    expect(castProjectInitiationReviewVote({ message, optionLabel: '通过', voterId: '   ' })).toBeUndefined();
    expect(
      castProjectInitiationReviewVote({ message: { ...message, poll: undefined }, optionLabel: '通过', voterId: 'member-pmo' }),
    ).toBeUndefined();
  });

  it('derives the review vote decision from the persistent poll voter ids', () => {
    const message = createReviewMessageWithPoll([
      { label: '通过', voterIds: ['member-pmo', 'member-tech-lead'] },
      { label: '有条件通过', voterIds: [] },
      { label: '退回修改', voterIds: ['member-finance'] },
      { label: '不通过', voterIds: [] },
    ]);
    const voteOptions = message.poll?.options.map((option) => ({ label: option.label, votes: option.voterIds.length }));
    const leadingVoteOptionLabel = [...(voteOptions ?? [])].sort((left, right) => right.votes - left.votes)[0]?.label;

    const decision = getReviewVoteDecision({
      leadingVoteOptionLabel,
      messageId: message.id,
      totalVotes: (voteOptions ?? []).reduce((sum, option) => sum + option.votes, 0),
      voteOptions,
    });

    expect(decision.kind).toBe('approval');
    expect(decision.summary).toBe('投票：通过 2 票领先');
  });

  it('builds a vote_cast audit event carrying snapshot, label, voter and cancel flag', () => {
    const snapshot = createSnapshot();
    const auditEvent = buildProjectInitiationReviewVoteAuditEvent({
      actorName: '技术负责人',
      isCancelled: false,
      now: '2026-06-24T12:00:00.000Z',
      optionLabel: '通过',
      reviewMessageId: 'message-review-root',
      snapshot,
      voterId: 'member-tech-lead',
    });

    expect(auditEvent.action).toBe('initiation_review.vote_cast');
    expect(auditEvent.targetType).toBe('ChannelMessage');
    expect(auditEvent.targetId).toBe('message-review-root');
    expect(auditEvent.metadata).toMatchObject({
      isCancelled: false,
      optionLabel: '通过',
      snapshotId: snapshot.id,
      voterId: 'member-tech-lead',
    });
    expect(auditEvent.summary).toContain('自营收车');
  });
});
