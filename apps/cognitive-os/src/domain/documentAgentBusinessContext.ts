/**
 * 文档 Agent「业务上下文」回喂包的纯领域构造器（HOP：业务状态 → 唯一真实 LLM）。
 *
 * 把散落在各领域模型里的业务信号（优先级排名 / 证据强度 / OntoCore 解析实体 / 复盘学习）
 * 压缩成一个紧凑、可序列化、有界的结构，随文档草案请求回喂给 document-draft Agent，
 * 让模型能基于真实业务状态推理，而不是仅凭文档正文。
 *
 * 设计原则：
 * - 纯函数、无副作用，客户端组装、服务端可再次归一化（幂等）。
 * - 每个分组有界（默认 top 5），长字符串截断，空分组省略，全空 → undefined（调用方整体省略字段）。
 * - 对不可信输入（服务端收到的 JSON）做防御式取值，绝不抛错。
 */

export interface DocumentAgentBusinessPriorityRanking {
  title: string;
  rank: number;
  score: number;
  status: string;
}

export interface DocumentAgentBusinessEvidenceSignal {
  label: string;
  evidenceCount: number;
}

export interface DocumentAgentBusinessOntoCoreEntity {
  displayName: string;
  summary: string;
  keyProps: Array<{ label: string; value: string }>;
}

export interface DocumentAgentBusinessRetrospectiveLearning {
  title: string;
  summary: string;
}

/** 回喂给 document-draft Agent 的紧凑业务上下文（有界、可序列化）。 */
export interface DocumentAgentBusinessContext {
  priorityRankings?: DocumentAgentBusinessPriorityRanking[];
  evidenceSignals?: DocumentAgentBusinessEvidenceSignal[];
  ontoCoreEntities?: DocumentAgentBusinessOntoCoreEntity[];
  retrospectiveLearnings?: DocumentAgentBusinessRetrospectiveLearning[];
}

/**
 * 构造器入参。字段与输出结构兼容（`DocumentAgentBusinessContext` 可直接作为入参再次归一化），
 * 但额外允许 `evidenceRefs`（服务端/客户端可传原始证据引用，由构造器推导 count）。
 */
export interface DocumentAgentBusinessContextInput {
  priorityRankings?: Array<{
    title: string;
    rank: number;
    score: number;
    status: string;
  }>;
  evidenceSignals?: Array<{
    label: string;
    evidenceCount?: number;
    evidenceRefs?: string[];
  }>;
  ontoCoreEntities?: Array<{
    displayName: string;
    summary: string;
    keyProps: Array<{ label: string; value: string }>;
  }>;
  retrospectiveLearnings?: Array<{
    title: string;
    summary: string;
  }>;
}

export interface BuildDocumentAgentBusinessContextOptions {
  /** 每个分组保留的最大条数（默认 5）。 */
  maxItemsPerGroup?: number;
  /** 标题 / displayName 最大长度（默认 120）。 */
  maxTitleLength?: number;
  /** 摘要最大长度（默认 240）。 */
  maxSummaryLength?: number;
  /** 状态标签最大长度（默认 40）。 */
  maxStatusLength?: number;
  /** 证据 / 实体 label 最大长度（默认 120）。 */
  maxLabelLength?: number;
  /** 每个实体保留的最大关键属性条数（默认 6）。 */
  maxKeyProps?: number;
  /** 关键属性 label/value 最大长度（默认 120）。 */
  maxKeyPropLength?: number;
}

const DEFAULT_OPTIONS: Required<BuildDocumentAgentBusinessContextOptions> = {
  maxItemsPerGroup: 5,
  maxTitleLength: 120,
  maxSummaryLength: 240,
  maxStatusLength: 40,
  maxLabelLength: 120,
  maxKeyProps: 6,
  maxKeyPropLength: 120,
};

const toText = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const toFiniteNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const roundTo2 = (value: number): number => Math.round(value * 100) / 100;

const buildPriorityRankings = (
  input: DocumentAgentBusinessContextInput['priorityRankings'],
  options: Required<BuildDocumentAgentBusinessContextOptions>,
): DocumentAgentBusinessPriorityRanking[] => {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .map((entry) => ({
      title: toText(entry?.title, options.maxTitleLength),
      rank: toFiniteNumber(entry?.rank) ?? Number.MAX_SAFE_INTEGER,
      score: roundTo2(toFiniteNumber(entry?.score) ?? 0),
      status: toText(entry?.status, options.maxStatusLength),
    }))
    .filter((entry) => entry.title.length > 0)
    .sort((first, second) => first.rank - second.rank)
    .slice(0, options.maxItemsPerGroup);
};

