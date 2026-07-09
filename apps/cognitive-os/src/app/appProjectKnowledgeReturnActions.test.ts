import { describe, expect, it, vi } from 'vitest';
import { createProjectKnowledgeReturnActions } from './appProjectKnowledgeReturnActions';
import { captureSerializableBackendResourceMutationBatch, type BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { ProjectKnowledgeReturnPayload } from '../domain/projectKnowledgeReturn';
import type { AuditEvent, ChannelMember, KnowledgeCandidate } from '../domain/types';

const channelActor = { id: 'member-pmo', name: 'PMO 张三', kind: 'human' } as unknown as ChannelMember;

const basePayload: ProjectKnowledgeReturnPayload = {
  kind: 'knowledge_proposal',
  projectId: 'project-owned-cars',
  sourceChannelId: 'channel-project-owned-cars',
  title: '自营收车 · 知识提案',
  summary: '自营收车项目的目标、证据与结果沉淀为可复用知识。',
  evidenceRefs: ['evidence-1', 'evidence-2'],
};

function setup() {
  const auditEvents: AuditEvent[] = [];
  const knowledgeUpdates: KnowledgeCandidate[][] = [];
  const captured: Array<{ options: unknown; request: unknown }> = [];
  let candidates: KnowledgeCandidate[] = [];

  const actions = createProjectKnowledgeReturnActions({
    addAuditEvent: (event) => auditEvents.push(event),
    channelActor,
    // capture the serializable batch to prove the offline path is supported
    persistBackendResourceMutation: (mutation, options) => {
      const request = captureSerializableBackendResourceMutationBatch(mutation, {
        id: `offline-${options.operation}`,
        idempotencyKey: `offline:${options.operation}`,
        operation: options.operation,
      });
      captured.push({ options, request });
    },
    setKnowledgeCandidates: (updater) => {
      const next =
        typeof updater === 'function'
          ? (updater as (current: KnowledgeCandidate[]) => KnowledgeCandidate[])(candidates)
          : updater;
      candidates = next;
      knowledgeUpdates.push(next);
    },
  });

  return { actions, auditEvents, knowledgeUpdates, captured, getCandidates: () => candidates };
}

describe('createProjectKnowledgeReturnActions', () => {
  it('persists a retrospective knowledge candidate into local state with a knowledge.candidate_proposed audit', () => {
    const { actions, auditEvents, getCandidates } = setup();

    const candidate = actions.handlePersistProjectKnowledgeReturn(basePayload);

    expect(candidate.id).toBe('knowledge-candidate-retrospective-knowledge_proposal-project-owned-cars');
    expect(candidate.origin).toBe('retrospective');
    expect(getCandidates()).toHaveLength(1);
    expect(getCandidates()[0]?.sourceProjectId).toBe('project-owned-cars');

    const audit = auditEvents.find((event) => event.action === 'knowledge.candidate_proposed');
    expect(audit).toBeTruthy();
    expect(audit?.actor).toBe('PMO 张三');
    expect(audit?.targetType).toBe('KnowledgeCandidate');
  });

  it('captures a serializable knowledge_candidates + audit_events batch for the offline path', () => {
    const { actions, captured } = setup();

    actions.handlePersistProjectKnowledgeReturn(basePayload);

    expect(captured).toHaveLength(1);
    const request = captured[0]?.request as { steps: Array<{ tableName: string; operation: string }> } | undefined;
    expect(request?.steps.map((step) => step.tableName)).toEqual(['knowledge_candidates', 'audit_events']);
    expect(request?.steps.every((step) => step.operation === 'upsert')).toBe(true);
  });

  it('upserts (does not duplicate) when the same project + kind is returned twice', () => {
    const { actions, getCandidates } = setup();

    actions.handlePersistProjectKnowledgeReturn(basePayload);
    actions.handlePersistProjectKnowledgeReturn({ ...basePayload, summary: '更新后的摘要。' });

    expect(getCandidates()).toHaveLength(1);
    expect(getCandidates()[0]?.summary).toBe('更新后的摘要。');
  });

  it('actually reaches the backend api when online', async () => {
    const auditEvents: AuditEvent[] = [];
    const upserts: Array<{ table: string; id?: string }> = [];
    const pending: Array<Promise<unknown>> = [];
    let candidates: KnowledgeCandidate[] = [];

    const fakeApi = {
      upsertResource: vi.fn(async (table: string, row: unknown, id?: string) => {
        upserts.push({ table, id });
        return row;
      }),
    } as unknown as BackendResourceMutationApi;

    const actions = createProjectKnowledgeReturnActions({
      addAuditEvent: (event) => auditEvents.push(event),
      channelActor,
      persistBackendResourceMutation: (mutation) => {
        pending.push(mutation(fakeApi));
      },
      setKnowledgeCandidates: (updater) => {
        candidates =
          typeof updater === 'function'
            ? (updater as (current: KnowledgeCandidate[]) => KnowledgeCandidate[])(candidates)
            : updater;
      },
    });

    actions.handlePersistProjectKnowledgeReturn({ ...basePayload, kind: 'learning_archive' });
    await Promise.all(pending);

    expect(upserts.map((entry) => entry.table)).toEqual(['knowledge_candidates', 'audit_events']);
    expect(auditEvents[0]?.action).toBe('knowledge.learning_archived');
  });
});
