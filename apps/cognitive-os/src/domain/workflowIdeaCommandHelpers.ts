import { calculateReadinessScore } from './selectors';
import { upsertById } from './workflowCommandTypes';
import type { IdeaRecord, KnowledgeCandidate } from './types';

export const updateIdeaStatus = (
  ideaRows: IdeaRecord[],
  idea: IdeaRecord,
  status: IdeaRecord['status'],
) =>
  upsertById(ideaRows, {
    ...idea,
    status,
  });

export const createIdeaKnowledgeCandidate = (idea: IdeaRecord): KnowledgeCandidate => ({
  id: `kc-${idea.id}`,
  type: 'IdeaRecord',
  title: idea.title,
  summary: idea.summary,
  sourceChannelId: idea.sourceChannelId,
  evidenceIds: idea.evidence.map((evidence) => evidence.id),
  confidence: calculateReadinessScore(idea).overall / 100,
  sensitivity: 'internal',
  reviewStatus: 'pending_human_review',
  targetZone: '候选区',
});
