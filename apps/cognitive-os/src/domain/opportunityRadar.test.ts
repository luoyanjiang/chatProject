import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { createFollowedOrganizationScope, createJoinedOrganizationScope } from './workspaceNavigation';
import {
  buildOpportunityRadarRows,
  buildOpportunitySignalInboxRows,
  createIdeaFromOpportunity,
  transitionOpportunityForRadar,
} from './opportunityRadar';
import { createManualSignalFromChannelMessage } from './opportunitySignals';
import type { Opportunity } from './types';

describe('opportunity radar view model', () => {
  it('builds scoped opportunity rows with heat, evidence and channel context', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');

    const rows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    expect(rows.map((row) => row.id)).toContain('opp-budget-roi');
    expect(rows[0]).toMatchObject({
      channelNames: ['B2C'],
      evidenceCount: expect.any(Number),
      heatScore: expect.any(Number),
      primaryChannelId: 'channel-sales',
      signalCount: expect.any(Number),
      signalSummaries: expect.arrayContaining([
        expect.objectContaining({
          id: 'signal-channel-message-message-sales-1',
          sourceLabel: '销售负责人',
        }),
      ]),
      status: 'emerging',
    });
    expect(rows[0].signalCount).toBeGreaterThan(1);
    expect(rows[0].evidenceCount).toBeGreaterThan(1);
  });

  it('filters opportunities by joined and followed channel scopes', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const rowsForJoined = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      organizationScope: createJoinedOrganizationScope(),
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });
    const rowsForFollowed = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      organizationScope: createFollowedOrganizationScope(),
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    expect(rowsForJoined.map((row) => row.id)).toContain('opp-budget-roi');
    expect(rowsForFollowed.map((row) => row.id)).not.toContain('opp-budget-roi');
  });

  it('lists new signals that are not already grouped into opportunities', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const message = {
      id: 'message-signal-inbox',
      authorId: 'member-sales-owner',
      authorKind: 'human' as const,
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '这条先记录，后面可能和新定价说明有关。',
      createdAt: '2026-05-23T08:55:00.000Z',
      kind: 'message' as const,
    };
    const manualSignal = createManualSignalFromChannelMessage({
      channels: snapshot.channels,
      message,
      now: '2026-05-23T09:00:00.000Z',
      topics: snapshot.topics,
    });

    const rows = buildOpportunitySignalInboxRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      signals: [manualSignal, ...snapshot.signals],
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    expect(rows.map((row) => row.id)).toContain(manualSignal.id);
    expect(rows.map((row) => row.id)).not.toContain('signal-channel-message-message-sales-1');
    expect(rows.find((row) => row.id === manualSignal.id)).toMatchObject({
      channelNames: ['B2C'],
      evidenceCount: 1,
      recommendedAction: 'promote_opportunity',
      sourceLabel: '销售负责人',
      status: 'new',
    });
  });

  it('creates an Idea draft from an Opportunity without losing traceability', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];
    const idea = createIdeaFromOpportunity(opportunity, {
      existingIdeas: snapshot.ideas,
      now: '2026-05-23T09:05:00.000Z',
    });

    expect(idea).toMatchObject({
      id: 'idea-from-opp-budget-roi',
      sourceChannelId: 'channel-sales',
      status: 'Enriched Idea',
      title: opportunity.title,
    });
    expect(idea.evidence.map((item) => item.id)).toEqual(opportunity.evidenceRefs);
    expect(idea.knowledgeLinks).toEqual(opportunity.ontologyRefs);
  });

  it('refines message-like Opportunity titles into decision-ready Idea drafts', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const opportunity: Opportunity = {
      id: 'opp-from-manual-channel-message-message-channel-project-10-4',
      title:
        '预算委员会 ROI 专项穿透测试：我提议做「预算委员会 ROI 证明包」：帮助中型客户 champion 在内部预算会证明采购价值...',
      summary:
        '我提议做「预算委员会 ROI 证明包」：帮助中型客户 champion 在内部预算会证明采购价值；风险是模板假设不可信、数据口径不一致，需要先做可行性调研。',
      status: 'emerging',
      ownerRole: '财务负责人',
      channelIds: ['channel-project-10'],
      signalIds: ['signal-manual-channel-message-message-channel-project-10-4'],
      sourceRefs: [
        {
          type: 'channel_message',
          id: 'message-channel-project-10-4',
          label: '产品经理',
          occurredAt: '2026-05-23T09:00:00.000Z',
        },
      ],
      evidenceRefs: ['message:message-channel-project-10-4'],
      ontologyRefs: ['topic-budget-approval', 'knowledge-budget-approval'],
      relatedIdeaIds: [],
      hypothesisIds: [],
      knowledgeInteractionIds: [],
      heatScore: 0.86,
      evidenceStrength: 0.82,
      knowledgeSupport: 0.36,
      businessImpact: 0.84,
      riskLevel: 'L1',
      createdAt: '2026-05-23T09:00:00.000Z',
      updatedAt: '2026-05-23T09:00:00.000Z',
    };

    const idea = createIdeaFromOpportunity(opportunity, {
      existingIdeas: snapshot.ideas,
      now: '2026-05-23T09:05:00.000Z',
    });

    expect(idea).toMatchObject({
      id: 'idea-from-opp-from-manual-channel-message-message-channel-project-10-4',
      ownerName: '财务负责人',
      sourceChannelId: 'channel-project-10',
      status: 'Enriched Idea',
      title: '预算委员会 ROI 证明包',
    });
    expect(idea.summary).toContain('帮助中型客户 champion 在内部预算会证明采购价值');
    expect(idea.summary).toContain('基于 1 条信号');
    expect(idea.summary).not.toContain('预算委员会 ROI 专项穿透测试：我提议做');
    expect(idea.evidence.map((item) => item.id)).toEqual(opportunity.evidenceRefs);
    expect(idea.knowledgeLinks).toEqual(opportunity.ontologyRefs);
  });

  it('transitions radar actions with audit-friendly timestamps', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];

    expect(
      transitionOpportunityForRadar(opportunity, {
        action: 'request_ai_research',
        now: '2026-05-23T09:10:00.000Z',
      }),
    ).toMatchObject({
      status: 'validating',
      updatedAt: '2026-05-23T09:10:00.000Z',
    });
    expect(
      transitionOpportunityForRadar(opportunity, {
        action: 'dismiss',
        now: '2026-05-23T09:12:00.000Z',
      }),
    ).toMatchObject({
      status: 'dismissed',
      updatedAt: '2026-05-23T09:12:00.000Z',
    });
  });
});
