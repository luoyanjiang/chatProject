/**
 * @vitest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CognitiveOsBackendScenarioAdviceRequest, CognitiveOsBackendScenarioAdviceResponse } from '../domain/backendApi';
import type { ScenarioAdviceInput } from '../domain/scenarioAdvice';
import { useProjectScenarioAdvice } from './useProjectScenarioAdvice';

const strategyInput: ScenarioAdviceInput = {
  contextSummary: '把季度战略拆成 3 支必赢战役，机会覆盖率 60%。',
  items: [
    { title: '门店销售战役', detail: '关联 3 条机会、2 个想法', metrics: ['机会覆盖率', '关键结果达成率'] },
    { title: '履约效率战役', detail: '关联 2 条机会', metrics: ['履约时长'] },
  ],
  scenario: 'strategy',
};

describe('useProjectScenarioAdvice', () => {
  it('produces honestly-labeled local advice when no backend API is injected', async () => {
    const { result } = renderHook(() => useProjectScenarioAdvice({}));

    await act(async () => {
      await result.current.requestScenarioAdvice(strategyInput);
    });

    const state = result.current.adviceByScenario.strategy;
    expect(state?.status).toBe('ready');
    expect(state?.source).toBe('local');
    expect(state?.sourceLabel).toBe('原型模式：本地规则生成');
    expect(state?.advice).toContain('原型模式：本地规则生成');
    expect(state?.advice).toContain('门店销售战役');
    expect(state?.model).toBeUndefined();
  });

  it('sends a bounded request and labels the advice as real when the model responds', async () => {
    const requests: CognitiveOsBackendScenarioAdviceRequest[] = [];
    const generateScenarioAdvice = vi.fn(
      async (request: CognitiveOsBackendScenarioAdviceRequest): Promise<CognitiveOsBackendScenarioAdviceResponse> => {
        requests.push(request);
        return { advice: '建议一：优先补齐门店销售战役的机会覆盖。', model: 'gpt-test', provider: 'openai' };
      },
    );

    const { result } = renderHook(() =>
      useProjectScenarioAdvice({ scenarioAdviceApi: { generateScenarioAdvice } }),
    );

    await act(async () => {
      await result.current.requestScenarioAdvice({
        ...strategyInput,
        businessContext: { priorityRankings: [{ title: '门店销售', rank: 1, score: 372.4, status: 'draft' }] },
      });
    });

    expect(generateScenarioAdvice).toHaveBeenCalledTimes(1);
    // 请求体形状：场景 + 场景说明 + 有界 items + 业务上下文回喂。
    expect(requests[0].scenario).toBe('strategy');
    expect(requests[0].contextSummary).toBe(strategyInput.contextSummary);
    expect(requests[0].items).toEqual([
      { title: '门店销售战役', detail: '关联 3 条机会、2 个想法', metrics: ['机会覆盖率', '关键结果达成率'] },
      { title: '履约效率战役', detail: '关联 2 条机会', metrics: ['履约时长'] },
    ]);
    expect(requests[0].businessContext?.priorityRankings?.[0].title).toBe('门店销售');

    const state = result.current.adviceByScenario.strategy;
    expect(state?.status).toBe('ready');
    expect(state?.source).toBe('model');
    expect(state?.advice).toBe('建议一：优先补齐门店销售战役的机会覆盖。');
    expect(state?.sourceLabel).toBe('已由真实模型生成（gpt-test）');
    expect(state?.model).toBe('gpt-test');
  });

  it('falls back to local advice when the backend is unconfigured (503) or the call fails', async () => {
    const generateScenarioAdvice = vi.fn(async () => {
      throw new Error('OPENAI_API_KEY is required for scenario advice generation.');
    });

    const { result } = renderHook(() =>
      useProjectScenarioAdvice({ scenarioAdviceApi: { generateScenarioAdvice } }),
    );

    await act(async () => {
      await result.current.requestScenarioAdvice({ ...strategyInput, scenario: 'iteration' });
    });

    const state = result.current.adviceByScenario.iteration;
    expect(state?.status).toBe('ready');
    expect(state?.source).toBe('local');
    expect(state?.sourceLabel).toBe('原型模式：本地规则生成');
    expect(state?.advice).toContain('原型模式：本地规则生成');
  });

  it('tracks the generating state per scenario before resolving', async () => {
    let resolveResponse: ((value: CognitiveOsBackendScenarioAdviceResponse) => void) | undefined;
    const generateScenarioAdvice = vi.fn(
      () =>
        new Promise<CognitiveOsBackendScenarioAdviceResponse>((resolve) => {
          resolveResponse = resolve;
        }),
    );

    const { result } = renderHook(() =>
      useProjectScenarioAdvice({ scenarioAdviceApi: { generateScenarioAdvice } }),
    );

    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.requestScenarioAdvice(strategyInput);
    });

    await waitFor(() => expect(result.current.adviceByScenario.strategy?.status).toBe('generating'));

    await act(async () => {
      resolveResponse?.({ advice: '完成', model: 'gpt-test', provider: 'openai' });
      await pending;
    });

    expect(result.current.adviceByScenario.strategy?.status).toBe('ready');
  });

  it('dismisses advice for a scenario', async () => {
    const { result } = renderHook(() => useProjectScenarioAdvice({}));

    await act(async () => {
      await result.current.requestScenarioAdvice(strategyInput);
    });
    expect(result.current.adviceByScenario.strategy?.status).toBe('ready');

    act(() => {
      result.current.dismissScenarioAdvice('strategy');
    });
    expect(result.current.adviceByScenario.strategy).toBeUndefined();
  });
});
