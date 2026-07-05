import { describe, expect, it } from 'vitest';
import {
  buildProjectKnowledgeReturnResource,
  selectRetrospectiveLearningSignals,
  type ProjectKnowledgeReturnPayload,
} from './projectKnowledgeReturn';
import type { KnowledgeCandidate } from './types';

const basePayload: ProjectKnowledgeReturnPayload = {
  kind: 'knowledge_proposal',
  projectId: 'project-owned-cars',
  sourceChannelId: 'channel-project-owned-cars',
  title: '自营收车 · 知识提案',
  summary: '自营收车项目的目标、证据与结果沉淀为可复用知识。',
  evidenceRefs: ['evidence-1', 'evidence-2', 'evidence-1', '   '],
};

describe('buildProjectKnowledgeReturnResource', () => {
  it('derives a stable knowledge candidate id from the project id, not the title', () => {
    const first = buildProjectKnowledgeReturnResource(basePayload);
    const renamed = buildProjectKnowledgeReturnResource({ ...basePayload, title: '完全不同的标题' });

    expect(first.candidate.id).toBe('knowledge-candidate-retrospective-knowledge_proposal-project-owned-cars');
    expect(renamed.candidate.id).toBe(first.candidate.id);
  });

  it('maps the payload into a durable knowledge_candidate with retrospective origin', () => {
    const { candidate } = buildProjectKnowledgeReturnResource(basePayload, {
      actorName: 'PMO 张三',
      now: '2026-07-05T00:00:00.000Z',
    });

    expect(candidate).toMatchObject({
      id: 'knowledge-candidate-retrospective-knowledge_proposal-project-owned-cars',
      type: 'IdeaRecord',
      title: '自营收车 · 知识提案',
      summary: '自营收车项目的目标、证据与结果沉淀为可复用知识。',
      sourceChannelId: 'channel-project-owned-cars',
      sourceProjectId: 'project-owned-cars',
      origin: 'retrospective',
      returnKind: 'knowledge_proposal',
      sensitivity: 'internal',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    });
    // evidence refs are deduped and blanks dropped
    expect(candidate.evidenceIds).toEqual(['evidence-1', 'evidence-2']);
  });

  it('emits a knowledge.candidate_proposed audit event for a knowledge proposal', () => {
    const { auditEvent } = buildProjectKnowledgeReturnResource(basePayload, {
      actorName: 'PMO 张三',
      now: '2026-07-05T00:00:00.000Z',
    });

    expect(auditEvent).toMatchObject({
      id: 'audit-knowledge-candidate-retrospective-knowledge_proposal-project-owned-cars',
      action: 'knowledge.candidate_proposed',
      actor: 'PMO 张三',
      createdAt: '2026-07-05T00:00:00.000Z',
      targetType: 'KnowledgeCandidate',
      targetId: 'knowledge-candidate-retrospective-knowledge_proposal-project-owned-cars',
    });
    expect(auditEvent.metadata).toMatchObject({
      origin: 'retrospective',
      projectId: 'project-owned-cars',
      returnKind: 'knowledge_proposal',
      sourceChannelId: 'channel-project-owned-cars',
      evidenceCount: 2,
    });
    expect(auditEvent.sourceRefs).toEqual(['evidence-1', 'evidence-2']);
  });

  it('emits knowledge.learning_archived for a learning archive', () => {
    const { candidate, auditEvent } = buildProjectKnowledgeReturnResource({
      ...basePayload,
      kind: 'learning_archive',
    });

    expect(candidate.id).toBe('knowledge-candidate-retrospective-learning_archive-project-owned-cars');
    expect(candidate.returnKind).toBe('learning_archive');
    expect(auditEvent.action).toBe('knowledge.learning_archived');
  });

  it('emits knowledge.ontocore_return_requested for an ontocore return', () => {
    const { candidate, auditEvent } = buildProjectKnowledgeReturnResource({
      ...basePayload,
      kind: 'ontocore_return',
    });

    expect(candidate.id).toBe('knowledge-candidate-retrospective-ontocore_return-project-owned-cars');
    expect(candidate.returnKind).toBe('ontocore_return');
    expect(auditEvent.action).toBe('knowledge.ontocore_return_requested');
  });

  it('falls back to a default actor and deterministic timestamp', () => {
    const { auditEvent } = buildProjectKnowledgeReturnResource(basePayload);

    expect(auditEvent.actor.length).toBeGreaterThan(0);
    expect(auditEvent.createdAt).toBe(new Date(0).toISOString());
  });
});

describe('selectRetrospectiveLearningSignals', () => {
  const retrospectiveCandidate = buildProjectKnowledgeReturnResource(basePayload).candidate;
  const nonRetrospective: KnowledgeCandidate = {
    id: 'kc-other',
    type: 'CognitiveDiff',
    title: '其它候选',
    summary: '与复盘无关',
    sourceChannelId: 'channel-project-owned-cars',
    evidenceIds: [],
    confidence: 0.5,
    sensitivity: 'internal',
    reviewStatus: 'pending_human_review',
    targetZone: '候选区',
  };

  it('keeps only retrospective-origin candidates and maps them to learning signals', () => {
    const signals = selectRetrospectiveLearningSignals([retrospectiveCandidate, nonRetrospective]);

    expect(signals).toEqual([
      {
        projectId: 'project-owned-cars',
        title: '自营收车 · 知识提案',
        summary: '自营收车项目的目标、证据与结果沉淀为可复用知识。',
      },
    ]);
  });

  it('optionally scopes learning signals to a single source channel', () => {
    const otherChannel = buildProjectKnowledgeReturnResource({
      ...basePayload,
      projectId: 'project-b',
      sourceChannelId: 'channel-b',
    }).candidate;

    const signals = selectRetrospectiveLearningSignals([retrospectiveCandidate, otherChannel], {
      channelId: 'channel-b',
    });

    expect(signals.map((signal) => signal.projectId)).toEqual(['project-b']);
  });
});
