import { useState } from 'react';

import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import {
  boundScenarioAdviceInput,
  buildLocalScenarioAdvice,
  SCENARIO_ADVICE_LOCAL_LABEL,
  SCENARIO_ADVICE_MODEL_LABEL,
  type ScenarioAdviceInput,
  type ScenarioAdviceScenario,
} from '../domain/scenarioAdvice';

export type ScenarioAdviceSource = 'local' | 'model';
export type ScenarioAdviceStatus = 'generating' | 'idle' | 'ready';

export interface ScenarioAdviceState {
  advice?: string;
  model?: string;
  source?: ScenarioAdviceSource;
  /** 诚实的来源标签：真实模型 vs 原型模式本地规则。 */
  sourceLabel?: string;
  status: ScenarioAdviceStatus;
}

export type ScenarioAdviceStateMap = Partial<Record<ScenarioAdviceScenario, ScenarioAdviceState>>;

/**
 * 战略层「AI 建议」的状态机 hook（三场景共用，按 scenario 维护各自 idle→generating→ready）。
 *
 * - 未注入 `scenarioAdviceApi`（无后端）→ 立即产出本地规则建议，标注「原型模式：本地规则生成」。
 * - 注入后端且返回建议 → 标注为真实模型来源。
 * - 注入后端但未配置真实模型（服务端 503）或调用失败 → 优雅回退到同一份本地规则建议（诚实标注）。
 *
 * 确定性模型输出仍是主内容；本 hook 只在其之上追加一层建议，绝不伪装本地规则为真实 AI。
 */
export function useProjectScenarioAdvice({
  scenarioAdviceApi,
}: {
  scenarioAdviceApi?: Pick<CognitiveOsBackendCommandApi, 'generateScenarioAdvice'>;
}) {
  const [adviceByScenario, setAdviceByScenario] = useState<ScenarioAdviceStateMap>({});

  const requestScenarioAdvice = async (input: ScenarioAdviceInput) => {
    const bounded = boundScenarioAdviceInput(input);
    const scenario = bounded.scenario;

    setAdviceByScenario((current) => ({ ...current, [scenario]: { status: 'generating' } }));

    const applyLocalAdvice = () => {
      setAdviceByScenario((current) => ({
        ...current,
        [scenario]: {
          advice: buildLocalScenarioAdvice(input),
          source: 'local',
          sourceLabel: SCENARIO_ADVICE_LOCAL_LABEL,
          status: 'ready',
        },
      }));
    };

    if (!scenarioAdviceApi) {
      applyLocalAdvice();
      return;
    }

    try {
      const response = await scenarioAdviceApi.generateScenarioAdvice({
        ...(bounded.businessContext ? { businessContext: bounded.businessContext } : {}),
        contextSummary: bounded.contextSummary,
        items: bounded.items.map((item) => ({
          detail: item.detail,
          metrics: item.metrics,
          title: item.title,
        })),
        scenario,
      });

      setAdviceByScenario((current) => ({
        ...current,
        [scenario]: {
          advice: response.advice,
          model: response.model,
          source: 'model',
          sourceLabel: `${SCENARIO_ADVICE_MODEL_LABEL}（${response.model}）`,
          status: 'ready',
        },
      }));
    } catch {
      // 未配置真实模型（503）或调用失败：优雅回退到本地规则建议，诚实标注来源。
      applyLocalAdvice();
    }
  };

  const dismissScenarioAdvice = (scenario: ScenarioAdviceScenario) => {
    setAdviceByScenario((current) => {
      if (!current[scenario]) {
        return current;
      }

      const next = { ...current };
      delete next[scenario];
      return next;
    });
  };

  return { adviceByScenario, dismissScenarioAdvice, requestScenarioAdvice };
}
