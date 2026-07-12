import { describe, expect, it } from 'vitest';

import {
  askDocumentAgent,
  buildDeterministicDraft,
  pickResidentAgent,
} from './docAgentClient';

describe('docAgentClient', () => {
  it('picks a 主理/resident-style agent when present, else the first', () => {
    expect(
      pickResidentAgent([
        { id: 'a1', name: '通用助手' },
        { id: 'a2', name: 'PMO 主理' },
      ])?.id,
    ).toBe('a2');
    expect(pickResidentAgent([{ id: 'x', name: '第一个' }])?.id).toBe('x');
    expect(pickResidentAgent([])).toBeNull();
  });

  it('deterministic draft is clearly labelled offline and fabricates no numbers', () => {
    const draft = buildDeterministicDraft({
      question: '补全本节',
      sectionTitle: '赢单率提升',
    });
    expect(draft).toContain('离线');
    expect(draft).toContain('赢单率提升');
    // scaffold only — no invented figures
    expect(/\d+%/.test(draft)).toBe(false);
  });

  it('falls back to a deterministic draft (fallback=true) when there is no backend', async () => {
    const res = await askDocumentAgent(
      null,
      'actor-1',
      { question: '给出要点', sectionTitle: '目标' },
      new AbortController().signal,
    );
    expect(res.fallback).toBe(true);
    expect(res.agentId).toBe('offline-draft');
    expect(res.answer.length).toBeGreaterThan(0);
  });
});
