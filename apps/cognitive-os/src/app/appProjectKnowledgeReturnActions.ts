import {
  buildProjectKnowledgeReturnResource,
  type ProjectKnowledgeReturnPayload,
} from '../domain/projectKnowledgeReturn';
import { persistProjectKnowledgeReturnResources, type BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { AuditEvent, ChannelMember, KnowledgeCandidate } from '../domain/types';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateProjectKnowledgeReturnActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  channelActor?: ChannelMember;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  setKnowledgeCandidates: StateSetter<KnowledgeCandidate[]>;
}

/**
 * 复盘「回流」知识回流的 app 层执行器（HOP5：复盘 → 知识/AI）。
 *
 * 三类复盘回流（知识提案 / 学习归档 / OntoCore 回流）除了原有的 draft/消息预填（保留人可读的
 * 频道痕迹）之外，额外把候选知识持久化到 `knowledge_candidates` 这个耐久 sink：本地 setState
 * 立即可见（喂回每日洞察），并走后端 batch + 审计双写（享 P5-2 离线捕获跨刷新持久化）。
 * mock / 未部署模式下 persistBackendResourceMutation 优雅降级，只本地生效，不阻塞回流流程。
 */
export function createProjectKnowledgeReturnActions({
  addAuditEvent,
  channelActor,
  persistBackendResourceMutation,
  setKnowledgeCandidates,
}: CreateProjectKnowledgeReturnActionsOptions) {
  const handlePersistProjectKnowledgeReturn = (payload: ProjectKnowledgeReturnPayload) => {
    const { auditEvent, candidate } = buildProjectKnowledgeReturnResource(payload, {
      actorName: channelActor?.name ?? channelActor?.id,
    });

    setKnowledgeCandidates((current) =>
      current.some((existing) => existing.id === candidate.id)
        ? current.map((existing) => (existing.id === candidate.id ? candidate : existing))
        : [candidate, ...current],
    );

    addAuditEvent(auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) => persistProjectKnowledgeReturnResources(api, { auditEvent, candidate }),
      {
        operation: auditEvent.action,
        resourceId: candidate.id,
        resourceTable: 'knowledge_candidates/audit_events',
      },
    );

    return candidate;
  };

  return { handlePersistProjectKnowledgeReturn };
}
