import {
  approveProjectPackage,
  buildLearningLoopImpact,
  calculateReadinessScore,
  completeIdeaResearchDossier,
  reviewChannelIdeaCandidate,
  reviewChannelKnowledgePacket,
  submitProjectPackageForApproval,
  syncWorkOrderLearningEntry,
  transitionActionItem,
  transitionProductionWorkOrder,
} from './selectors';
import {
  createActionApprovalOutboxItem,
  createAgentRunOutboxItem,
  createKnowledgeCallbackReviewOutboxItem,
  createKnowledgeSyncOutboxItem,
  createLearningSyncOutboxItem,
  createProjectHandoffOutboxItem,
  createReviewKnowledgeIntakeSyncOutboxItem,
  createResearchPlaybookTaskAgentRunOutboxItem,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
} from './workflowOutbox';
import { buildValidationExperimentAction, type ExperimentCard } from './validationLab';
import {
  buildResearchArtifactQualityScorecard,
  buildResearchPlaybookTaskAction,
  type ResearchPlaybookTask,
} from './researchPlaybooks';
import type { CognitiveOsSnapshot } from './mockApi';
import {
  handleKnowledgePlatformCallback,
  toKnowledgeCallbackInteractionId,
  type KnowledgePlatformCallback,
} from './knowledgePlatformContract';
import type {
  ActionItem,
  AuditEvent,
  AgentRuntimeResearchArtifact,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelMember,
  CognitiveDiff,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  LearningLoopReview,
  Opportunity,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProjectQualityGate,
  ProductionWorkOrder,
  ProductionWorkOrderTransition,
  ReviewKnowledgeIntakePackage,
  Signal,
  WorkOrderLearningEntry,
} from './types';

export type WorkflowOpenView =
  | 'channels'
  | 'actions'
  | 'ideas'
  | 'knowledge'
  | 'review'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'jobs';

export type WorkflowEffect =
  | {
      type: 'focus_idea';
      ideaId: string;
    }
  | {
      type: 'open_view';
      view: WorkflowOpenView;
    };

export interface WorkflowCommandResult<Patch> {
  patch: Patch;
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  idempotentReplay?: boolean;
  outboxItems: WorkflowOutboxItem[];
}

const upsertById = <T extends { id: string }>(rows: T[], row: T) =>
  rows.some((item) => item.id === row.id) ? rows.map((item) => (item.id === row.id ? row : item)) : [row, ...rows];

const upsertManyById = <T extends { id: string }>(rows: T[], nextRows: T[]) =>
  nextRows.reduce((currentRows, row) => upsertById(currentRows, row), rows);

const uniqueStrings = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

export type WorkflowTemplateId = 'daily_insight' | 'delivery_callback_review' | 'opportunity_intake';

export interface WorkflowTemplateDefinition {
  description: string;
  id: WorkflowTemplateId;
  label: string;
  priority: ActionItem['priority'];
  riskLevel: ActionItem['riskLevel'];
  sourceRefs: string[];
}

export const workflowTemplateRegistry: WorkflowTemplateDefinition[] = [
  {
    description: '汇总频道讨论、信号变化和历史差异，生成需要管理员确认的每日洞察发布动作。',
    id: 'daily_insight',
    label: '每日洞察发布',
    priority: 'P1',
    riskLevel: 'L1',
    sourceRefs: ['workflow:daily-insight', 'stage:daily-summary'],
  },
  {
    description: '把已浮现的信号、讨论和文档线索转成机会接收清单，等待频道负责人判断是否进入机会流程。',
    id: 'opportunity_intake',
    label: '机会接收',
    priority: 'P1',
    riskLevel: 'L1',
    sourceRefs: ['workflow:opportunity-intake', 'stage:idea-pool'],
  },
  {
    description: '收集 DeliveryHub 或项目管理系统回调，组织交付结果、风险偏差和复盘动作确认。',
    id: 'delivery_callback_review',
    label: '交付回调复盘',
    priority: 'P0',
    riskLevel: 'L2',
    sourceRefs: ['workflow:delivery-callback-review', 'stage:post-launch-review'],
  },
];

