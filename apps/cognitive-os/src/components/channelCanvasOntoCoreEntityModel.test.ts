import { describe, expect, it } from 'vitest';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import {
  CHANNEL_CANVAS_ONTOCORE_UNAVAILABLE_SUMMARY,
  buildOntoCoreEntityCardView,
  collectChannelCanvasOntoCoreRids,
  extractChannelCanvasOntoCoreRid,
  initialOntoCoreEntityCacheState,
  isChannelCanvasOntoCoreSourceRef,
  ontoCoreEntityCacheReducer,
  selectOntoCoreEntityResolution,
  selectOntoCoreRidsToRequest,
  summarizeChannelCanvasOntoCoreResolveReceipt,
} from './channelCanvasOntoCoreEntityModel';

const resolvedResult: CognitiveOsOntoCoreResolveResult = {
  configured: true,
  notFound: [],
  items: [
    {
      rid: 'ri.ontology.main.object.account-42',
      objectTypeRid: 'ri.ontology.main.object-type.account',
      ontologyRid: 'ri.ontology.main.ontology.core',
      primaryKey: 'account-42',
      displayName: 'Acme 大客户',
      summary: '战略客户，年度合同 200 万。',
      keyProps: [{ label: '区域', value: '华东' }],
      url: 'https://ontocore.example.com/objects/account-42',
      asOf: '2026-07-05T00:00:00.000Z',
      markings: ['pii'],
    },
  ],
};

describe('extractChannelCanvasOntoCoreRid', () => {
  it('extracts the rid from ontocore: and ontology: prefixes', () => {
    expect(extractChannelCanvasOntoCoreRid('ontocore:ri.ontology.main.object.account-42')).toBe(
      'ri.ontology.main.object.account-42',
    );
    expect(extractChannelCanvasOntoCoreRid('ontology:acme')).toBe('acme');
    expect(extractChannelCanvasOntoCoreRid('  ontocore:  spaced-rid  ')).toBe('spaced-rid');
  });

  it('returns null for non-ontocore refs', () => {
    expect(extractChannelCanvasOntoCoreRid('knowledge:item:crm')).toBeNull();
    expect(extractChannelCanvasOntoCoreRid('message:m-1')).toBeNull();
    expect(extractChannelCanvasOntoCoreRid('ontocore:')).toBeNull();
  });

  it('classifies ontocore source refs', () => {
    expect(isChannelCanvasOntoCoreSourceRef('ontology:acme')).toBe(true);
    expect(isChannelCanvasOntoCoreSourceRef('channel:sales')).toBe(false);
  });
});

describe('collectChannelCanvasOntoCoreRids', () => {
  it('extracts and de-duplicates ontocore rids from mixed source refs', () => {
    expect(
      collectChannelCanvasOntoCoreRids([
        'ontocore:ri.ontology.main.object.account-42',
        'ontology:ri.ontology.main.object.account-42',
        'canvas:canvas-idea',
        'message:m-1',
        'ontocore:ri.ontology.main.object.deal-7',
      ]),
    ).toEqual(['ri.ontology.main.object.account-42', 'ri.ontology.main.object.deal-7']);
  });

  it('returns an empty list when no ontocore refs are present', () => {
    expect(collectChannelCanvasOntoCoreRids(['canvas:x', 'agent:y'])).toEqual([]);
  });
});

describe('summarizeChannelCanvasOntoCoreResolveReceipt', () => {
  it('summarizes resolved entities with label/type and hit count', () => {
    expect(summarizeChannelCanvasOntoCoreResolveReceipt(resolvedResult)).toBe(
      '已解析 1 个 OntoCore 实体：Acme 大客户（ri.ontology.main.object-type.account）',
    );
  });

  it('appends a not-found suffix when some rids miss', () => {
    expect(
      summarizeChannelCanvasOntoCoreResolveReceipt({ ...resolvedResult, notFound: ['missing-rid'] }),
    ).toBe('已解析 1 个 OntoCore 实体：Acme 大客户（ri.ontology.main.object-type.account）；1 个未命中');
  });

  it('degrades gracefully when OntoCore is not configured', () => {
    expect(
      summarizeChannelCanvasOntoCoreResolveReceipt({ configured: false, items: [], notFound: ['x'] }),
    ).toBe(CHANNEL_CANVAS_ONTOCORE_UNAVAILABLE_SUMMARY);
  });

  it('reports zero hits when configured but nothing matched', () => {
    expect(
      summarizeChannelCanvasOntoCoreResolveReceipt({ configured: true, items: [], notFound: ['a', 'b'] }),
    ).toBe('未命中任何 OntoCore 实体（共 2 个引用）');
  });
});

