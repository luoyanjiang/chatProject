import { describe, expect, it } from 'vitest';
import {
  calculateProjectPriorityScore,
  createDemoProjectPriorityItems,
  rankProjectPriorityItems,
  reviewProjectInitiationBrief,
} from './projectPriority';
import { deriveProjectTrackingMetrics } from './projectPriorityTrackingModel';
import type { ChannelMessage } from './types';
import {
  buildProjectPriorityAnnouncementDraft,
  buildProjectPriorityReceiptFollowUpDraft,
  buildProjectPrioritySyncReceipts,
  getPrioritySyncReceiptStatus,
} from './projectPrioritySyncModel';

const createSyncMessage = (overrides: Partial<ChannelMessage> = {}): ChannelMessage => ({
  authorId: 'member-pmo',
  authorKind: 'human',
  authorName: 'PMO',
  authorRole: 'PMO',
  channelId: 'channel-project-owned-cars',
  content: '项目优先级接收：自营收车',
  createdAt: '2026-06-28T09:00:00.000Z',
  id: 'message-sync-1',
  kind: 'message',
  poll: {
    id: 'poll-sync-1',
    options: [
      { id: 'option-1', label: '已确认资源', voterIds: ['member-owner'] },
      { id: 'option-2', label: '资源有冲突', voterIds: [] },
    ],
    selectionMode: 'single',
    title: '优先级同步确认',
  },
  ...overrides,
});

describe('projectPrioritySyncModel', () => {
  it('builds the priority announcement draft grouped by grade and review status', () => {
    const items = createDemoProjectPriorityItems('channel-project-management');
    const draft = buildProjectPriorityAnnouncementDraft(rankProjectPriorityItems(items, 'rice'), 'RICE');

    expect(draft.body).toContain('项目优先级发布');
    expect(draft.body).toContain('评估模型：RICE');
    expect(draft.body).toContain('S级项目');
    expect(draft.sourceLabel).toBe('项目优先级排序 · RICE');
    expect(draft.sourceRefs).toContain('project-priority-ranking');
    expect(draft.sourceRefs).toContain(`project:${items[0].id}`);
  });

  it('derives sync receipt status from the latest poll response', () => {
    expect(getPrioritySyncReceiptStatus(undefined)).toMatchObject({
      hasBroadcast: false,
      statusLabel: '待确认',
      tone: 'pending',
    });
    expect(getPrioritySyncReceiptStatus(createSyncMessage())).toMatchObject({
      statusLabel: '已确认资源',
      tone: 'confirmed',
      voteCount: 1,
    });
    expect(
      getPrioritySyncReceiptStatus(
        createSyncMessage({
          poll: {
            id: 'poll-sync-2',
            options: [{ id: 'option-1', label: '需要 PMO 协调', voterIds: ['member-owner', 'member-dev'] }],
            selectionMode: 'single',
            title: '优先级同步确认',
          },
        }),
      ),
    ).toMatchObject({ tone: 'coordination', voteCount: 2 });
  });

  it('collects receipts per tracking project from that project channel only', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const metrics = deriveProjectTrackingMetrics(
      item,
      calculateProjectPriorityScore(item, item.modelId),
      reviewProjectInitiationBrief(item),
    );

    const receipts = buildProjectPrioritySyncReceipts(
      [metrics],
      [
        createSyncMessage({ channelId: metrics.channelId }),
        createSyncMessage({ channelId: 'channel-other', id: 'message-other' }),
      ],
    );

    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      projectChannelId: metrics.channelId,
      projectTitle: metrics.title,
      statusLabel: '已确认资源',
      tone: 'confirmed',
    });

    const followUp = buildProjectPriorityReceiptFollowUpDraft(receipts[0]);
    expect(followUp.body).toContain(`项目优先级回执追问：${metrics.title}`);
    expect(followUp.sourceRefs).toContain(`channel:${metrics.channelId}`);
  });
});
