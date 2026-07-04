import { describe, expect, it } from 'vitest';
import type { ProjectInitiationSnapshot } from './projectChannelGovernance';
import { createDemoProjectPriorityItems } from './projectPriority';
import {
  buildInitiationVersionChain,
  buildProjectInitiationTask,
  createInitiationSnapshotFromPriorityItem,
  createPriorityItemFromInitiationSnapshot,
  formatReviewVoteSummary,
  getInitiationSnapshotReviewStatus,
  getReviewVoteDecision,
  getSnapshotStatusFromReviewStatus,
} from './projectPriorityInitiationReviewModel';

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
});
