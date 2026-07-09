import type { IdeaRecord, Opportunity, StrategyBet, StrategyStatement } from './types';

// 战略拆解模型（纯函数、可判定，无 LLM 调用）：把一句公司战略 / 季度 OKR 拆成 3–6 个必赢战役，
// 并按「战役主题关键词 × 机会/想法标题+摘要」的重合度把既有的自底向上机会/想法联动到战役上。
// 文案（objective / successMetrics）全部由输入模板化派生，不编造任何战略事实。风格对齐既有的
// 可判定构建器（如 opportunityRadar / buildChannelDailyInsight）。

export interface DeriveStrategyBetsInput {
  strategy: StrategyStatement;
  opportunities: Opportunity[];
  ideas: IdeaRecord[];
  now: string;
}

export interface StrategyCoverageSummary {
  totalOpportunities: number;
  coveredOpportunityIds: string[];
  orphanOpportunityIds: string[];
  coveredCount: number;
  orphanCount: number;
  coverageRatio: number;
}

export interface CreateStrategyStatementInput {
  id?: string;
  period: string;
  statement: string;
  now?: string;
}

// 必赢战役数量下界/上界；alignmentScore 里判定「强机会」的业务影响阈值。
const MIN_BETS = 3;
const MAX_BETS = 6;
const STRONG_OPPORTUNITY_IMPACT = 60;

// 语句被拆成 <3 条聚焦子句时，用标准战场视角补齐到最少 3 支（增长/效率/壁垒/…）。
const STRATEGIC_LENSES: Array<{ label: string; keyword: string }> = [
  { label: '增长', keyword: '增长' },
  { label: '效率', keyword: '效率' },
  { label: '壁垒', keyword: '壁垒' },
  { label: '体验', keyword: '体验' },
  { label: '基建', keyword: '基建' },
  { label: '组织', keyword: '组织' },
];

const CJK = /[一-龥]/;
const ASCII_ALNUM = /[a-z0-9]/;
// 语句拆分：中文/英文分隔符 + 数字枚举（1. / 2) 等）。
const THEME_SEPARATORS = /[、，,;；。!！?？\n\r]+|\d+[.)]\s*/;
// 去掉子句开头的「标签：」（如「2026 Q3 战略：」），保留真正的战役主题。
const LEADING_LABEL = /^.{0,20}?[：:]\s*/;

const slugify = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9一-龥]+/g, '-')
    .replace(/^-+|-+$/g, '');

const truncateTitle = (value: string): string => (value.length > 24 ? `${value.slice(0, 24)}…` : value);

// 把文本切成「字符指纹」集合：中文按连续汉字段生成 2-gram，英文/数字按整词（长度≥2）。
// 这样无需分词器即可对中文名词短语做稳定、可判定的重合匹配。
function shingleSet(text: string): Set<string> {
  const lower = text.toLowerCase();
  const shingles = new Set<string>();
  let index = 0;

  while (index < lower.length) {
    const char = lower[index];

    if (CJK.test(char)) {
      let end = index;
      while (end < lower.length && CJK.test(lower[end])) {
        end += 1;
      }
      const run = lower.slice(index, end);
      for (let start = 0; start + 1 < run.length; start += 1) {
        shingles.add(run.slice(start, start + 2));
      }
      index = end;
      continue;
    }

    if (ASCII_ALNUM.test(char)) {
      let end = index;
      while (end < lower.length && ASCII_ALNUM.test(lower[end])) {
        end += 1;
      }
      const token = lower.slice(index, end);
      if (token.length >= 2) {
        shingles.add(token);
      }
      index = end;
      continue;
    }

    index += 1;
  }

  return shingles;
}

const intersectionSize = (left: Set<string>, right: Set<string>): number => {
  const [small, large] = left.size <= right.size ? [left, right] : [right, left];
  let count = 0;
  for (const value of small) {
    if (large.has(value)) {
      count += 1;
    }
  }
  return count;
};

interface StrategyTheme {
  title: string;
  matchText: string;
}

const splitStatementIntoClauses = (statement: string): string[] => {
  const seen = new Set<string>();
  const clauses: string[] = [];

  for (const raw of statement.split(THEME_SEPARATORS)) {
    const clause = raw.replace(LEADING_LABEL, '').trim();
    if (clause.length === 0 || shingleSet(clause).size === 0 || seen.has(clause)) {
      continue;
    }
    seen.add(clause);
    clauses.push(clause);
  }

  return clauses;
};

// 主题来源：先取语句子句（top-down 语义），不足 3 支时用标准战场视角补齐，最多 6 支。
const buildThemes = (statement: string): StrategyTheme[] => {
  const clauses = splitStatementIntoClauses(statement);
  if (clauses.length === 0) {
    return [];
  }

  const themes: StrategyTheme[] = clauses
    .slice(0, MAX_BETS)
    .map((clause) => ({ matchText: clause, title: truncateTitle(clause) }));

  for (const lens of STRATEGIC_LENSES) {
    if (themes.length >= MIN_BETS) {
      break;
    }
    if (themes.some((theme) => theme.title.includes(lens.label))) {
      continue;
    }
    themes.push({ matchText: lens.keyword, title: `${lens.label}战役` });
  }

  return themes.slice(0, MAX_BETS);
};

