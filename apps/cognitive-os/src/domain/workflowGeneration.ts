import type {
  ChannelWorkflowDraft,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowStepDetail,
  ChannelWorkflowStepDetailType,
  RiskLevel,
} from './types';
import { uniqueStrings } from './workflowCommandTypes';

export type WorkflowGenerationValidationSeverity = 'error' | 'warning';

export interface WorkflowGenerationModelOutput {
  id: string;
  modelRunId: string;
  prompt: string;
  schedule?: ChannelWorkflowScheduleConfig;
  sourceRefs: string[];
  stepDetails?: ChannelWorkflowStepDetail[];
  steps: string[];
  title: string;
  trigger: string;
}

export interface WorkflowGenerationCandidate {
  id: string;
  modelRunId: string;
  prompt: string;
  schedule?: ChannelWorkflowScheduleConfig;
  sourceRefs: string[];
  stepDetails?: ChannelWorkflowStepDetail[];
  steps: string[];
  title: string;
  trigger: string;
}

export interface WorkflowGenerationValidationIssue {
  code:
    | 'empty_prompt'
    | 'empty_steps'
    | 'invalid_step_type'
    | 'missing_required_checkpoint'
    | 'missing_source_refs'
    | 'unsupported_trigger';
  message: string;
  severity: WorkflowGenerationValidationSeverity;
  stepId?: string;
}

export interface WorkflowGenerationRiskSummary {
  hasAgentSteps: boolean;
  hasExternalActions: boolean;
  highestRiskLevel: RiskLevel;
  requiresHumanReview: boolean;
}

const supportedGeneratedWorkflowTriggers = new Set([
  '从链接启动',
  'Webhook',
  'Webhook 传入',
  '按时间表',
  'List 项更新',
  '消息发布',
  '成员加入频道',
  '当有人使用表情回应',
]);

const supportedGeneratedWorkflowStepTypes = new Set<ChannelWorkflowStepDetailType>([
  'send_message',
  'collect_form',
  'update_list_item',
  'write_canvas',
  'request_approval',
  'condition_branch',
  'context_injector',
  'agent_caller',
  'human_checkpoint',
  'output_router',
  'external_action_request',
  'evaluation_collector',
]);

const riskRank: Record<RiskLevel, number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  L4: 4,
};

const normalizeSourceRefs = (sourceRefs: string[], modelRunId: string) =>
  uniqueStrings([...sourceRefs.map((sourceRef) => sourceRef.trim()).filter(Boolean), `workflow-generation:${modelRunId}`]);

export function normalizeGeneratedWorkflowCandidate(output: WorkflowGenerationModelOutput): WorkflowGenerationCandidate {
  const modelRunId = output.modelRunId.trim();
  const sourceRefs = normalizeSourceRefs(output.sourceRefs, modelRunId);
  const stepDetails = output.stepDetails?.map((step) => ({
    ...step,
    config: {
      ...step.config,
      sourceRefs: normalizeSourceRefs(step.config.sourceRefs ?? [], modelRunId),
    },
    id: step.id.trim(),
    label: step.label.trim(),
  }));

  return {
    id: output.id.trim(),
    modelRunId,
    prompt: output.prompt.trim(),
    ...(output.schedule ? { schedule: output.schedule } : {}),
    sourceRefs,
    stepDetails,
    steps: uniqueStrings(output.steps.map((step) => step.trim()).filter(Boolean)),
    title: output.title.trim(),
    trigger: output.trigger.trim(),
  };
}

export function summarizeGeneratedWorkflowRisk(candidate: WorkflowGenerationCandidate): WorkflowGenerationRiskSummary {
  const stepDetails = candidate.stepDetails ?? [];
  const highestRiskLevel =
    stepDetails
      .map((step) => step.config.riskLevel ?? 'L0')
      .sort((left, right) => riskRank[right] - riskRank[left])[0] ?? 'L0';
  const hasAgentSteps = stepDetails.some((step) => step.type === 'agent_caller' || step.type === 'context_injector');
  const hasExternalActions = stepDetails.some(
    (step) =>
      step.type === 'external_action_request' ||
      step.config.routes?.some(
        (route) => route.target === 'action_request' || route.target === 'agent_management_submission',
      ),
  );

  return {
    hasAgentSteps,
    hasExternalActions,
    highestRiskLevel,
    requiresHumanReview: hasExternalActions || riskRank[highestRiskLevel] >= riskRank.L2,
  };
}

export function validateGeneratedWorkflowCandidate(
  candidate: WorkflowGenerationCandidate,
): WorkflowGenerationValidationIssue[] {
  const issues: WorkflowGenerationValidationIssue[] = [];

  if (!candidate.prompt) {
    issues.push({ code: 'empty_prompt', message: 'Workflow generation prompt is required.', severity: 'error' });
  }

  if (!supportedGeneratedWorkflowTriggers.has(candidate.trigger)) {
    issues.push({
      code: 'unsupported_trigger',
      message: `Unsupported trigger: ${candidate.trigger}`,
      severity: 'error',
    });
  }

  if (candidate.steps.length === 0) {
    issues.push({ code: 'empty_steps', message: 'Generated workflow requires at least one step.', severity: 'error' });
  }

  if (candidate.sourceRefs.length === 0) {
    issues.push({
      code: 'missing_source_refs',
      message: 'Generated workflow must preserve source refs.',
      severity: 'error',
    });
  }

  for (const step of candidate.stepDetails ?? []) {
    if (!supportedGeneratedWorkflowStepTypes.has(step.type)) {
      issues.push({
        code: 'invalid_step_type',
        message: `Unsupported generated step type: ${step.type}`,
        severity: 'error',
        stepId: step.id,
      });
    }

    if (
      step.type === 'external_action_request' &&
      step.config.humanCheckpointRequired &&
      !(candidate.stepDetails ?? []).some((candidateStep) => candidateStep.type === 'human_checkpoint')
    ) {
      issues.push({
        code: 'missing_required_checkpoint',
        message: 'External action steps generated by a model require a human checkpoint step.',
        severity: 'error',
        stepId: step.id,
      });
    }
  }

  return issues;
}

export function toWorkflowDraftSaveInput(
  candidate: WorkflowGenerationCandidate,
): Pick<ChannelWorkflowDraft, 'schedule' | 'stepDetails' | 'steps' | 'title' | 'trigger'> {
  return {
    ...(candidate.schedule ? { schedule: candidate.schedule } : {}),
    stepDetails: candidate.stepDetails,
    steps: candidate.steps,
    title: candidate.title,
    trigger: candidate.trigger,
  };
}
