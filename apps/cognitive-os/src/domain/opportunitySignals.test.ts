import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildSignalsFromChannelMessages,
  buildSignalsFromExternalScanRuns,
  createManualSignalFromChannelMessage,
  mergeSignalsIntoOpportunity,
  promoteSignalsToOpportunity,
  summarizeSignalForChannel,
} from './opportunitySignals';
import type { ChannelMessage, ChannelThread, Signal } from './types';

describe('opportunity signal spine', () => {
  it('turns opportunity-bearing channel messages into permission-scoped signals', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');

    const signals = buildSignalsFromChannelMessages({
      channels: snapshot.channels,
      messages: snapshot.channelMessages,
      topics: snapshot.topics,
      now: '2026-05-23T08:00:00.000Z',
    });

    expect(signals.map((signal) => signal.sourceRef.id)).toContain('message-sales-1');
    expect(signals.map((signal) => signal.sourceRef.id)).not.toContain('message-review-1');
    expect(signals[0]).toMatchObject({
      channelIds: ['channel-sales'],
      evidenceRefs: ['message:message-sales-1'],
      ontologyRefs: expect.arrayContaining(['topic-budget-approval']),
      permission: {
        visibility: 'channel_members',
      },
      recommendedAction: 'promote_opportunity',
      sensitivity: 'internal',
      sourceRef: {
        id: 'message-sales-1',
        type: 'channel_message',
      },
      status: 'new',
    });
  });

  it('turns shared post metadata into opportunity signal evidence', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const signals = buildSignalsFromChannelMessages({
      channels: snapshot.channels,
      messages: [
        {
          id: 'message-shared-post-1',
          authorId: 'member-sales-owner',
          authorKind: 'human',
          authorName: '销售负责人',
          authorRole: '频道创建者',
          channelId: 'channel-sales',
          content: '这篇外部文章值得进入今日判断。',
          createdAt: '2026-05-23T07:50:00.000Z',
          kind: 'shared_post',
          sharedPost: {
            title: '预算审批 ROI 证明案例',
            url: 'https://example.com/budget-roi-case',
          },
        },
      ],
      topics: snapshot.topics,
      now: '2026-05-23T08:00:00.000Z',
    });

    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      evidenceRefs: ['message:message-shared-post-1', 'shared-post:https://example.com/budget-roi-case'],
      ontologyRefs: expect.arrayContaining(['topic-budget-approval']),
      summary: expect.stringContaining('预算审批 ROI 证明案例'),
      tags: expect.arrayContaining(['shared_post']),
    });
  });

  it('turns manually marked channel messages into signal records even without keywords', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const message = {
      id: 'message-manual-quiet-note',
      authorId: 'member-product',
      authorKind: 'human' as const,
      authorName: '产品负责人',
      authorRole: '频道管理员',
      channelId: 'channel-product',
      content: '这个帖子先留意，和下个月自营履约流程调整有关。',
      createdAt: '2026-05-23T07:45:00.000Z',
      kind: 'shared_post' as const,
      sharedPost: {
        title: '自营履约体验观察',
        url: 'https://example.com/fulfillment-observation',
        sourceLabel: '外部帖子',
      },
    };

    const signal = createManualSignalFromChannelMessage({
      actor: '频道管理员',
      channels: snapshot.channels,
      message,
      now: '2026-05-23T08:10:00.000Z',
      topics: snapshot.topics,
    });

    expect(signal).toMatchObject({
      id: 'signal-manual-channel-message-message-manual-quiet-note',
      channelIds: ['channel-product'],
      evidenceRefs: [
        'message:message-manual-quiet-note',
        'shared-post:https://example.com/fulfillment-observation',
      ],
      sourceRef: {
        id: 'message-manual-quiet-note',
        label: '频道管理员',
        type: 'channel_message',
      },
      status: 'new',
      summary: expect.stringContaining('自营履约体验观察'),
      tags: expect.arrayContaining(['manual', 'shared_post']),
    });
    expect(signal.confidence).toBeGreaterThanOrEqual(0.78);
    expect(signal.recommendedAction).toBe('promote_opportunity');
  });

  it('turns manually marked channel threads into signal records with thread evidence', async () => {
    const signalModule = await import('./opportunitySignals') as typeof import('./opportunitySignals') & {
      createManualSignalFromChannelThread?: (input: {
        actor?: string;
        channels: ReturnType<typeof createInitialCognitiveOsSnapshot>['channels'];
        replies: ChannelMessage[];
        rootMessage: ChannelMessage;
        thread: ChannelThread;
        topics: ReturnType<typeof createInitialCognitiveOsSnapshot>['topics'];
        now?: string;
      }) => Signal;
    };
    expect(signalModule.createManualSignalFromChannelThread).toBeTypeOf('function');

    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const rootMessage: ChannelMessage = {
      id: 'message-thread-root',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '预算委员会需要一页可转述 ROI 材料。',
      createdAt: '2026-05-23T07:45:00.000Z',
      kind: 'message',
    };
    const reply: ChannelMessage = {
      id: 'message-thread-reply',
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '制造业客户也出现过这个模式，champion 很难推动预算会。',
      createdAt: '2026-05-23T07:48:00.000Z',
      kind: 'message',
      replyToMessageId: rootMessage.id,
    };
    const thread: ChannelThread = {
      id: 'thread-message-thread-root',
      channelId: 'channel-sales',
      rootMessageId: rootMessage.id,
      title: rootMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-23T07:45:00.000Z',
      updatedAt: '2026-05-23T07:48:00.000Z',
    };

    const signal = signalModule.createManualSignalFromChannelThread?.({
      actor: '频道管理员',
      channels: snapshot.channels,
      replies: [reply],
      rootMessage,
      thread,
      topics: snapshot.topics,
      now: '2026-05-23T08:10:00.000Z',
    });

    expect(signal).toMatchObject({
      id: 'signal-manual-channel-thread-thread-message-thread-root',
      channelIds: ['channel-sales'],
      evidenceRefs: ['thread:thread-message-thread-root', 'message:message-thread-root', 'message:message-thread-reply'],
      sourceRef: {
        id: 'thread-message-thread-root',
        parentId: 'message-thread-root',
        type: 'channel_thread',
      },
      status: 'new',
      tags: expect.arrayContaining(['manual', 'thread']),
    });
    expect(signal?.summary).toContain(reply.content);
    expect(signal?.recommendedAction).toBe('promote_opportunity');
  });

  it('turns successful external scan run signals into deduplicated signal records', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const duplicateRun = {
      ...snapshot.externalInformationScanRuns[0],
      id: 'scan-duplicate',
    };

    const signals = buildSignalsFromExternalScanRuns({
      scanRuns: [snapshot.externalInformationScanRuns[0], duplicateRun, snapshot.externalInformationScanRuns[1]],
      sources: snapshot.externalInformationSources,
      now: '2026-05-23T08:00:00.000Z',
    });

    expect(signals).toHaveLength(snapshot.externalInformationScanRuns[0].signals.length + snapshot.externalInformationScanRuns[1].signals.length);
    expect(new Set(signals.map((signal) => signal.id)).size).toBe(signals.length);
    expect(signals[0]).toMatchObject({
      channelIds: ['channel-sales'],
      evidenceRefs: [expect.stringMatching(/^external-scan:/)],
      recommendedAction: 'promote_opportunity',
      sourceRef: {
        type: 'external_scan',
      },
      signalType: 'idea_seed',
      status: 'new',
    });
  });

  it('promotes related signals into one opportunity with source and ontology traceability', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const messageSignals = buildSignalsFromChannelMessages({
      channels: snapshot.channels,
      messages: snapshot.channelMessages,
      topics: snapshot.topics,
      now: '2026-05-23T08:00:00.000Z',
    }).slice(0, 2);
    const externalSignal = buildSignalsFromExternalScanRuns({
      scanRuns: snapshot.externalInformationScanRuns,
      sources: snapshot.externalInformationSources,
      now: '2026-05-23T08:00:00.000Z',
    }).find((signal) => signal.channelIds.includes('channel-sales'));

    const opportunity = promoteSignalsToOpportunity({
      id: 'opp-budget-roi',
      title: '中型客户预算审批 ROI 证明机会',
      signals: [...messageSignals, externalSignal].filter((signal) => !!signal),
      now: '2026-05-23T08:05:00.000Z',
      ownerRole: '频道管理员',
      relatedIdeaIds: ['idea-roi'],
      knowledgeInteractionIds: ['knowledge-sync-roi'],
    });

    expect(opportunity).toMatchObject({
      id: 'opp-budget-roi',
      status: 'emerging',
      channelIds: ['channel-sales'],
      relatedIdeaIds: ['idea-roi'],
      knowledgeInteractionIds: ['knowledge-sync-roi'],
      sourceRefs: expect.arrayContaining([
        expect.objectContaining({ type: 'channel_message', id: 'message-sales-1' }),
        expect.objectContaining({ type: 'external_scan' }),
      ]),
      signalIds: expect.arrayContaining(messageSignals.map((signal) => signal.id)),
      ontologyRefs: expect.arrayContaining(['topic-budget-approval']),
    });
    expect(opportunity.evidenceRefs.length).toBeGreaterThan(1);
    expect(opportunity.heatScore).toBeGreaterThan(0.7);
  });

  it('merges additional signals into an existing opportunity without duplicating refs', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const signals = buildSignalsFromChannelMessages({
      channels: snapshot.channels,
      messages: snapshot.channelMessages,
      topics: snapshot.topics,
      now: '2026-05-23T08:00:00.000Z',
    }).slice(0, 2);
    const opportunity = promoteSignalsToOpportunity({
      id: 'opp-budget-roi',
      title: '中型客户预算审批 ROI 证明机会',
      signals,
      now: '2026-05-23T08:05:00.000Z',
    });

    const merged = mergeSignalsIntoOpportunity(opportunity, [signals[0], signals[1]], '2026-05-23T08:10:00.000Z');

    expect(merged.signalIds).toEqual(opportunity.signalIds);
    expect(merged.evidenceRefs).toEqual(opportunity.evidenceRefs);
    expect(merged.updatedAt).toBe('2026-05-23T08:10:00.000Z');
  });

  it('returns permission-safe signal summaries across channel boundaries', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T08:00:00.000Z');
    const [signal] = buildSignalsFromChannelMessages({
      channels: snapshot.channels,
      messages: snapshot.channelMessages,
      topics: snapshot.topics,
      now: '2026-05-23T08:00:00.000Z',
    });

    const sameChannel = summarizeSignalForChannel(signal, 'channel-sales');
    const crossChannel = summarizeSignalForChannel(signal, 'channel-customer-insight');

    expect(sameChannel.summary).toContain('champion');
    expect(sameChannel.sourceVisible).toBe(true);
    expect(crossChannel.summary).not.toContain('champion');
    expect(crossChannel.sourceVisible).toBe(false);
    expect(crossChannel.hiddenReason).toBe('requires_source_channel_admin_confirmation');
  });
});
