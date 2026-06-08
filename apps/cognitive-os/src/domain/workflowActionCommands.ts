import { transitionActionItem } from './selectors';
import {
  compactAuditIdPart,
  highRiskApprovalLevels,
  uniqueStrings,
  upsertById,
  workflowTemplateRegistry,
  type WorkflowCommandResult,
  type WorkflowTemplateId,
} from './workflowCommandTypes';
import { createIdeaKnowledgeCandidate } from './workflowIdeaCommandHelpers';
import {
  createActionApprovalOutboxItem,
  createResearchPlaybookTaskAgentRunOutboxItem,
  transitionWorkflowOutboxItem,
} from './workflowOutbox';
import { buildValidationExperimentAction, type ExperimentCard } from './validationLab';
import { buildResearchPlaybookTaskAction, type ResearchPlaybookTask } from './researchPlaybooks';
import type { ActionItem, CognitiveDiff, IdeaRecord, KnowledgeCandidate } from './types';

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
    outboxItems:
      !exists && requiresApproval
        ? [
            createActionApprovalOutboxItem(action, actor, 'approve', new Date(0).toISOString(), {
              channelId: diff.channelId,
            }),
          ]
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
