import { describe, expect, it } from 'vitest';

import {
  normalizeGeneratedWorkflowCandidate,
  summarizeGeneratedWorkflowRisk,
  toWorkflowDraftSaveInput,
  validateGeneratedWorkflowCandidate,
} from './workflowGeneration';

describe('workflowGeneration', () => {
  it('normalizes a natural-language generated workflow into existing Workflow Builder draft shape', () => {
    const candidate = normalizeGeneratedWorkflowCandidate({
      id: 'generated-workflow-sales-digest',
      modelRunId: 'model-run-001',
      prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
      schedule: {
        frequency: 'daily',
        interval: 1,
        startAt: '2026-06-15T09:00:00.000Z',
        timezone: 'Asia/Shanghai',
      },
      sourceRefs: ['channel:channel-sales'],
      stepDetails: [
        {
          config: {
            message: '每日销售风险摘要：{{event.message_text}}',
            sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-001'],
            variables: ['event.message_text'],
          },
          id: 'step-send-daily-sales-risk',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售风险摘要',
      trigger: '按时间表',
    });

    expect(candidate.title).toBe('每日销售风险摘要');
    expect(candidate.trigger).toBe('按时间表');
    expect(candidate.steps).toEqual(['筛选频道消息', '向频道发送消息']);
    expect(candidate.stepDetails?.[0]?.type).toBe('send_message');
    expect(candidate.sourceRefs).toEqual(['channel:channel-sales', 'workflow-generation:model-run-001']);
  });

  it('requires a human checkpoint before generated external action steps', () => {
    const candidate = normalizeGeneratedWorkflowCandidate({
      id: 'generated-workflow-jira-create',
      modelRunId: 'model-run-002',
      prompt: '当客户风险消息出现时自动创建 Jira 工单。',
      sourceRefs: ['channel:channel-sales'],
      stepDetails: [
        {
          config: {
            externalAction: {
              operation: 'jira.issue.create',
              payloadSchemaRef: 'jira.issue.create.v1',
              receiptSchemaRef: 'jira.issue.receipt.v1',
              targetSystem: 'jira',
            },
            humanCheckpointRequired: true,
            riskLevel: 'L3',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-create-jira',
          label: '创建 Jira 工单',
          type: 'external_action_request',
        },
      ],
      steps: ['识别客户风险', '创建 Jira 工单'],
      title: '客户风险 Jira 建单',
      trigger: '消息发布',
    });

    expect(validateGeneratedWorkflowCandidate(candidate)).toContainEqual(
      expect.objectContaining({
        code: 'missing_required_checkpoint',
        severity: 'error',
        stepId: 'step-create-jira',
      }),
    );
  });

  it('summarizes generated workflow risk for user review', () => {
    const candidate = normalizeGeneratedWorkflowCandidate({
      id: 'generated-workflow-agent-review',
      modelRunId: 'model-run-003',
      prompt: '调用市场分析 Agent 并让负责人审批输出。',
      sourceRefs: ['channel:channel-sales'],
      stepDetails: [
        {
          config: {
            agent: {
              agentId: 'agent-market-analyst',
              allowedActions: ['summarize', 'draft'],
              blockedActions: ['external_write'],
              contextRefs: ['channel:channel-sales'],
              outputSchemaRef: 'workflow-agent-output.v1',
              promptTemplate: '分析当前频道上下文。',
              purpose: '市场风险分析',
              source: 'internal',
            },
            riskLevel: 'L2',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-agent-market',
          label: '调用 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            checkpoint: {
              checkpointReason: '审批 Agent 输出。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'owner',
            },
            riskLevel: 'L2',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-human-review',
          label: '负责人审批',
          type: 'human_checkpoint',
        },
      ],
      steps: ['调用 Agent', '负责人审批'],
      title: '市场分析 Agent 审批',
      trigger: '从链接启动',
    });

    expect(summarizeGeneratedWorkflowRisk(candidate)).toMatchObject({
      hasAgentSteps: true,
      hasExternalActions: false,
      highestRiskLevel: 'L2',
      requiresHumanReview: true,
    });
  });

  it('converts a validated candidate into a workflow draft save input without publishing', () => {
    const candidate = normalizeGeneratedWorkflowCandidate({
      id: 'generated-workflow-save-input',
      modelRunId: 'model-run-004',
      prompt: '从链接启动后发送说明消息。',
      sourceRefs: ['channel:channel-sales'],
      stepDetails: [
        {
          config: {
            message: '请查看工作流：{{workflow_link}}',
            sourceRefs: ['channel:channel-sales'],
            variables: ['workflow_link'],
          },
          id: 'step-send-link',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['向频道发送消息'],
      title: '链接说明消息',
      trigger: '从链接启动',
    });

    expect(toWorkflowDraftSaveInput(candidate)).toEqual({
      stepDetails: candidate.stepDetails,
      steps: ['向频道发送消息'],
      title: '链接说明消息',
      trigger: '从链接启动',
    });
  });
});
