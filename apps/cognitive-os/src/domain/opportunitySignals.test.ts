import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildSignalsFromChannelMessages,
  buildSignalsFromExternalScanRuns,
  mergeSignalsIntoOpportunity,
  promoteSignalsToOpportunity,
  summarizeSignalForChannel,
} from './opportunitySignals';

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
