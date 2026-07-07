import type { DocumentAgentBusinessContext } from './documentAgentBusinessContext';

/**
 * 战略层「AI 建议」的纯领域模块（战略拆解 / 可行性 / 迭代 三场景共用）。
 *
 * 职责：
 * - 把各场景「可判定模型」已算出的结论（items）+ 场景说明 + 业务上下文压缩成有界、可序列化的建议输入，
 *   随请求发给复用既有 OpenAI 基座的 scenario-advice 服务端。
 * - 当未接入真实模型（无 API / 服务端 503）时，从同一份确定性结论派生一段本地规则建议，
 *   诚实标注「原型模式：本地规则生成」——绝不伪装成真实 AI。
 *
 * 设计原则：纯函数、无副作用、有界（top-N + 截断），与 documentAgentBusinessContext 同风格。
 */

export type ScenarioAdviceScenario = 'strategy' | 'feasibility' | 'iteration';

export interface ScenarioAdviceItem {
  detail?: string;
  metrics?: string[];
  title: string;
}

export interface ScenarioAdviceInput {
  businessContext?: DocumentAgentBusinessContext;
  contextSummary: string;
  items: ScenarioAdviceItem[];
  scenario: ScenarioAdviceScenario;
}

/** 已有界化的建议输入：items 上界 8 条、字符串截断、metrics 上界 6 条。 */
export interface BoundedScenarioAdviceInput {
  businessContext?: DocumentAgentBusinessContext;
  contextSummary: string;
  items: Array<{ detail: string; metrics: string[]; title: string }>;
  scenario: ScenarioAdviceScenario;
}

export const scenarioAdviceScenarioLabels: Record<ScenarioAdviceScenario, string> = {
  strategy: '战略拆解',
  feasibility: '可行性评估',
  iteration: '迭代',
};

/** 本地规则建议的来源标签（诚实标注：未接入真实模型）。 */
export const SCENARIO_ADVICE_LOCAL_LABEL = '原型模式：本地规则生成';
/** 真实模型建议的来源标签。 */
export const SCENARIO_ADVICE_MODEL_LABEL = '已由真实模型生成';

const SCENARIO_ADVICE_MAX_ITEMS = 8;
const SCENARIO_ADVICE_MAX_TITLE = 160;
const SCENARIO_ADVICE_MAX_DETAIL = 400;
const SCENARIO_ADVICE_MAX_METRICS = 6;
const SCENARIO_ADVICE_MAX_METRIC = 120;
const SCENARIO_ADVICE_MAX_SUMMARY = 600;

const scenarioAdviceLocalNextStep: Record<ScenarioAdviceScenario, string> = {
  strategy: '下一步：优先补齐机会覆盖率偏低的战役，再用上方「在讨论区追问 AI」把取舍带入讨论区评审。',
  feasibility: '下一步：对 hold / no-go 候选补齐证据与控风险，对 go 候选推进立项 BRD 草案。',
  iteration: '下一步：先处理可执行提案（调整战役 / 升级风险 / 复制打法），把读数带回对应更早阶段。',
};

const truncate = (value: string | undefined, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

/**
 * 有界化建议输入：items 取前 8 条、丢弃空标题项，title/detail/metrics 逐项截断、metrics 取前 6 条，
 * 场景说明截断到 600 字。空 businessContext 直接省略字段。纯函数、可判定。
 */
export function boundScenarioAdviceInput(input: ScenarioAdviceInput): BoundedScenarioAdviceInput {
  const bounded: BoundedScenarioAdviceInput = {
    contextSummary: truncate(input.contextSummary, SCENARIO_ADVICE_MAX_SUMMARY),
    items: (Array.isArray(input.items) ? input.items : [])
      .slice(0, SCENARIO_ADVICE_MAX_ITEMS)
      .map((item) => ({
        detail: truncate(item?.detail, SCENARIO_ADVICE_MAX_DETAIL),
        metrics: (Array.isArray(item?.metrics) ? item.metrics : [])
          .slice(0, SCENARIO_ADVICE_MAX_METRICS)
          .map((metric) => truncate(metric, SCENARIO_ADVICE_MAX_METRIC))
          .filter((metric) => metric.length > 0),
        title: truncate(item?.title, SCENARIO_ADVICE_MAX_TITLE),
      }))
      .filter((item) => item.title.length > 0),
    scenario: input.scenario,
  };

  if (input.businessContext) {
    bounded.businessContext = input.businessContext;
  }

  return bounded;
}

/** 溯源引用一条：建议实际依据的一条（有界后）确定性结论。 */
export interface ScenarioAdviceSource {
  metrics: string[];
  title: string;
}

/**
 * 建议的「溯源引用」（Rovo / Notion AI 式来源标注）：即有界后、真正喂给模型（或本地规则）的结论条目。
 * model 与 local 两条路径同源于这份有界输入，故此引用对两者都成立、都诚实——它标注的是建议的依据，
 * 而非伪造的出处。纯函数、可判定。
 */
export function deriveScenarioAdviceSources(input: ScenarioAdviceInput): ScenarioAdviceSource[] {
  return boundScenarioAdviceInput(input).items.map((item) => ({
    metrics: item.metrics,
    title: item.title,
  }));
}

/**
 * 从确定性结论派生的本地规则建议（未接入真实模型时的优雅降级）。
 * 首行始终是「原型模式：本地规则生成」，绝不冒充真实 AI。纯函数、可判定。
 */
export function buildLocalScenarioAdvice(input: ScenarioAdviceInput): string {
  const bounded = boundScenarioAdviceInput(input);
  const label = scenarioAdviceScenarioLabels[bounded.scenario];
  const lines: string[] = [`${SCENARIO_ADVICE_LOCAL_LABEL}（未接入真实模型，以下为基于确定性结论的规则建议）。`];

  lines.push(bounded.contextSummary ? `场景「${label}」：${bounded.contextSummary}` : `场景「${label}」。`);

  if (bounded.items.length === 0) {
    lines.push('暂无确定性结论条目，请先在左侧选择或生成结论后再获取建议。');
    return lines.join('\n');
  }

  lines.push('据既有确定性结论，建议优先处理：');
  bounded.items.slice(0, 3).forEach((item, index) => {
    const detail = item.detail ? `：${item.detail}` : '';
    const metrics = item.metrics.length > 0 ? `（关注 ${item.metrics.join('、')}）` : '';
    lines.push(`${index + 1}. ${item.title}${detail}${metrics}`);
  });
  lines.push(scenarioAdviceLocalNextStep[bounded.scenario]);

  return lines.join('\n');
}
