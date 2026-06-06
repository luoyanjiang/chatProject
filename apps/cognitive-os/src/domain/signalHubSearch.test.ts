import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildSignalHubSearchAnswer,
  buildSignalHubSearchIndex,
  searchSignalHub,
} from './signalHubSearch';

describe('SignalHub global search', () => {
  it('indexes visible channel messages, documents, lists, and opportunities', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });

    const roiResults = searchSignalHub(index, 'ROI');

    expect(roiResults.map((result) => result.kind)).toEqual(
      expect.arrayContaining(['message', 'opportunity']),
    );
    expect(roiResults.some((result) => result.sourceRef === 'message:message-sales-2')).toBe(true);
    expect(roiResults.some((result) => result.sourceRef === 'opportunity:opp-budget-roi')).toBe(true);

    const validationResults = searchSignalHub(index, '验证');

    expect(validationResults.map((result) => result.kind)).toEqual(
      expect.arrayContaining(['document', 'list']),
    );
    expect(validationResults.some((result) => result.title.includes('Idea 验证文档'))).toBe(true);
    expect(validationResults.some((result) => result.sourceRef === 'list:list-channel-sales-experiment_tracker')).toBe(
      true,
    );
  });

  it('indexes visible document images and attachments as file records', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const canvas = snapshot.channelCanvases.find((item) => item.channelId === 'channel-sales');

    expect(canvas).toBeDefined();

    snapshot.channelCanvasBlocks = [
      ...snapshot.channelCanvasBlocks,
      {
        id: 'canvas-block-sales-roi-map',
        body: JSON.stringify({
          alt: 'ROI 市场地图',
          name: 'market-map.png',
          type: 'image/png',
        }),
        canvasId: canvas?.id ?? 'canvas-channel-sales-idea_validation',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:20:00.000Z',
        createdBy: 'member-sales-owner',
        kind: 'image',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 9,
        sourceRefs: ['file:market-map.png'],
        title: 'market-map.png',
        updatedAt: '2026-05-24T08:20:00.000Z',
      },
      {
        id: 'canvas-block-sales-handoff-brief',
        body: JSON.stringify({
          name: 'handoff-brief.pdf',
          size: 42000,
          type: 'application/pdf',
        }),
        canvasId: canvas?.id ?? 'canvas-channel-sales-idea_validation',
        channelId: 'channel-sales',
        createdAt: '2026-05-24T08:21:00.000Z',
        createdBy: 'member-sales-owner',
        kind: 'attachment',
        linkedIdeaIds: [],
        linkedSignalIds: [],
        order: 10,
        sourceRefs: ['file:handoff-brief.pdf'],
        title: 'handoff-brief.pdf',
        updatedAt: '2026-05-24T08:21:00.000Z',
      },
    ];

    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });

    const imageResults = searchSignalHub(index, '市场地图');
    expect(imageResults.some((result) => result.kind === 'file' && result.sourceRef === 'file:canvas-block-sales-roi-map')).toBe(
      true,
    );

    const attachmentResults = searchSignalHub(index, 'handoff pdf');
    expect(
      attachmentResults.some(
        (result) => result.kind === 'file' && result.sourceRef === 'file:canvas-block-sales-handoff-brief',
      ),
    ).toBe(true);
  });

  it('excludes records outside the visible channel permission scope', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-customer-insight'],
    });

    const results = searchSignalHub(index, 'ROI');

    expect(results.some((result) => result.sourceRef === 'message:message-sales-2')).toBe(false);
    expect(results.some((result) => result.sourceRef === 'opportunity:opp-budget-roi')).toBe(false);
  });

  it('generates an AI-style answer with explicit citations from search results', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const index = buildSignalHubSearchIndex(snapshot, {
      visibleChannelIds: ['channel-sales'],
    });
    const results = searchSignalHub(index, 'ROI');

    const answer = buildSignalHubSearchAnswer({
      query: 'ROI',
      results,
    });

    expect(answer.summary).toContain('基于可见记录');
    expect(answer.summary).toContain('ROI');
    expect(answer.citations.map((citation) => citation.sourceRef)).toEqual(
      expect.arrayContaining(['message:message-sales-2', 'opportunity:opp-budget-roi']),
    );
  });
});
