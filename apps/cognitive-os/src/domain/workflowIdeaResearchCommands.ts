import { completeIdeaResearchDossier } from './selectors';
import {
  compactAuditIdPart,
  uniqueStrings,
  upsertById,
  type WorkflowCommandResult,
  type WorkflowEffect,
} from './workflowCommandTypes';
import { buildResearchArtifactQualityScorecard } from './researchPlaybooks';
import type { ActionItem, AgentRuntimeResearchArtifact, ChannelMember, IdeaRecord, IdeaResearchDossier } from './types';

const ideaStatusesThatStartResearch = new Set<IdeaRecord['status']>(['Raw Idea', 'Enriched Idea']);

export function applyIdeaOwnerAssignment({
  actor,
  channelMembers,
  idea,
  ideaRows,
  ownerMemberId,
}: {
  actor: string;
  channelMembers: ChannelMember[];
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  ownerMemberId: string;
}): WorkflowCommandResult<{
  ideaRows: IdeaRecord[];
}> {
  const owner = channelMembers.find((member) => member.id === ownerMemberId);

  if (!owner || owner.kind !== 'human' || owner.channelId !== idea.sourceChannelId) {
    throw new Error('Idea owner must be a human member of the source channel.');
  }

  const nextIdea: IdeaRecord = {
    ...idea,
    ownerName: owner.name,
    status: ideaStatusesThatStartResearch.has(idea.status) ? 'Researching' : idea.status,
  };
  const idempotentReplay = idea.ownerName === owner.name && idea.status === nextIdea.status;

  return {
    patch: {
      ideaRows: upsertById(ideaRows, nextIdea),
    },
    auditEvent: {
      id: `audit-idea-owner-assigned-${idea.id}-${owner.id}`,
      action: 'idea.owner_assigned',
      actor,
      targetId: idea.id,
      targetType: 'IdeaRecord',
      summary: `${actor} 将 Idea Owner 指派给 ${owner.name}：${idea.title}`,
      createdAt: new Date(0).toISOString(),
    },
    effects: [
      { type: 'focus_idea', ideaId: idea.id },
      { type: 'open_view', view: 'ideas' },
    ],
    idempotentReplay,
    outboxItems: [],
  };
}

export function applyIdeaResearchCompletion({
  actor,
  dossier,
  idea,
  ideaResearchDossierStatuses,
  ideaRows,
}: {
  actor: string;
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  ideaRows: IdeaRecord[];
}): WorkflowCommandResult<{
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  ideaRows: IdeaRecord[];
}> {
  const result = completeIdeaResearchDossier(dossier, idea, actor);

  return {
    patch: {
      ideaResearchDossierStatuses: {
        ...ideaResearchDossierStatuses,
        [result.item.id]: result.item.status,
      },
      ideaRows: upsertById(ideaRows, result.idea),
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'package' }],
    outboxItems: [],
  };
}

const isActionableArtifactRisk = (risk: string) =>
  risk.trim().length > 0 && !risk.includes('低风险自动执行') && !risk.includes('需要人工审批后继续推进');

