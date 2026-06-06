import type { ChannelMessage, IdeaRecord } from '../domain/types';

export type IdeaDiscussionExtractionKind = 'evidence' | 'assumption' | 'counter_evidence' | 'risk';
export type IdeaDiscussionExtractionState = Record<IdeaDiscussionExtractionKind, boolean>;

export const ideaDiscussionExtractionLabelByKind: Record<IdeaDiscussionExtractionKind, string> = {
  assumption: '假设',
  counter_evidence: '反证',
  evidence: '证据',
  risk: '风险',
};

const stripIdeaTracePrefix = (content: string) => content.replace(/^\[Idea:[^\]]+\]\s*/, '').trim();

export const normalizeSignalSourceId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '-');

export const buildIdeaDiscussionExtractionRefs = (message: ChannelMessage) => {
  const label = stripIdeaTracePrefix(message.content);
  const normalizedMessageId = normalizeSignalSourceId(message.id);

  return {
    assumptionId: `asm-${normalizedMessageId}`,
    counterEvidenceId: `ce-${normalizedMessageId}`,
    evidenceId: `ev-${normalizedMessageId}`,
    label,
    normalizedMessageId,
    riskLabel: `风险：${label}`,
  };
};

export const resolveIdeaDiscussionExtractionState = (
  idea: IdeaRecord,
  message: ChannelMessage,
): IdeaDiscussionExtractionState => {
  const refs = buildIdeaDiscussionExtractionRefs(message);

  return {
    assumption: idea.assumptions.some((assumption) => assumption.id === refs.assumptionId),
    counter_evidence: (idea.counterEvidence ?? []).some((counterEvidence) => counterEvidence.id === refs.counterEvidenceId),
    evidence: idea.evidence.some((evidence) => evidence.id === refs.evidenceId),
    risk: idea.risks.includes(refs.riskLabel),
  };
};
