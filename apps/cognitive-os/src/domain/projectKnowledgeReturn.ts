import type {
  AuditEvent,
  ChannelDailyInsightLearningSignal,
  KnowledgeCandidate,
  ProjectKnowledgeReturnKind,
} from './types';

/**
 * 复盘「回流」知识回流的纯领域构造器（HOP5：复盘 → 知识/AI）。
 *
 * 把一条复盘知识回流载荷（知识提案 / 学习归档 / OntoCore 回流）转换成一个可落库的
 * `knowledge_candidates` 资源 + 一条审计事件。稳定 id 从项目 id（而非标题）派生，
 * 便于重复点击同一按钮时幂等 upsert 同一行。带 origin='retrospective'，供每日洞察
 * 回读，并与频道摘要 / 知识包聚合隔离。
 */
export interface ProjectKnowledgeReturnPayload {
  kind: ProjectKnowledgeReturnKind;
  projectId: string;
  sourceChannelId: string;
  title: string;
  summary: string;
  evidenceRefs: string[];
}

export interface ProjectKnowledgeReturnResourceResult {
  candidate: KnowledgeCandidate;
  auditEvent: AuditEvent;
}

export interface ProjectKnowledgeReturnBuildOptions {
  actorName?: string;
  now?: string;
}

const auditActionByKind: Record<ProjectKnowledgeReturnKind, AuditEvent['action']> = {
  knowledge_proposal: 'knowledge.candidate_proposed',
  learning_archive: 'knowledge.learning_archived',
  ontocore_return: 'knowledge.ontocore_return_requested',
};

const returnKindLabel: Record<ProjectKnowledgeReturnKind, string> = {
  knowledge_proposal: '知识提案',
  learning_archive: '学习归档',
  ontocore_return: 'OntoCore 回流请求',
};

const RETROSPECTIVE_ORIGIN = 'retrospective' as const;

export const buildProjectKnowledgeReturnCandidateId = (payload: Pick<ProjectKnowledgeReturnPayload, 'kind' | 'projectId'>) =>
  `knowledge-candidate-retrospective-${payload.kind}-${payload.projectId}`;

export function buildProjectKnowledgeReturnResource(
  payload: ProjectKnowledgeReturnPayload,
  options: ProjectKnowledgeReturnBuildOptions = {},
): ProjectKnowledgeReturnResourceResult {
  const now = options.now ?? new Date(0).toISOString();
  const actor = options.actorName?.trim() || 'SignalHub PMO';
  const candidateId = buildProjectKnowledgeReturnCandidateId(payload);
  const evidenceIds = Array.from(new Set(payload.evidenceRefs)).filter((ref) => ref.trim().length > 0);

  const candidate: KnowledgeCandidate = {
    id: candidateId,
    type: 'IdeaRecord',
    title: payload.title,
    summary: payload.summary,
    sourceChannelId: payload.sourceChannelId,
    evidenceIds,
    confidence: 0.6,
    sensitivity: 'internal',
    reviewStatus: 'pending_human_review',
    targetZone: '候选区',
    origin: RETROSPECTIVE_ORIGIN,
    sourceProjectId: payload.projectId,
    returnKind: payload.kind,
  };

  const auditEvent: AuditEvent = {
    id: `audit-${candidateId}`,
    action: auditActionByKind[payload.kind],
    actor,
    createdAt: now,
    summary: `${actor} 将「${payload.title}」的${returnKindLabel[payload.kind]}回流为 OntoCore 候选知识。`,
    targetId: candidateId,
    targetType: 'KnowledgeCandidate',
    sourceRefs: evidenceIds,
    metadata: {
      origin: RETROSPECTIVE_ORIGIN,
      projectId: payload.projectId,
      returnKind: payload.kind,
      sourceChannelId: payload.sourceChannelId,
      evidenceCount: evidenceIds.length,
    },
  };

  return { candidate, auditEvent };
}

/**
 * 从持久化的 knowledge_candidates 中挑出复盘回流学习信号，喂回 `buildChannelDailyInsight`。
 * 可选按来源频道收敛，让某个项目频道的复盘学习只回流到该频道的每日洞察。
 */
export const selectRetrospectiveLearningSignals = (
  candidates: Array<
    Pick<KnowledgeCandidate, 'origin' | 'sourceProjectId' | 'sourceChannelId' | 'title' | 'summary'>
  >,
  options: { channelId?: string } = {},
): ChannelDailyInsightLearningSignal[] =>
  candidates
    .filter((candidate) => candidate.origin === RETROSPECTIVE_ORIGIN)
    .filter((candidate) => !options.channelId || candidate.sourceChannelId === options.channelId)
    .map((candidate) => ({
      projectId: candidate.sourceProjectId ?? candidate.sourceChannelId,
      title: candidate.title,
      summary: candidate.summary,
    }));