// 把每条机会/想法分配到重合度最高的战役（平局取靠前战役）；无任何重合 → 不分配（孤儿）。
const assignToBestTheme = (
  items: Array<{ id: string; text: string }>,
  themeShingles: Array<Set<string>>,
): Map<string, number> => {
  const assignments = new Map<string, number>();

  for (const item of items) {
    const itemShingles = shingleSet(item.text);
    let bestIndex = -1;
    let bestScore = 0;

    for (let index = 0; index < themeShingles.length; index += 1) {
      const score = intersectionSize(itemShingles, themeShingles[index]);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }

    if (bestIndex >= 0) {
      assignments.set(item.id, bestIndex);
    }
  }

  return assignments;
};

const buildObjective = (title: string, period: string): string =>
  `围绕「${title}」打赢本季度必赢战役，在 ${period} 内交付可衡量的关键结果。`;

const buildSuccessMetrics = (
  title: string,
  period: string,
  linkedOpportunityCount: number,
  linkedIdeaCount: number,
): string[] => {
  const metrics = [`「${title}」相关机会覆盖率`, `${period} ${title}关键结果达成率`];

  if (linkedOpportunityCount > 0 || linkedIdeaCount > 0) {
    metrics.push(`联动验证推进数（当前 ${linkedOpportunityCount} 条机会 / ${linkedIdeaCount} 个想法）`);
  }

  return metrics;
};

export function createStrategyStatement({
  id,
  period,
  statement,
  now = new Date(0).toISOString(),
}: CreateStrategyStatementInput): StrategyStatement {
  return {
    id: id ?? `strategy-${slugify(period)}`,
    period,
    statement,
    createdAt: now,
  };
}

export function deriveStrategyBets({ strategy, opportunities, ideas }: DeriveStrategyBetsInput): StrategyBet[] {
  const themes = buildThemes(strategy.statement);
  if (themes.length === 0) {
    return [];
  }

  const themeShingles = themes.map((theme) => shingleSet(theme.matchText));
  const opportunityAssignments = assignToBestTheme(
    opportunities.map((opportunity) => ({ id: opportunity.id, text: `${opportunity.title} ${opportunity.summary}` })),
    themeShingles,
  );
  const ideaAssignments = assignToBestTheme(
    ideas.map((idea) => ({ id: idea.id, text: `${idea.title} ${idea.summary}` })),
    themeShingles,
  );

  const strongOpportunityIds = new Set(
    opportunities
      .filter((opportunity) => opportunity.businessImpact >= STRONG_OPPORTUNITY_IMPACT)
      .map((opportunity) => opportunity.id),
  );
  // alignment 分母：优先用「强机会」总数；没有强机会时退回全部机会数，避免恒为 0。
  const alignmentDenominator = strongOpportunityIds.size > 0 ? strongOpportunityIds.size : opportunities.length;

  return themes.map((theme, index) => {
    const linkedOpportunityIds = opportunities
      .filter((opportunity) => opportunityAssignments.get(opportunity.id) === index)
      .map((opportunity) => opportunity.id);
    const linkedIdeaIds = ideas.filter((idea) => ideaAssignments.get(idea.id) === index).map((idea) => idea.id);
    const covered =
      strongOpportunityIds.size > 0
        ? linkedOpportunityIds.filter((opportunityId) => strongOpportunityIds.has(opportunityId)).length
        : linkedOpportunityIds.length;
    const alignmentScore = alignmentDenominator === 0 ? 0 : Math.round((covered / alignmentDenominator) * 100);

    return {
      id: `${strategy.id}-bet-${index + 1}`,
      strategyId: strategy.id,
      title: theme.title,
      objective: buildObjective(theme.title, strategy.period),
      successMetrics: buildSuccessMetrics(theme.title, strategy.period, linkedOpportunityIds.length, linkedIdeaIds.length),
      linkedOpportunityIds,
      linkedIdeaIds,
      alignmentScore,
      status: 'proposed',
    };
  });
}

export function summarizeStrategyCoverage(
  bets: StrategyBet[],
  opportunities: Opportunity[],
): StrategyCoverageSummary {
  const coveredIds = new Set(bets.flatMap((bet) => bet.linkedOpportunityIds));
  const coveredOpportunityIds: string[] = [];
  const orphanOpportunityIds: string[] = [];

  for (const opportunity of opportunities) {
    if (coveredIds.has(opportunity.id)) {
      coveredOpportunityIds.push(opportunity.id);
    } else {
      orphanOpportunityIds.push(opportunity.id);
    }
  }

  const totalOpportunities = opportunities.length;

  return {
    totalOpportunities,
    coveredOpportunityIds,
    orphanOpportunityIds,
    coveredCount: coveredOpportunityIds.length,
    orphanCount: orphanOpportunityIds.length,
    coverageRatio: totalOpportunities === 0 ? 0 : coveredOpportunityIds.length / totalOpportunities,
  };
}