const buildEvidenceSignals = (
  input: DocumentAgentBusinessContextInput['evidenceSignals'],
  options: Required<BuildDocumentAgentBusinessContextOptions>,
): DocumentAgentBusinessEvidenceSignal[] => {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .map((entry) => {
      const explicitCount = toFiniteNumber(entry?.evidenceCount);
      const refs = Array.isArray(entry?.evidenceRefs) ? entry.evidenceRefs : [];
      const derivedCount = refs.filter((ref) => typeof ref === 'string' && ref.trim().length > 0).length;
      return {
        label: toText(entry?.label, options.maxLabelLength),
        evidenceCount: explicitCount !== undefined ? Math.max(0, Math.trunc(explicitCount)) : derivedCount,
      };
    })
    .filter((entry) => entry.label.length > 0)
    .slice(0, options.maxItemsPerGroup);
};

const buildOntoCoreEntities = (
  input: DocumentAgentBusinessContextInput['ontoCoreEntities'],
  options: Required<BuildDocumentAgentBusinessContextOptions>,
): DocumentAgentBusinessOntoCoreEntity[] => {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .map((entry) => ({
      displayName: toText(entry?.displayName, options.maxTitleLength),
      summary: toText(entry?.summary, options.maxSummaryLength),
      keyProps: (Array.isArray(entry?.keyProps) ? entry.keyProps : [])
        .map((prop) => ({
          label: toText(prop?.label, options.maxKeyPropLength),
          value: toText(prop?.value, options.maxKeyPropLength),
        }))
        .filter((prop) => prop.label.length > 0 || prop.value.length > 0)
        .slice(0, options.maxKeyProps),
    }))
    .filter((entry) => entry.displayName.length > 0)
    .slice(0, options.maxItemsPerGroup);
};

const buildRetrospectiveLearnings = (
  input: DocumentAgentBusinessContextInput['retrospectiveLearnings'],
  options: Required<BuildDocumentAgentBusinessContextOptions>,
): DocumentAgentBusinessRetrospectiveLearning[] => {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .map((entry) => ({
      title: toText(entry?.title, options.maxTitleLength),
      summary: toText(entry?.summary, options.maxSummaryLength),
    }))
    .filter((entry) => entry.title.length > 0 || entry.summary.length > 0)
    .slice(0, options.maxItemsPerGroup);
};

/**
 * 从最多四个可选信号分组组装紧凑业务上下文。
 * 每个分组有界（默认 top 5）、长字符串截断、空分组省略；全部为空时返回 `undefined`，
 * 供调用方整体省略 `businessContext` 字段（默认行为与不带业务上下文时逐字节一致）。
 */
export function buildDocumentAgentBusinessContext(
  input: DocumentAgentBusinessContextInput | undefined,
  options: BuildDocumentAgentBusinessContextOptions = {},
): DocumentAgentBusinessContext | undefined {
  if (!input) {
    return undefined;
  }

  const resolvedOptions: Required<BuildDocumentAgentBusinessContextOptions> = {
    maxItemsPerGroup: options.maxItemsPerGroup ?? DEFAULT_OPTIONS.maxItemsPerGroup,
    maxTitleLength: options.maxTitleLength ?? DEFAULT_OPTIONS.maxTitleLength,
    maxSummaryLength: options.maxSummaryLength ?? DEFAULT_OPTIONS.maxSummaryLength,
    maxStatusLength: options.maxStatusLength ?? DEFAULT_OPTIONS.maxStatusLength,
    maxLabelLength: options.maxLabelLength ?? DEFAULT_OPTIONS.maxLabelLength,
    maxKeyProps: options.maxKeyProps ?? DEFAULT_OPTIONS.maxKeyProps,
    maxKeyPropLength: options.maxKeyPropLength ?? DEFAULT_OPTIONS.maxKeyPropLength,
  };

  const priorityRankings = buildPriorityRankings(input.priorityRankings, resolvedOptions);
  const evidenceSignals = buildEvidenceSignals(input.evidenceSignals, resolvedOptions);
  const ontoCoreEntities = buildOntoCoreEntities(input.ontoCoreEntities, resolvedOptions);
  const retrospectiveLearnings = buildRetrospectiveLearnings(input.retrospectiveLearnings, resolvedOptions);

  const context: DocumentAgentBusinessContext = {};
  if (priorityRankings.length > 0) {
    context.priorityRankings = priorityRankings;
  }
  if (evidenceSignals.length > 0) {
    context.evidenceSignals = evidenceSignals;
  }
  if (ontoCoreEntities.length > 0) {
    context.ontoCoreEntities = ontoCoreEntities;
  }
  if (retrospectiveLearnings.length > 0) {
    context.retrospectiveLearnings = retrospectiveLearnings;
  }

  return Object.keys(context).length > 0 ? context : undefined;
}
