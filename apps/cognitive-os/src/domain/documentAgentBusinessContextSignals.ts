/**
 * 客户端「业务信号 → 文档 Agent 业务上下文入参」的纯选择器（HOP：领域模型 → 唯一真实 LLM 回喂包）。
 *
 * `documentAgentBusinessContext.ts` 是与来源无关的通用构造器；本模块把 SignalHub 具体的领域信号
 * （项目优先级排名 / 证据强度 / OntoCore 解析实体）投影成构造器可消费的入参，避免通用构造器耦合到
 * 项目优先级或 OntoCore 契约。全部为纯函数、无副作用、空输入返回空数组（→ 构造器省略该分组）。
 */

import type { CognitiveOsOntoCoreResolvedEntity } from './backendApi';
import {
  buildDocumentAgentBusinessContext,
  type DocumentAgentBusinessContext,
  type DocumentAgentBusinessContextInput,
} from './documentAgentBusinessContext';
import type { RankedProjectPriorityItem } from './projectPriority';

/** 排名项 → 优先级排名入参（title/rank/score/status）；构造器再排序、截断、取 top-N。 */
export function selectDocumentAgentPriorityRankingSignals(
  rankedItems: readonly RankedProjectPriorityItem[] | undefined,
): NonNullable<DocumentAgentBusinessContextInput['priorityRankings']> {
  if (!Array.isArray(rankedItems)) {
    return [];
  }

  return rankedItems.map((entry) => ({
    title: entry.item.title,
    rank: entry.rank,
    score: entry.score.score,
    status: entry.item.status,
  }));
}

/** 排名项 → 证据强度入参（每个项目：label=标题、evidenceRefs=原始引用，构造器据此推导 count）。 */
export function selectDocumentAgentEvidenceSignals(
  rankedItems: readonly RankedProjectPriorityItem[] | undefined,
): NonNullable<DocumentAgentBusinessContextInput['evidenceSignals']> {
  if (!Array.isArray(rankedItems)) {
    return [];
  }

  return rankedItems.map((entry) => ({
    label: entry.item.title,
    evidenceRefs: entry.item.evidenceRefs,
  }));
}

/** OntoCore 解析实体 → 实体入参（displayName/summary/keyProps）。 */
export function selectDocumentAgentOntoCoreEntitySignals(
  entities: readonly CognitiveOsOntoCoreResolvedEntity[] | undefined,
): NonNullable<DocumentAgentBusinessContextInput['ontoCoreEntities']> {
  if (!Array.isArray(entities)) {
    return [];
  }

  return entities.map((entity) => ({
    displayName: entity.displayName,
    summary: entity.summary,
    keyProps: entity.keyProps,
  }));
}

/**
 * 从频道级同步信号（优先级排名 + 复盘学习）组装业务上下文回喂包。
 * OntoCore 分组在请求组装时异步解析后再并入（见 `mergeDocumentAgentBusinessContextOntoCore`）。
 * 分组为空时构造器整体省略，缺省行为与不带业务上下文时逐字节一致。
 */
export function buildChannelDocumentAgentBusinessContext(params: {
  priorityRankedItems?: readonly RankedProjectPriorityItem[];
  retrospectiveLearnings?: DocumentAgentBusinessContextInput['retrospectiveLearnings'];
}): DocumentAgentBusinessContext | undefined {
  return buildDocumentAgentBusinessContext({
    priorityRankings: selectDocumentAgentPriorityRankingSignals(params.priorityRankedItems),
    evidenceSignals: selectDocumentAgentEvidenceSignals(params.priorityRankedItems),
    retrospectiveLearnings: params.retrospectiveLearnings,
  });
}

/**
 * 把异步解析出的 OntoCore 实体并入已组装的业务上下文（请求组装期调用）。
 * 无可用实体时原样返回入参上下文（引用不变 → 与不含 OntoCore 时逐字节一致），
 * 有实体时以已归一化的上下文为基底再次构造（幂等归一化并对 OntoCore 分组定界）。
 */
export function mergeDocumentAgentBusinessContextOntoCore(
  baseContext: DocumentAgentBusinessContext | undefined,
  entities: readonly CognitiveOsOntoCoreResolvedEntity[] | undefined,
): DocumentAgentBusinessContext | undefined {
  const ontoCoreEntities = selectDocumentAgentOntoCoreEntitySignals(entities);
  if (ontoCoreEntities.length === 0) {
    return baseContext;
  }

  return buildDocumentAgentBusinessContext({
    ...(baseContext ?? {}),
    ontoCoreEntities,
  });
}