const updateIdeaStatus = (
  ideaRows: IdeaRecord[],
  idea: IdeaRecord,
  status: IdeaRecord['status'],
) => upsertById(ideaRows, {
  ...idea,
  status,
});

const highRiskApprovalLevels = new Set<ActionItem['riskLevel']>(['L2', 'L3', 'L4']);
const compactAuditIdPart = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const createIdeaKnowledgeCandidate = (idea: IdeaRecord): KnowledgeCandidate => ({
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

const createIdeaFromApprovedDiffAction = (diff: CognitiveDiff, action: ActionItem): IdeaRecord => ({
  id: `idea-${diff.id}`,
  title: diff.title,
  status: 'Raw Idea',
  ownerName: undefined,
  summary: `${diff.suggestedAction} 来自 Daily Diff，已有 ${diff.evidenceCount} 条证据，置信度 ${Math.round(
    diff.confidence * 100,
  )}%。`,
  sourceChannelId: diff.channelId,
  relatedTopicIds: [],
  evidence: [
    {
      id: `ev-${diff.id}`,
      label: `Daily Diff：${diff.title}，证据 ${diff.evidenceCount} 条`,
      strength: diff.confidence,
    },
  ],
  assumptions: [
    {
      id: `asm-${diff.id}`,
      label: `${action.title} 可以转化为可验证的业务机会`,
      status: 'unverified',
    },
  ],
  successMetrics: ['Idea 可行性调研通过率', '相关频道反馈质量'],
  risks: ['证据来自 Daily Diff 聚合，需要 Owner 在 Idea 详情页补充反例、边界和量化影响。'],
  knowledgeLinks: [`cognitive-diff:${diff.id}`],
  productType: '运营实验型',
});

export function applyCognitiveDiffActionPromotion({
  actions,
  actor,
  diff,
}: {
  actions: ActionItem[];
  actor: string;
  diff: CognitiveDiff;
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const riskLevel: ActionItem['riskLevel'] = diff.confidence >= 0.9 || diff.evidenceCount >= 10 ? 'L2' : 'L1';
  const requiresApproval = highRiskApprovalLevels.has(riskLevel);
  const action: ActionItem = {
    id: `action-${diff.id}`,
    title: `确认 Daily Diff：${diff.title}`,
    riskLevel,
    priority: diff.type === 'Rising' || diff.type === 'Shifted' ? 'P1' : 'P2',
    status: requiresApproval ? 'NeedsHuman' : 'Suggested',
  };
  const exists = actions.some((item) => item.id === action.id);

  return {
    patch: {
      actions: exists ? actions : [action, ...actions],
    },
    auditEvent: {
      id: `audit-cognitive-diff-action-promoted-${diff.id}`,
      action: 'cognitive_diff.action_promoted',
      actor,
      targetId: action.id,
      targetType: 'ActionItem',
      summary: `${actor}将 Daily Diff 建议转入行动队列：${diff.suggestedAction}`,
      createdAt: new Date(0).toISOString(),
    },
    effects: [{ type: 'open_view', view: 'actions' }],
    idempotentReplay: exists,
    outboxItems: !exists && requiresApproval
      ? [createActionApprovalOutboxItem(action, actor, 'approve', new Date(0).toISOString(), { channelId: diff.channelId })]
      : [],
	  };
	}

export function applyWorkflowTemplateIntentQueue({
  actions,
  actor,
  channelId,
  now = new Date(0).toISOString(),
  templateId,
}: {
  actions: ActionItem[];
  actor: string;
  channelId: string;
  now?: string;
  templateId: WorkflowTemplateId;
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const template = workflowTemplateRegistry.find((item) => item.id === templateId) ?? workflowTemplateRegistry[0];
  const actionId = `action-workflow-template-${channelId}-${template.id}`;
  const sourceRefs = uniqueStrings([`channel:${channelId}`, `workflow-template:${template.id}`, ...template.sourceRefs]);
  const requiresApproval = highRiskApprovalLevels.has(template.riskLevel);
  const action: ActionItem = {
    id: actionId,
    origin: {
      channelId,
      label: template.label,
      sourceRefs,
      type: 'WorkflowTemplate',
    },
    priority: template.priority,
    riskLevel: template.riskLevel,
    status: requiresApproval ? 'NeedsHuman' : 'Suggested',
    title: `工作流模板：${template.label}`,
  };
  const exists = actions.some((item) => item.id === action.id);

  return {
    patch: {
      actions: exists ? actions : [action, ...actions],
    },
    auditEvent: {
      id: `audit-workflow-template-intent-queued-${action.id}-${compactAuditIdPart(now)}`,
      action: 'workflow_template.intent_queued',
      actor,
      createdAt: now,
      targetId: action.id,
      targetType: 'ActionItem',
      summary: `${actor}从频道模板库发起工作流意图：${template.label}`,
    },
    effects: [{ type: 'open_view', view: 'actions' }],
    idempotentReplay: exists,
    outboxItems: !exists && requiresApproval ? [createActionApprovalOutboxItem(action, actor, 'approve', now, { channelId })] : [],
  };
}

export function applyValidationExperimentActionQueue({
  actions,
  actor,
  card,
  idea,
  now = new Date(0).toISOString(),
}: {
  actions: ActionItem[];
  actor: string;
  card: ExperimentCard;
  idea: Pick<IdeaRecord, 'id' | 'sourceChannelId' | 'title'>;
  now?: string;
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const action = buildValidationExperimentAction({ card, idea });
  const exists = actions.some((item) => item.id === action.id);

  return {
    patch: {
      actions: exists ? actions : [action, ...actions],
    },
    auditEvent: {
      id: `audit-validation-experiment-action-queued-${action.id}-${compactAuditIdPart(now)}`,
      action: 'validation_experiment.action_queued',
      actor,
      targetId: action.id,
      targetType: 'ActionItem',
      summary: `${actor} 将验证实验加入行动队列：${card.title}`,
      createdAt: now,
    },
    effects: [],
    idempotentReplay: exists,
    outboxItems: [],
  };
}

export function applyResearchPlaybookTaskActionQueue({
  actions,
  actor,
  idea,
  now = new Date(0).toISOString(),
  task,
}: {
  actions: ActionItem[];
  actor: string;
  idea: Pick<IdeaRecord, 'id' | 'sourceChannelId' | 'title'>;
  now?: string;
  task: ResearchPlaybookTask;
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const action = buildResearchPlaybookTaskAction({ idea, task });
  const exists = actions.some((item) => item.id === action.id);
  const agentRunOutboxItem = createResearchPlaybookTaskAgentRunOutboxItem(action, task, now);
  const outboxItems = exists
    ? []
    : [
        ...(task.requiresHumanApproval
          ? [createActionApprovalOutboxItem(action, actor, 'approve', now, { channelId: idea.sourceChannelId })]
          : []),
        task.requiresHumanApproval
          ? transitionWorkflowOutboxItem(
              agentRunOutboxItem,
              'block',
              now,
              '等待人工审批后放行 Agent 调研任务',
              'manual_block',
            )
          : agentRunOutboxItem,
      ];

  return {
    patch: {
      actions: exists ? actions : [action, ...actions],
    },
    auditEvent: {
      id: `audit-research-playbook-task-action-queued-${action.id}-${compactAuditIdPart(now)}`,
      action: 'research_playbook_task.action_queued',
      actor,
      targetId: action.id,
      targetType: 'ActionItem',
      summary: `${actor} 将 Playbook 调研任务加入行动队列：${task.title}`,
      createdAt: now,
    },
    effects: [],
    idempotentReplay: exists,
    outboxItems,
  };
}

export function applyApprovedActionIdeaPromotion({
  action,
  actions,
  actor,
  diff,
  ideaRows,
  knowledgeCandidates,
}: {
  action: ActionItem;
  actions: ActionItem[];
  actor: string;
  diff: CognitiveDiff;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}): WorkflowCommandResult<{
  actions: ActionItem[];
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}> {
  if (action.id !== `action-${diff.id}`) {
    throw new Error('Action does not belong to the provided Daily Diff.');
  }

  if (action.status !== 'Approved' && action.status !== 'Completed') {
    throw new Error('Only approved Daily Diff actions can be promoted to Idea.');
  }

  const idea = createIdeaFromApprovedDiffAction(diff, action);
  const completedAction: ActionItem = {
    ...action,
    status: 'Completed',
  };
  const ideaExists = ideaRows.some((item) => item.id === idea.id);
  const knowledgeCandidate = createIdeaKnowledgeCandidate(idea);

  return {
    patch: {
      actions: actions.map((item) => (item.id === action.id ? completedAction : item)),
      ideaRows: upsertById(ideaRows, idea),
      knowledgeCandidates: upsertById(knowledgeCandidates, knowledgeCandidate),
    },
    auditEvent: {
      id: `audit-cognitive-diff-idea-created-${diff.id}`,
      action: 'cognitive_diff.idea_created',
      actor,
      targetId: idea.id,
      targetType: 'IdeaRecord',
      summary: `${actor}将已批准的 Daily Diff 行动升级为 Idea：${idea.title}`,
      createdAt: new Date(0).toISOString(),
    },
    effects: [
      { type: 'focus_idea', ideaId: idea.id },
      { type: 'open_view', view: 'ideas' },
    ],
    idempotentReplay: ideaExists,
    outboxItems: [],
  };
}

export function applyActionDecision({
  action,
  actions,
  actor,
  channelId,
  decision,
}: {
  action: ActionItem;
  actions: ActionItem[];
  actor: string;
  channelId?: string;
  decision: 'approve' | 'reject';
}): WorkflowCommandResult<{
  actions: ActionItem[];
}> {
  const result = transitionActionItem(action, decision, actor);
  const requiresApprovalRecord = highRiskApprovalLevels.has(action.riskLevel);

  return {
    patch: {
      actions: actions.map((item) => (item.id === action.id ? result.item : item)),
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'actions' }],
    outboxItems: requiresApprovalRecord ? [createActionApprovalOutboxItem(action, actor, decision, undefined, { channelId })] : [],
  };
}

export function applyChannelKnowledgePacketReview({
  actor,
  channelKnowledgePacketStatuses,
  decision,
  packet,
}: {
  actor: string;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  decision: 'approve' | 'reject';
  packet: ChannelKnowledgePacket;
}): WorkflowCommandResult<{
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
}> {
  const result = reviewChannelKnowledgePacket(packet, decision, actor);

  return {
    patch: {
      channelKnowledgePacketStatuses: {
        ...channelKnowledgePacketStatuses,
        [result.item.id]: result.item.reviewStatus,
      },
    },
    auditEvent: result.auditEvent,
    effects: result.item.reviewStatus === 'approved_for_sync' ? [{ type: 'open_view', view: 'knowledge' }] : [],
    outboxItems: result.item.reviewStatus === 'approved_for_sync' ? [createKnowledgeSyncOutboxItem(result.item)] : [],
  };
}

export function applyChannelIdeaCandidateReview({
  actor,
  candidate,
  channelIdeaCandidateStatuses,
  decision,
  ideaRows,
  knowledgeCandidates,
}: {
  actor: string;
  candidate: ChannelIdeaCandidate;
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  decision: 'accept' | 'reject';
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}): WorkflowCommandResult<{
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}> {
  const result = reviewChannelIdeaCandidate(candidate, decision, actor);
  const channelIdeaCandidateStatusPatch = {
    ...channelIdeaCandidateStatuses,
    [result.item.id]: result.item.reviewStatus,
  };

  if (decision === 'reject') {
    return {
      patch: {
        channelIdeaCandidateStatuses: channelIdeaCandidateStatusPatch,
        ideaRows,
        knowledgeCandidates,
      },
      auditEvent: result.auditEvent,
      effects: [],
      outboxItems: [],
    };
  }

  const knowledgeCandidate = createIdeaKnowledgeCandidate(result.item.idea);

  return {
    patch: {
      channelIdeaCandidateStatuses: channelIdeaCandidateStatusPatch,
      ideaRows: upsertById(ideaRows, result.item.idea),
      knowledgeCandidates: upsertById(knowledgeCandidates, knowledgeCandidate),
    },
    auditEvent: result.auditEvent,
    effects: [
      { type: 'focus_idea', ideaId: result.item.idea.id },
      { type: 'open_view', view: 'ideas' },
    ],
    outboxItems: [],
  };
}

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

export function applyProjectPackageSubmission({
  actor,
  idea,
  ideaRows,
  projectPackage,
  projectStatuses,
  qualityGate,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  projectPackage: ProjectInitiationPackage;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  qualityGate: ProjectQualityGate;
}): WorkflowCommandResult<{
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  ideaRows: IdeaRecord[];
}> {
  const result = submitProjectPackageForApproval(projectPackage, qualityGate, actor);
  const submitted = result.item.status === 'pending_approval';

  return {
    patch: {
      projectStatuses: {
        ...projectStatuses,
        [projectPackage.ideaId]: result.item.status,
      },
      ideaRows: submitted ? updateIdeaStatus(ideaRows, idea, 'Project Draft Created') : upsertById(ideaRows, idea),
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'package' }],
    outboxItems: [],
  };
}

export function applyProjectPackageApproval({
  actor,
  idea,
  ideaRows,
  projectPackage,
  projectStatuses,
  targetSystem,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  projectPackage: ProjectInitiationPackage;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  targetSystem: ProjectManagementTargetSystem;
}): WorkflowCommandResult<{
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  ideaRows: IdeaRecord[];
}> {
  const result = approveProjectPackage(projectPackage, actor);
  const approved = result.item.status === 'approved';

  return {
    patch: {
      projectStatuses: {
        ...projectStatuses,
        [projectPackage.ideaId]: result.item.status,
      },
      ideaRows: approved ? updateIdeaStatus(ideaRows, idea, 'Approved Project') : upsertById(ideaRows, idea),
    },
    auditEvent: result.auditEvent,
    effects: approved ? [{ type: 'open_view', view: 'pipeline' }] : [],
    outboxItems: approved ? [createProjectHandoffOutboxItem(result.item, targetSystem)] : [],
  };
}

export function applyProductionWorkOrderTransition({
  actor,
  transition,
  workOrder,
  workOrderOverrides,
}: {
  actor: string;
  transition: ProductionWorkOrderTransition;
  workOrder: ProductionWorkOrder;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}): WorkflowCommandResult<{
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}> {
  const result = transitionProductionWorkOrder(workOrder, transition, actor);
  const started = workOrder.status === 'ready' && result.item.status === 'running';

  return {
    patch: {
      workOrderOverrides: {
        ...workOrderOverrides,
        [workOrder.id]: result.item,
      },
    },
    auditEvent: result.auditEvent,
    effects: [],
    outboxItems: started ? [createAgentRunOutboxItem(result.item)] : [],
  };
}

export function applyWorkOrderLearningSync({
  actor,
  learningEntry,
  learningEntryOverrides,
}: {
  actor: string;
  learningEntry: WorkOrderLearningEntry;
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
}): WorkflowCommandResult<{
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
}> {
  const result = syncWorkOrderLearningEntry(learningEntry, actor);

  return {
    patch: {
      learningEntryOverrides: {
        ...learningEntryOverrides,
        [learningEntry.id]: result.item,
      },
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'knowledge' }],
    outboxItems: [createLearningSyncOutboxItem(result.item)],
  };
}

const buildReviewKnowledgeIntakeInteractionId = (intakePackageId: string) =>
  `knowledge-interaction-review-intake-${compactAuditIdPart(intakePackageId)}`;

const buildReviewKnowledgeIntakeSourceRefs = (intakePackage: ReviewKnowledgeIntakePackage) =>
  uniqueStrings([
    `review-knowledge-intake:${intakePackage.id}`,
    `review-session:${intakePackage.sourceReviewSessionId}`,
    ...intakePackage.artifacts.map((artifact) => `review-artifact:${artifact.id}`),
    ...intakePackage.artifacts.flatMap((artifact) => artifact.sourceRefs),
  ]);

export function applyReviewKnowledgeIntakeSync({
  actor,
  channelId,
  knowledgeIntakePackage,
  knowledgeInteractionRecords,
  now = new Date(0).toISOString(),
  opportunityId,
}: {
  actor: string;
  channelId?: string;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  now?: string;
  opportunityId?: string;
}): WorkflowCommandResult<{
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
}> {
  const interactionId = buildReviewKnowledgeIntakeInteractionId(knowledgeIntakePackage.id);
  const existingInteraction = knowledgeInteractionRecords.find((record) => record.id === interactionId);

  if (existingInteraction) {
    return {
      patch: {
        knowledgeInteractionRecords,
      },
      auditEvent: {
        id: `audit-review-knowledge-intake-sync-replay-${compactAuditIdPart(knowledgeIntakePackage.id)}`,
        action: 'review_knowledge_intake.sync_requested',
        actor,
        targetId: existingInteraction.id,
        targetType: 'KnowledgeInteractionRecord',
        summary: `${actor}重复提交复盘知识包同步请求，已按幂等规则复用既有记录：${knowledgeIntakePackage.id}`,
        createdAt: now,
      },
      effects: [{ type: 'open_view', view: 'knowledge' }],
      idempotentReplay: true,
      outboxItems: [],
    };
  }

  const interactionRecord: KnowledgeInteractionRecord = {
    id: interactionId,
    direction: 'cognitive_os_to_knowledge',
    status: 'proposed',
    summary: `复盘知识包 ${knowledgeIntakePackage.id} 待同步到 ${knowledgeIntakePackage.targetKnowledgeBase}：${knowledgeIntakePackage.artifacts.length} 条素材，${knowledgeIntakePackage.ontologyUpdates.length} 条本体更新。`,
    channelId,
    opportunityId,
    knowledgeBaseRef: knowledgeIntakePackage.targetKnowledgeBase,
    ontologyRefs: knowledgeIntakePackage.ontologyUpdates,
    sourceRefs: buildReviewKnowledgeIntakeSourceRefs(knowledgeIntakePackage),
    createdAt: now,
    updatedAt: now,
  };

  return {
    patch: {
      knowledgeInteractionRecords: upsertById(knowledgeInteractionRecords, interactionRecord),
    },
    auditEvent: {
      id: `audit-review-knowledge-intake-sync-${compactAuditIdPart(knowledgeIntakePackage.id)}`,
      action: 'review_knowledge_intake.sync_requested',
      actor,
      targetId: interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
      summary: `${actor}提交复盘知识包到知识平台：${knowledgeIntakePackage.id}`,
      createdAt: now,
    },
    effects: [{ type: 'open_view', view: 'knowledge' }],
    outboxItems: [createReviewKnowledgeIntakeSyncOutboxItem(interactionRecord, knowledgeIntakePackage, now)],
  };
}

export function applyKnowledgePlatformCallback({
  actor,
  callback,
  knowledgeInteractionRecords,
  opportunityRows,
  signalRows,
  snapshot,
}: {
  actor: string;
  callback: KnowledgePlatformCallback;
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
  snapshot: CognitiveOsSnapshot;
}): WorkflowCommandResult<{
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
}> {
  const interactionId = toKnowledgeCallbackInteractionId(callback.id);
  const existingInteraction = knowledgeInteractionRecords.find((record) => record.id === interactionId);

  if (existingInteraction) {
    return {
      patch: {
        knowledgeInteractionRecords,
        opportunityRows,
        signalRows,
      },
      auditEvent: {
        id: `audit-knowledge-callback-replay-${callback.id}`,
        action: 'knowledge.callback_received',
        actor,
        targetId: existingInteraction.id,
        targetType: 'KnowledgeInteractionRecord',
        summary: `${actor}重复接收知识平台回调：${callback.kind}，已按幂等规则复用既有记录`,
        createdAt: callback.occurredAt,
      },
      effects: [{ type: 'open_view', view: existingInteraction.status === 'received' ? 'actions' : 'knowledge' }],
      idempotentReplay: true,
      outboxItems: [],
    };
  }

  const result = handleKnowledgePlatformCallback(callback, snapshot);
  const signalIds = result.signals.map((signal) => signal.id);
  const opportunityRowsWithInteraction = result.interactionRecord.opportunityId
    ? opportunityRows.map((opportunity) =>
        opportunity.id === result.interactionRecord.opportunityId
          ? {
              ...opportunity,
              evidenceRefs: uniqueStrings([...opportunity.evidenceRefs, ...result.interactionRecord.sourceRefs]),
              knowledgeInteractionIds: uniqueStrings([
                ...opportunity.knowledgeInteractionIds,
                result.interactionRecord.id,
              ]),
              ontologyRefs: uniqueStrings([...opportunity.ontologyRefs, ...result.interactionRecord.ontologyRefs]),
              signalIds: uniqueStrings([...opportunity.signalIds, ...signalIds]),
              updatedAt: result.interactionRecord.updatedAt,
            }
          : opportunity,
      )
    : opportunityRows;

  return {
    patch: {
      knowledgeInteractionRecords: upsertById(knowledgeInteractionRecords, result.interactionRecord),
      opportunityRows: opportunityRowsWithInteraction,
      signalRows: upsertManyById(signalRows, result.signals),
    },
    auditEvent: {
      id: `audit-knowledge-callback-${callback.id}`,
      action: 'knowledge.callback_received',
      actor,
      targetId: result.interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
      summary: `${actor}接收知识平台回调：${callback.kind}，生成 ${result.signals.length} 条信号`,
      createdAt: callback.occurredAt,
    },
    effects: [{ type: 'open_view', view: result.blockers.length > 0 ? 'actions' : 'knowledge' }],
    outboxItems:
      result.blockers.length > 0
        ? result.signals.map((signal) =>
            createKnowledgeCallbackReviewOutboxItem(result.interactionRecord, signal, callback.occurredAt),
          )
        : [],
  };
}

export function applyLearningLoopImpact({
  actor,
  idea,
  ideaRows,
  opportunity,
  opportunityRows,
  review,
  signalRows,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  opportunity?: Opportunity;
  opportunityRows: Opportunity[];
  review: LearningLoopReview;
  signalRows: Signal[];
}): WorkflowCommandResult<{
  ideaRows: IdeaRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
}> {
  const impact = buildLearningLoopImpact(review, idea, opportunity);

  return {
    patch: {
      ideaRows: upsertById(ideaRows, impact.idea),
      opportunityRows: impact.opportunity ? upsertById(opportunityRows, impact.opportunity) : opportunityRows,
      signalRows: upsertManyById(signalRows, impact.signals),
    },
    auditEvent: {
      id: `audit-learning-impact-${review.id}`,
      action: 'learning.impact_applied',
      actor,
      targetId: review.id,
      targetType: 'LearningLoopReview',
      summary: `${actor}应用复盘影响：生成 ${impact.signals.length} 条复盘信号，更新${
        impact.opportunity ? '关联 Opportunity' : 'Idea 状态'
      }`,
      createdAt: new Date(0).toISOString(),
    },
    effects: [{ type: 'open_view', view: 'review' }],
    outboxItems: [],
  };
}