describe('ontoCoreEntityCacheReducer', () => {
  it('marks requested rids as loading', () => {
    const state = ontoCoreEntityCacheReducer(initialOntoCoreEntityCacheState, {
      type: 'request',
      rids: ['ri.ontology.main.object.account-42'],
    });

    expect(selectOntoCoreEntityResolution(state, 'ri.ontology.main.object.account-42')).toEqual({
      status: 'loading',
    });
  });

  it('settles resolved entities and marks the rest per configured/notFound', () => {
    let state = ontoCoreEntityCacheReducer(initialOntoCoreEntityCacheState, {
      type: 'request',
      rids: ['ri.ontology.main.object.account-42', 'missing-rid'],
    });
    state = ontoCoreEntityCacheReducer(state, {
      type: 'settle',
      rids: ['ri.ontology.main.object.account-42', 'missing-rid'],
      result: { ...resolvedResult, notFound: ['missing-rid'] },
    });

    expect(selectOntoCoreEntityResolution(state, 'ri.ontology.main.object.account-42')).toMatchObject({
      status: 'resolved',
      entity: { displayName: 'Acme 大客户' },
    });
    expect(selectOntoCoreEntityResolution(state, 'missing-rid')).toEqual({ status: 'unresolved' });
  });

  it('marks all requested rids as unconfigured when OntoCore is not deployed', () => {
    let state = ontoCoreEntityCacheReducer(initialOntoCoreEntityCacheState, {
      type: 'request',
      rids: ['ri.a', 'ri.b'],
    });
    state = ontoCoreEntityCacheReducer(state, {
      type: 'settle',
      rids: ['ri.a', 'ri.b'],
      result: { items: [], notFound: ['ri.a', 'ri.b'], configured: false },
    });

    expect(selectOntoCoreEntityResolution(state, 'ri.a')).toEqual({ status: 'unconfigured' });
    expect(selectOntoCoreEntityResolution(state, 'ri.b')).toEqual({ status: 'unconfigured' });
  });

  it('records a failure for the requested rids', () => {
    let state = ontoCoreEntityCacheReducer(initialOntoCoreEntityCacheState, {
      type: 'request',
      rids: ['ri.a'],
    });
    state = ontoCoreEntityCacheReducer(state, { type: 'fail', rids: ['ri.a'], error: '网络错误' });

    expect(selectOntoCoreEntityResolution(state, 'ri.a')).toEqual({ status: 'error', error: '网络错误' });
  });
});

describe('selectOntoCoreRidsToRequest', () => {
  it('skips rids that are already loading or resolved but retries errored rids', () => {
    let state = ontoCoreEntityCacheReducer(initialOntoCoreEntityCacheState, {
      type: 'request',
      rids: ['loading-rid'],
    });
    state = ontoCoreEntityCacheReducer(state, {
      type: 'settle',
      rids: ['loading-rid'],
      result: { items: [], notFound: ['loading-rid'], configured: true },
    });
    state = ontoCoreEntityCacheReducer(state, { type: 'request', rids: ['busy-rid'] });
    state = ontoCoreEntityCacheReducer(state, { type: 'fail', rids: ['errored-rid'], error: 'x' });

    expect(
      selectOntoCoreRidsToRequest(state, ['loading-rid', 'busy-rid', 'errored-rid', 'fresh-rid']),
    ).toEqual(['errored-rid', 'fresh-rid']);
  });
});

describe('buildOntoCoreEntityCardView', () => {
  it('builds a full card for resolved entities', () => {
    const view = buildOntoCoreEntityCardView('ri.ontology.main.object.account-42', {
      status: 'resolved',
      entity: resolvedResult.items[0],
    });

    expect(view).toMatchObject({
      showCard: true,
      degraded: false,
      title: 'Acme 大客户',
      summary: '战略客户，年度合同 200 万。',
      keyProps: [{ label: '区域', value: '华东' }],
      url: 'https://ontocore.example.com/objects/account-42',
      markings: ['pii'],
    });
    expect(view.typeLabel).toBe('ri.ontology.main.object-type.account');
  });

  it('shows a loading card while resolving', () => {
    const view = buildOntoCoreEntityCardView('ri.a', { status: 'loading' });
    expect(view.showCard).toBe(true);
    expect(view.loading).toBe(true);
  });

  it('degrades notFound to a no-permission card', () => {
    const view = buildOntoCoreEntityCardView('ri.a', { status: 'unresolved' });
    expect(view.showCard).toBe(true);
    expect(view.degraded).toBe(true);
    expect(view.degradedMessage).toContain('未解析');
  });

  it('does not pop a card when OntoCore is unconfigured', () => {
    const view = buildOntoCoreEntityCardView('ri.a', { status: 'unconfigured' });
    expect(view.showCard).toBe(false);
    expect(view.degraded).toBe(true);
  });

  it('degrades errors to a retryable card', () => {
    const view = buildOntoCoreEntityCardView('ri.a', { status: 'error', error: '超时' });
    expect(view.showCard).toBe(true);
    expect(view.degraded).toBe(true);
    expect(view.degradedMessage).toContain('失败');
  });

  it('treats an undefined resolution as idle (no card)', () => {
    const view = buildOntoCoreEntityCardView('ri.a', undefined);
    expect(view.showCard).toBe(false);
    expect(view.loading).toBe(false);
  });
});