export function applyAgentResearchArtifactAcceptance({
  actor,
  artifact,
  idea,
  ideaRows,
  runId,
}: {
  actor: string;
  artifact: AgentRuntimeResearchArtifact;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  runId: string;
}): WorkflowCommandResult<{
  ideaRows: IdeaRecord[];
}> {
  const scorecard = buildResearchArtifactQualityScorecard(artifact);
  const effects: WorkflowEffect[] = [
    { type: 'focus_idea', ideaId: idea.id },
    { type: 'open_view', view: 'ideas' },
  ];

  if (scorecard.gate !== 'ready_for_human_review') {
    return {
      patch: {
        ideaRows,
      },
      auditEvent: {
        id: `audit-agent-research-artifact-blocked-${compactAuditIdPart(idea.id)}-${compactAuditIdPart(artifact.id)}`,
        action: 'agent_research_artifact.acceptance_blocked',
        actor,
        createdAt: new Date(0).toISOString(),
        summary: `${actor} 暂缓采纳 Agent 调研产物：${artifact.title}（${scorecard.gateLabel}：${scorecard.blockers.join('、') || '质量门未通过'}）`,
        targetId: idea.id,
        targetType: 'IdeaRecord',
      },
      effects,
      idempotentReplay: false,
      outboxItems: [],
    };
  }

  const evidenceId = `ev-agent-artifact-${artifact.id}`;
  const evidenceLabel = artifact.findings[0] ?? artifact.summary ?? artifact.title;
  const evidenceExists = idea.evidence.some((evidence) => evidence.id === evidenceId);
  const acceptedRisks = uniqueStrings(artifact.riskSignals.filter(isActionableArtifactRisk));
  const nextIdea: IdeaRecord = {
    ...idea,
    evidence: evidenceExists
      ? idea.evidence
      : [
          ...idea.evidence,
          {
            id: evidenceId,
            label: evidenceLabel,
            strength: artifact.confidence,
          },
        ],
    risks: uniqueStrings([...idea.risks, ...acceptedRisks]),
  };

  return {
    patch: {
      ideaRows: upsertById(ideaRows, nextIdea),
    },
    auditEvent: {
      id: `audit-agent-research-artifact-accepted-${compactAuditIdPart(idea.id)}-${compactAuditIdPart(artifact.id)}`,
      action: 'agent_research_artifact.accepted',
      actor,
      createdAt: new Date(0).toISOString(),
      summary: `${actor} 采纳 Agent 调研产物为 Idea 判断材料：${artifact.title}（${runId}）`,
      targetId: idea.id,
      targetType: 'IdeaRecord',
    },
    effects,
    idempotentReplay: evidenceExists && acceptedRisks.every((risk) => idea.risks.includes(risk)),
    outboxItems: [],
  };
}

export function applyAgentResearchArtifactRemediationActionQueue({
  actions,
  actor,
  artifact,
  idea,
  now = new Date(0).toISOString(),
  runId,
}: {
  actions: ActionItem[];
  actor: string;
  artifact: AgentRuntimeResearchArtifact;
  idea: Pick<IdeaRecord, 'id' | 'sourceChannelId' | 'title'>;
  now?: string;
  runId: string;
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const scorecard = buildResearchArtifactQualityScorecard(artifact);
  const compactIdeaId = compactAuditIdPart(idea.id);
  const compactArtifactId = compactAuditIdPart(artifact.id);
  const action: ActionItem = {
    id: `action-agent-artifact-quality-${compactIdeaId}-${compactArtifactId}`,
    origin: {
      artifactId: artifact.id,
      channelId: idea.sourceChannelId,
      ideaId: idea.id,
      label: `Agent 调研产物质量门：${scorecard.gateLabel}`,
      qualityGate: scorecard.gate,
      runId,
      sourceRefs: uniqueStrings([
        `idea:${idea.id}`,
        `agent-runtime-run:${runId}`,
        `agent-research-artifact:${artifact.id}`,
        ...artifact.evidenceRefs,
      ]),
      type: 'AgentArtifactQualityGate',
    },
    priority: 'P1',
    riskLevel: scorecard.gate === 'requires_counter_evidence' ? 'L2' : 'L1',
    status: 'Suggested',
    title: `补齐调研质量：${artifact.title}`,
  };
  const exists = actions.some((item) => item.id === action.id);

  return {
    patch: {
      actions: exists ? actions : [action, ...actions],
    },
    auditEvent: {
      id: `audit-agent-research-artifact-remediation-queued-${action.id}-${compactAuditIdPart(now)}`,
      action: 'agent_research_artifact.remediation_queued',
      actor,
      createdAt: now,
      summary: `${actor} 为 Agent 调研产物生成补证行动：${artifact.title}（${scorecard.gateLabel}：${scorecard.blockers.join('、') || '质量门待补齐'}）`,
      targetId: action.id,
      targetType: 'ActionItem',
    },
    effects: [{ type: 'open_view', view: 'actions' }],
    idempotentReplay: exists,
    outboxItems: [],
  };
}
