import { describe, expect, it } from 'vitest';

import {
  boundScenarioAdviceInput,
  buildLocalScenarioAdvice,
  deriveScenarioAdviceSources,
  SCENARIO_ADVICE_LOCAL_LABEL,
  scenarioAdviceScenarioLabels,
  type ScenarioAdviceInput,
} from './scenarioAdvice';

describe('boundScenarioAdviceInput', () => {
  it('caps items at the first 8, truncates strings and metrics (slice-then-filter, matching the server)', () => {
    const input: ScenarioAdviceInput = {
      contextSummary: 's'.repeat(1000),
      items: Array.from({ length: 12 }, (_, index) => ({
        title: `提案 ${index + 1}`,
        detail: 'x'.repeat(1000),
        metrics: Array.from({ length: 10 }, (_, metricIndex) => `m${metricIndex}`),
      })),
      scenario: 'iteration',
    };

    const bounded = boundScenarioAdviceInput(input);

    // 取前 8 条，第 9 条起丢弃。
    expect(bounded.items).toHaveLength(8);
    expect(bounded.items[0].title).toBe('提案 1');
    expect(bounded.items[7].title).toBe('提案 8');
    expect(bounded.items.some((item) => item.title === '提案 9')).toBe(false);
    // detail 截断到 400；metrics 截断到 6 条。
    expect(bounded.items[0].detail).toHaveLength(400);
    expect(bounded.items[0].metrics).toHaveLength(6);
    // 场景说明截断到 600。
    expect(bounded.contextSummary).toHaveLength(600);
    // 未传业务上下文时省略字段。
    expect(bounded.businessContext).toBeUndefined();
  });

  it('drops items with an empty title', () => {
    const bounded = boundScenarioAdviceInput({
      contextSummary: '摘要',
      items: [
        { title: '', detail: '应被丢弃' },
        { title: '  ', detail: '空白也丢弃' },
        { title: '有效战役', detail: '保留' },
      ],
      scenario: 'strategy',
    });

    expect(bounded.items).toHaveLength(1);
    expect(bounded.items[0].title).toBe('有效战役');
  });

  it('keeps business context when present', () => {
    const bounded = boundScenarioAdviceInput({
      businessContext: { priorityRankings: [{ title: '门店销售', rank: 1, score: 372.4, status: 'draft' }] },
      contextSummary: '摘要',
      items: [{ title: '战役 A' }],
      scenario: 'strategy',
    });

    expect(bounded.businessContext?.priorityRankings?.[0].title).toBe('门店销售');
  });
});

describe('buildLocalScenarioAdvice', () => {
  it('labels local rule output honestly and grounds it in the deterministic items', () => {
    const advice = buildLocalScenarioAdvice({
      contextSummary: '把季度战略拆成 3 支必赢战役，机会覆盖率 60%。',
      items: [
        { title: '门店销售战役', detail: '关联 3 条机会', metrics: ['机会覆盖率'] },
        { title: '履约效率战役', detail: '关联 2 条机会' },
      ],
      scenario: 'strategy',
    });

    expect(advice.startsWith(SCENARIO_ADVICE_LOCAL_LABEL)).toBe(true);
    expect(advice).toContain(`场景「${scenarioAdviceScenarioLabels.strategy}」`);
    expect(advice).toContain('1. 门店销售战役：关联 3 条机会（关注 机会覆盖率）');
    expect(advice).toContain('2. 履约效率战役：关联 2 条机会');
    // 绝不冒充真实 AI。
    expect(advice).not.toContain('已由真实模型');
  });

  it('degrades gracefully when there are no deterministic items', () => {
    const advice = buildLocalScenarioAdvice({ contextSummary: '', items: [], scenario: 'feasibility' });

    expect(advice.startsWith(SCENARIO_ADVICE_LOCAL_LABEL)).toBe(true);
    expect(advice).toContain('暂无确定性结论条目');
  });
});

describe('deriveScenarioAdviceSources', () => {
  it('cites exactly the bounded items that feed the advice (same source for model and local)', () => {
    const input: ScenarioAdviceInput = {
      contextSummary: '迭代读数',
      items: [
        { title: '门店销售战役', detail: '关联 3 条机会', metrics: ['优先级 82', '机会覆盖率'] },
        { title: '履约效率战役', detail: '关联 2 条机会' },
        { title: '', detail: '空标题应被丢弃' },
      ],
      scenario: 'iteration',
    };

    const sources = deriveScenarioAdviceSources(input);

    // 与有界输入同源：丢空标题、逐条截断，故这里是「建议真正依据的结论」，不是伪造出处。
    expect(sources).toEqual([
      { title: '门店销售战役', metrics: ['优先级 82', '机会覆盖率'] },
      { title: '履约效率战役', metrics: [] },
    ]);
  });

  it('caps citations at the same 8-item bound as the advice input', () => {
    const sources = deriveScenarioAdviceSources({
      contextSummary: '',
      items: Array.from({ length: 12 }, (_, index) => ({ title: `战役 ${index + 1}` })),
      scenario: 'strategy',
    });

    expect(sources).toHaveLength(8);
    expect(sources[0].title).toBe('战役 1');
    expect(sources.some((source) => source.title === '战役 9')).toBe(false);
  });
});
