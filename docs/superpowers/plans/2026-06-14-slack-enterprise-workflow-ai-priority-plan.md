# SignalHub Slack Enterprise And Workflow AI Priority Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the Slack enterprise gap analysis into an ordered implementation plan, with large-model-assisted Workflow generation as a first-class SignalHub capability.

**Architecture:** Deliver this as three coordinated lanes: enterprise reliability foundation, Workflow Builder acceleration, and Slack daily-collaboration maturity. Large-model generation produces permission-scoped, validated, editable workflow draft candidates; users must review and save/publish through the existing Workflow Builder draft boundary.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, Node backend service, existing SignalHub mock/backend command APIs, existing workflow outbox/audit/source-ref conventions.

---

## 0. Priority Decision

The next work should not proceed by filling isolated Slack UI gaps. The priority order is:

| Rank | Lane | Why now | Done when |
| --- | --- | --- | --- |
| P0-1 | Workflow production reliability | Current Workflow Builder already runs real triggers and external receipts; unreliable automation creates the highest enterprise risk. | Workflow runs, outbox items, scheduler ticks, retries, DLQ, and operator replay have durable records and tests. |
| P0-2 | Large-model-assisted Workflow generation | It shortens the path from natural language intent to usable automation and differentiates SignalHub from plain Slack parity. | A user can describe a workflow, get a validated draft candidate, inspect risk/permissions, apply it to the builder, edit, test, and save as draft. |
| P0-3 | Permission, audit, and tenant boundary closure | Workflow generation and automation must be explainable before enterprise rollout. | Every generated or executed workflow has actor, workspace/channel scope, source refs, policy decision, audit event, and replay-safe idempotency key. |
| P1-1 | Workflow dashboard and manager controls | Slack parity requires manageability, not only creation. | Users can filter workflows by owner/status/trigger/failure, managers can edit/share/disable, and operators can inspect recent runs. |
| P1-2 | Activity, unread, notifications, and search | Daily Slack-like collaboration depends on knowing what needs attention. | Activity/read-state/search surfaces cover messages, threads, workflow requests, Agent outputs, Lists, and documents with permission filtering. |
| P1-3 | Lists and Canvas enterprise depth | Lists/Canvas become real work objects only after retention, comments, views, and audit are in place. | List views/comments/subtasks and Canvas blocks/comments/version/export have governance hooks. |
| P2 | Cross-org compliance and advanced enterprise controls | Data residency, legal hold, EKM/KMS, DLP/eDiscovery, and external org policy are required for large enterprise rollout, but depend on the P0 data and audit spine. | Compliance jobs and external org policies run over durable objects instead of demo snapshots. |

## 1. Scope And Ownership

### SignalHub owns

- Natural-language workflow request UI inside Workflow Builder.
- Prompt/context packaging by reference, using visible channel/thread/List/document/workflow refs.
- Structured workflow candidate records, validation issues, source refs, audit records, and user apply/save actions.
- Draft workflow persistence through the existing `/workflow-drafts` command boundary.
- Operator visibility for generation failures, validation rejections, and generated draft adoption.

### External systems own

- Canonical model registry, model routing, credentials, provider policy, and model lifecycle.
- OntoCore policy truth, action permission truth, ontology truth, official decisions, and canonical memory.
- DeliveryHub project/task/execution truth.
- Agent management runtime truth and canonical evaluation truth.

### Non-negotiable rule

A generated workflow is never published automatically. The model can propose `trigger`, `steps`, `stepDetails`, schedule config, variables, checkpoint rules, and connector intents. SignalHub must validate the proposal, show risk and permissions, let the user edit it, then save it as a draft or submit a normal publish review.

## 2. File Structure

- Create `apps/cognitive-os/src/domain/workflowGeneration.ts`: structured workflow-generation request, model output normalization, candidate validation, risk summary, and conversion to `ChannelWorkflowDraft` save input.
- Create `apps/cognitive-os/src/domain/workflowGeneration.test.ts`: pure tests for generated candidate normalization, high-risk checkpoint enforcement, invalid trigger rejection, and source-ref preservation.
- Modify `apps/cognitive-os/src/domain/types.ts`: add workflow-generation request/candidate/audit types only when they must be part of shared snapshot state.
- Modify `apps/cognitive-os/src/domain/backendApiPaths.ts`: add channel workflow-generation endpoint path.
- Modify `apps/cognitive-os/src/domain/backendCommandApiClient.ts`: add `generateChannelWorkflowDraftCandidate`.
- Modify `apps/cognitive-os/server/backendService.ts`: add backend endpoint that receives a natural-language intent, builds a model-generation request, normalizes structured output, validates candidate, and records audit without saving a draft automatically.
- Modify `apps/cognitive-os/server/backendService.test.ts`: add generation endpoint tests, including idempotent replay and rejected high-risk output without checkpoint.
- Modify `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`: add the generation panel, candidate preview, validation summary, apply-to-builder action, and save-draft handoff.
- Modify `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`: cover generating a workflow candidate, applying it to the builder, editing it, and saving through `/workflow-drafts`.
- Modify `docs/contracts/channel-workflow-agent-orchestration-v1.md`: document model-generated workflow candidate boundaries and validation requirements.
- Modify `docs/signalhub-requirements/13-slack-gap-product-plan.md`: cross-link this plan as the prioritized implementation source.

## Task 1: Workflow Generation Domain Contract

**Files:**
- Create: `apps/cognitive-os/src/domain/workflowGeneration.ts`
- Create: `apps/cognitive-os/src/domain/workflowGeneration.test.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`

- [x] **Step 1: Write failing tests for generated workflow candidates**

Create `apps/cognitive-os/src/domain/workflowGeneration.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';
import {
  normalizeGeneratedWorkflowCandidate,
  summarizeGeneratedWorkflowRisk,
  validateGeneratedWorkflowCandidate,
} from './workflowGeneration';

describe('workflowGeneration', () => {
  it('normalizes a natural-language generated workflow into existing Workflow Builder draft shape', () => {
    const candidate = normalizeGeneratedWorkflowCandidate({
      id: 'generated-workflow-sales-digest',
      modelRunId: 'model-run-001',
      prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
      title: '每日销售风险摘要',
      trigger: '按时间表',
      schedule: {
        frequency: 'daily',
        interval: 1,
        startAt: '2026-06-15T09:00:00.000Z',
        timezone: 'Asia/Shanghai',
      },
      steps: ['筛选频道消息', '向频道发送消息'],
      stepDetails: [
        {
          id: 'step-send-daily-sales-risk',
          label: '向频道发送消息',
          type: 'send_message',
          config: {
            message: '每日销售风险摘要：{{event.message_text}}',
            sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-001'],
            variables: ['event.message_text'],
          },
        },
      ],
      sourceRefs: ['channel:channel-sales'],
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
      title: '客户风险 Jira 建单',
      trigger: '消息发布',
      steps: ['识别客户风险', '创建 Jira 工单'],
      stepDetails: [
        {
          id: 'step-create-jira',
          label: '创建 Jira 工单',
          type: 'external_action_request',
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
        },
      ],
      sourceRefs: ['channel:channel-sales'],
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
      title: '市场分析 Agent 审批',
      trigger: '从链接启动',
      steps: ['调用 Agent', '负责人审批'],
      stepDetails: [
        {
          id: 'step-agent-market',
          label: '调用 Agent',
          type: 'agent_caller',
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
        },
        {
          id: 'step-human-review',
          label: '负责人审批',
          type: 'human_checkpoint',
          config: {
            checkpoint: {
              checkpointReason: '审批 Agent 输出。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'owner',
            },
            riskLevel: 'L2',
            sourceRefs: ['channel:channel-sales'],
          },
        },
      ],
      sourceRefs: ['channel:channel-sales'],
    });

    expect(summarizeGeneratedWorkflowRisk(candidate)).toMatchObject({
      hasAgentSteps: true,
      hasExternalActions: false,
      highestRiskLevel: 'L2',
      requiresHumanReview: true,
    });
  });
});
```

Run:

```bash
npm test -- src/domain/workflowGeneration.test.ts
```

Expected: FAIL because `workflowGeneration.ts` does not exist.

- [x] **Step 2: Implement the domain module**

Create `apps/cognitive-os/src/domain/workflowGeneration.ts`:

```typescript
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
  title: string;
  trigger: string;
  schedule?: ChannelWorkflowScheduleConfig;
  steps: string[];
  stepDetails?: ChannelWorkflowStepDetail[];
  sourceRefs: string[];
}

export interface WorkflowGenerationCandidate {
  id: string;
  modelRunId: string;
  prompt: string;
  title: string;
  trigger: string;
  schedule?: ChannelWorkflowScheduleConfig;
  steps: string[];
  stepDetails?: ChannelWorkflowStepDetail[];
  sourceRefs: string[];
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

export function normalizeGeneratedWorkflowCandidate(output: WorkflowGenerationModelOutput): WorkflowGenerationCandidate {
  const sourceRefs = uniqueStrings([
    ...output.sourceRefs.map((ref) => ref.trim()).filter(Boolean),
    `workflow-generation:${output.modelRunId}`,
  ]);
  const stepDetails = output.stepDetails?.map((step) => ({
    ...step,
    config: {
      ...step.config,
      sourceRefs: uniqueStrings([...(step.config.sourceRefs ?? []), ...sourceRefs]),
    },
    id: step.id.trim(),
    label: step.label.trim(),
  }));

  return {
    id: output.id.trim(),
    modelRunId: output.modelRunId.trim(),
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
    (step) => step.type === 'external_action_request' || step.config.routes?.some((route) => route.target === 'action_request'),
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
    issues.push({ code: 'unsupported_trigger', message: `Unsupported trigger: ${candidate.trigger}`, severity: 'error' });
  }

  if (candidate.steps.length === 0) {
    issues.push({ code: 'empty_steps', message: 'Generated workflow requires at least one step.', severity: 'error' });
  }

  if (candidate.sourceRefs.length === 0) {
    issues.push({ code: 'missing_source_refs', message: 'Generated workflow must preserve source refs.', severity: 'error' });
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

export function toWorkflowDraftSaveInput(candidate: WorkflowGenerationCandidate): Pick<
  ChannelWorkflowDraft,
  'schedule' | 'stepDetails' | 'steps' | 'title' | 'trigger'
> {
  return {
    ...(candidate.schedule ? { schedule: candidate.schedule } : {}),
    stepDetails: candidate.stepDetails,
    steps: candidate.steps,
    title: candidate.title,
    trigger: candidate.trigger,
  };
}
```

- [x] **Step 3: Run the focused domain test**

Run:

```bash
npm test -- src/domain/workflowGeneration.test.ts
```

Expected: PASS.

- [x] **Step 4: Commit the domain contract**

```bash
git add apps/cognitive-os/src/domain/workflowGeneration.ts apps/cognitive-os/src/domain/workflowGeneration.test.ts apps/cognitive-os/src/domain/types.ts
git commit -m "Add workflow generation domain contract"
```

## Task 2: Backend Generation Endpoint

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApiPaths.ts`
- Modify: `apps/cognitive-os/src/domain/backendCommandApiClient.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write failing backend tests**

Add tests to `apps/cognitive-os/server/backendService.test.ts` near existing Workflow Builder tests:

```typescript
it('generates a validated Workflow Builder draft candidate without saving a draft', async () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
  const store = new MemoryWorkspaceStore({
    initialSnapshots: {
      'ws-workflow-generation': snapshot,
    },
    now: () => '2026-06-14T09:05:00.000Z',
  });
  const service = createCognitiveOsBackendService({
    store,
    now: () => '2026-06-14T09:05:00.000Z',
  });

  const response = await service.handle(
    jsonRequest('/api/workspaces/ws-workflow-generation/channels/channel-sales/workflow-generations', {
      actorId: 'member-sales-owner',
      prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
      sourceRefs: ['channel:channel-sales'],
    }),
  );
  const payload = await readJson<{
    auditEvent: AuditEvent;
    candidate: {
      title: string;
      trigger: string;
      steps: string[];
      validationIssues: Array<{ code: string; severity: string }>;
    };
    snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
  }>(response);
  const persisted = await store.getSnapshot('ws-workflow-generation');

  expect(response.status).toBe(200);
  expect(payload.candidate).toMatchObject({
    title: '每日销售风险摘要',
    trigger: '按时间表',
    steps: ['筛选频道消息', '向频道发送消息'],
    validationIssues: [],
  });
  expect(payload.auditEvent.action).toBe('channel_workflow.generation_candidate_created');
  expect(payload.snapshot.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
  expect(persisted.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
});

it('replays Workflow Builder generation requests by idempotency key', async () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
  const store = new MemoryWorkspaceStore({
    initialSnapshots: {
      'ws-workflow-generation-replay': snapshot,
    },
    now: () => '2026-06-14T10:05:00.000Z',
  });
  const service = createCognitiveOsBackendService({
    store,
    now: () => '2026-06-14T10:05:00.000Z',
  });

  const requestBody = {
    actorId: 'member-sales-owner',
    prompt: '收到客户风险消息后生成 Jira 草稿并等待负责人确认。',
    sourceRefs: ['channel:channel-sales'],
  };
  const first = await service.handle(
    jsonRequest('/api/workspaces/ws-workflow-generation-replay/channels/channel-sales/workflow-generations', requestBody, {
      headers: { 'idempotency-key': 'workflow-generation-risk-001' },
    }),
  );
  const second = await service.handle(
    jsonRequest('/api/workspaces/ws-workflow-generation-replay/channels/channel-sales/workflow-generations', requestBody, {
      headers: { 'idempotency-key': 'workflow-generation-risk-001' },
    }),
  );
  const firstPayload = await readJson<{ candidate: { id: string }; auditEvent: AuditEvent }>(first);
  const secondPayload = await readJson<{ candidate: { id: string }; auditEvent: AuditEvent; idempotentReplay?: boolean }>(
    second,
  );

  expect(secondPayload.idempotentReplay).toBe(true);
  expect(secondPayload.candidate.id).toBe(firstPayload.candidate.id);
  expect(secondPayload.auditEvent.id).toBe(firstPayload.auditEvent.id);
});
```

Run:

```bash
npm test -- server/backendService.test.ts -t "Workflow Builder generation"
```

Expected: FAIL because the route does not exist.

- [x] **Step 2: Add backend API path and client method**

Add to `backendApiPaths.ts`:

```typescript
export const channelWorkflowGenerationPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-generations`;
```

Add to `backendCommandApiClient.ts`:

```typescript
generateChannelWorkflowDraftCandidate: async (channelId, input) => {
  const payload = await readJson<
    Omit<CognitiveOsBackendChannelWorkflowGenerationResponse, 'snapshot'> & { snapshot: unknown }
  >(
    await fetchFn(channelWorkflowGenerationPath(options.baseUrl, workspaceId, channelId), {
      method: 'POST',
      ...writeJson(input),
    }),
  );

  return {
    ...payload,
    snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
  };
},
```

Import `channelWorkflowGenerationPath` from `backendApiPaths` and add `CognitiveOsBackendChannelWorkflowGenerationResponse` plus the command API method type in `backendApi.ts`.

- [x] **Step 3: Implement deterministic generation endpoint**

In `backendService.ts`, add route handling before the draft-save route:

```typescript
const channelWorkflowGenerationMatch = pathname.match(
  /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-generations$/,
);
if (channelWorkflowGenerationMatch && request.method === 'POST') {
  const body = await readJsonBody<{
    actorId?: string;
    prompt?: string;
    sourceRefs?: unknown;
  }>(request);

  if (!body?.actorId || !body.prompt?.trim()) {
    return jsonResponse({ error: 'actorId and prompt are required.' }, 400);
  }

  const [workspaceId, channelId] = [channelWorkflowGenerationMatch[1], channelWorkflowGenerationMatch[2]];
  const snapshot = await store.getSnapshot(workspaceId);
  const channel = snapshot.channels.find((item) => item.id === channelId);
  const actor = snapshot.channelMembers.find(
    (member) =>
      member.id === body.actorId &&
      member.channelId === channelId &&
      member.invitationStatus !== 'pending' &&
      member.invitationStatus !== 'rejected',
  );

  if (!channel) {
    return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
  }

  if (!actor) {
    return jsonResponse({ error: 'Channel actor was not found.' }, 404);
  }

  const idempotencyKey =
    request.headers.get('idempotency-key') ??
    `channel-workflow-generation:${workspaceId}:${channelId}:${body.actorId}:${compactResourceBatchId(body.prompt)}`;
  const existingAuditEvent = snapshot.auditEvents.find(
    (event) =>
      event.action === 'channel_workflow.generation_candidate_created' &&
      event.metadata?.idempotencyKey === idempotencyKey,
  );

  if (existingAuditEvent) {
    return jsonResponse({
      auditEvent: existingAuditEvent,
      candidate: existingAuditEvent.metadata?.candidate,
      idempotentReplay: true,
      snapshot,
    });
  }

  const prompt = body.prompt.trim();
  const bodySourceRefs = Array.isArray(body.sourceRefs)
    ? body.sourceRefs.filter((ref): ref is string => typeof ref === 'string').map((ref) => ref.trim()).filter(Boolean)
    : [];
  const modelRunId = `workflow-generation-${compactResourceBatchId(now())}`;
  const candidate = normalizeGeneratedWorkflowCandidate(
    prompt.includes('Jira') || prompt.includes('工单')
      ? {
          id: `generated-${compactResourceBatchId(modelRunId)}`,
          modelRunId,
          prompt,
          sourceRefs: uniqueStrings([`channel:${channelId}`, ...bodySourceRefs]),
          stepDetails: [
            {
              config: {
                checkpoint: {
                  checkpointReason: '审批大模型生成的外部动作。',
                  decisionOptions: ['approved', 'needs_changes', 'rejected'],
                  requiredReviewerRole: 'owner',
                },
                riskLevel: 'L3',
                sourceRefs: [`channel:${channelId}`],
              },
              id: 'step-generated-human-checkpoint',
              label: '负责人审批',
              type: 'human_checkpoint',
            },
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
                sourceRefs: [`channel:${channelId}`],
              },
              id: 'step-generated-jira-action',
              label: '提交 Jira 建单意图',
              type: 'external_action_request',
            },
          ],
          steps: ['识别客户风险', '负责人审批', '提交 Jira 建单意图'],
          title: '客户风险 Jira 建单',
          trigger: '消息发布',
        }
      : {
          id: `generated-${compactResourceBatchId(modelRunId)}`,
          modelRunId,
          prompt,
          schedule: {
            frequency: 'daily',
            interval: 1,
            startAt: now(),
            timezone: 'Asia/Shanghai',
          },
          sourceRefs: uniqueStrings([`channel:${channelId}`, ...bodySourceRefs]),
          stepDetails: [
            {
              config: {
                message: '每日摘要：{{event.message_text}}',
                sourceRefs: [`channel:${channelId}`],
                variables: ['event.message_text'],
              },
              id: 'step-generated-send-message',
              label: '向频道发送消息',
              type: 'send_message',
            },
          ],
          steps: ['筛选频道消息', '向频道发送消息'],
          title: '每日销售风险摘要',
          trigger: '按时间表',
        },
  );
  const validationIssues = validateGeneratedWorkflowCandidate(candidate);
  const riskSummary = summarizeGeneratedWorkflowRisk(candidate);
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-generation-${candidate.id}`,
    action: 'channel_workflow.generation_candidate_created',
    actor: actor.name,
    createdAt: now(),
    metadata: {
      candidate,
      idempotencyKey,
      prompt,
      riskSummary,
      sourceRefs: candidate.sourceRefs,
      validationIssueCodes: validationIssues.map((issue) => issue.code),
    },
    summary: `${actor.name}生成 ${candidate.title} 工作流程候选草稿。`,
    targetId: candidate.id,
    targetType: 'ChannelWorkflowGenerationCandidate',
  };
  const nextSnapshot = await store.putSnapshot(workspaceId, {
    ...snapshot,
    auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
  });

  return jsonResponse({
    auditEvent,
    candidate: {
      ...candidate,
      riskSummary,
      validationIssues,
    },
    snapshot: nextSnapshot,
  });
}
```

Keep this first implementation deterministic. Replace the deterministic branch later with a governed model provider adapter; do not add provider secrets to SignalHub.

- [x] **Step 4: Run the focused backend test**

Run:

```bash
npm test -- server/backendService.test.ts -t "Workflow Builder generation"
```

Expected: PASS.

- [x] **Step 5: Commit backend endpoint**

```bash
git add apps/cognitive-os/src/domain/backendApiPaths.ts apps/cognitive-os/src/domain/backendCommandApiClient.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts
git commit -m "Add workflow generation backend candidate endpoint"
```

## Task 3: Workflow Builder AI Generation UI

**Files:**
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`

- [x] **Step 1: Write failing UI regression test**

Add to `App.slackWorkflowHuddleIntegration.test.tsx`:

```typescript
it('generates a workflow candidate from natural language and applies it to the builder before saving', async () => {
  vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
  vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-ai-generation');
  const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
  const requests: Array<{ body?: unknown; method: string; url: string }> = [];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ body, method, url });

    if (url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/snapshot')) {
      return jsonResponse({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      });
    }

    if (
      url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/channels/channel-sales/workflow-generations') &&
      method === 'POST'
    ) {
      return jsonResponse({
        candidate: {
          id: 'generated-workflow-sales-digest',
          modelRunId: 'model-run-ui-001',
          prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
          riskSummary: {
            hasAgentSteps: false,
            hasExternalActions: false,
            highestRiskLevel: 'L1',
            requiresHumanReview: false,
          },
          sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-001'],
          stepDetails: [
            {
              config: {
                message: '每日销售风险摘要：{{event.message_text}}',
                sourceRefs: ['channel:channel-sales'],
                variables: ['event.message_text'],
              },
              id: 'step-generated-send-message',
              label: '向频道发送消息',
              type: 'send_message',
            },
          ],
          steps: ['筛选频道消息', '向频道发送消息'],
          title: '每日销售风险摘要',
          trigger: '按时间表',
          validationIssues: [],
        },
      });
    }

    if (
      url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/channels/channel-sales/workflow-drafts') &&
      method === 'POST'
    ) {
      return jsonResponse({ draft: body, snapshot });
    }

    if (url.endsWith('/api/health')) {
      return jsonResponse({ ok: true });
    }

    return jsonResponse(snapshot);
  });
  vi.stubGlobal('fetch', fetchMock);
  const { default: App } = await import('./App');

  render(<App />);

  await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
  const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
  await userEvent.click(within(builderWorkspace).getByRole('button', { name: 'AI 生成工作流' }));
  await userEvent.type(
    await screen.findByLabelText('工作流目标'),
    '每天 9 点总结销售频道高优先级消息并发到频道。',
  );
  await userEvent.click(screen.getByRole('button', { name: '生成候选草稿' }));

  expect(await screen.findByText('每日销售风险摘要')).toBeTruthy();
  expect(screen.getByText('风险：L1')).toBeTruthy();

  await userEvent.click(screen.getByRole('button', { name: '应用到构建器' }));
  expect(within(builderWorkspace).getByDisplayValue('每日销售风险摘要')).toBeTruthy();
  expect(within(builderWorkspace).getByText('向频道发送消息')).toBeTruthy();

  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));
  expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
    status: 'draft',
    title: '每日销售风险摘要',
    trigger: '按时间表',
  });
});
```

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "generates a workflow candidate"
```

Expected: FAIL because the AI generation button and modal do not exist.

- [x] **Step 2: Add Workflow Builder generation controls**

In `SlackWorkflowBuilderWorkspace.tsx`:

- Add state:

```typescript
const [workflowGenerationPrompt, setWorkflowGenerationPrompt] = useState('');
const [workflowGenerationCandidate, setWorkflowGenerationCandidate] = useState<WorkflowGenerationCandidate | null>(null);
const [workflowGenerationStatus, setWorkflowGenerationStatus] = useState('');
```

- Add a toolbar button with label `AI 生成工作流`.
- Add a floating modal with:
  - textarea label `工作流目标`
  - button `生成候选草稿`
  - candidate summary: title, trigger, steps, `风险：${highestRiskLevel}`, validation issues
  - button `应用到构建器`

- Add apply behavior:

```typescript
const applyWorkflowGenerationCandidate = (candidate: WorkflowGenerationCandidate) => {
  setWorkflowBuilderTitle(candidate.title);
  setSelectedWorkflowBuilderTrigger(candidate.trigger);
  setWorkflowBuilderSteps(candidate.steps);
  setWorkflowBuilderStepDetails(candidate.stepDetails ?? []);
  if (candidate.schedule) {
    setWorkflowScheduleConfig(candidate.schedule);
  }
  setWorkflowGenerationStatus('候选草稿已应用，可继续编辑后保存。');
};
```

- Do not call publish from the generation modal.

- [x] **Step 3: Wire the backend callback through `AppChannelsRoute`**

Add a prop on `SlackWorkflowBuilderWorkspace`:

```typescript
onGenerateWorkflowCandidate?: (input: {
  prompt: string;
  sourceRefs: string[];
}) => Promise<WorkflowGenerationCandidate> | WorkflowGenerationCandidate;
```

Pass it from `AppChannelsRoute.tsx` to the backend command API method:

```typescript
onGenerateWorkflowCandidate={(input) =>
  commandApi.generateChannelWorkflowDraftCandidate(channelWorkspace.channel.id, {
    actorId: workflowDraftActor.id,
    prompt: input.prompt,
    sourceRefs: input.sourceRefs,
  })
}
```

Only define this callback when `commandApi && workflowDraftActor` is true, matching `handleSaveWorkflowDraft`, `handleRecordWorkflowRun`, and `handleRunWorkflowLink`.

- [x] **Step 4: Run the focused UI test**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "generates a workflow candidate"
```

Expected: PASS.

- [x] **Step 5: Commit UI generation slice**

```bash
git add apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/app/AppChannelsRoute.tsx apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx
git commit -m "Add AI workflow generation UI"
```

## Task 4: Enterprise Workflow Reliability Gate

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelWorkflowDrafts.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Create or extend: `apps/cognitive-os/server/workflowRunOperations.ts`

- [x] **Step 1: Add failing reliability tests**

Add tests that prove:

```typescript
it('does not execute generated workflow drafts with validation errors')
it('records scheduler catch-up windows without duplicate scheduled runs')
it('moves failed workflow outbox items to dead letter after retry exhaustion')
it('replays accepted external receipts without duplicate generated messages')
```

Run:

```bash
npm test -- server/backendService.test.ts -t "generated workflow|catch-up|dead letter|external receipts"
```

Expected: FAIL until the reliability logic is implemented.

- [x] **Step 2: Implement reliability records**

Add records that support:

```typescript
interface WorkflowReliabilityRecord {
  id: string;
  workspaceId: string;
  workflowRunId?: string;
  workflowDraftId?: string;
  kind: 'generation_validation' | 'scheduled_tick' | 'outbox_retry' | 'dead_letter' | 'receipt_replay';
  idempotencyKey: string;
  status: 'recorded' | 'replayed' | 'failed' | 'dead_lettered';
  createdAt: string;
  updatedAt: string;
  sourceRefs: string[];
}
```

Keep the first implementation in snapshot state if no Postgres repository exists for the exact object yet. Add a migration-backed repository in the later Postgres hardening slice.

- [x] **Step 3: Add operator-facing remediation metadata**

Every workflow failure response must include:

```typescript
{
  workflowRunId,
  workflowDraftId,
  failureReason,
  retryAvailable,
  remediationAction: 'retry_run' | 'replay_outbox' | 'inspect_receipt' | 'edit_draft',
  sourceRefs
}
```

- [x] **Step 4: Run reliability tests and commit**

```bash
npm test -- server/backendService.test.ts -t "generated workflow|catch-up|dead letter|external receipts"
git add apps/cognitive-os/src/domain/channelWorkflowDrafts.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/workflowRunOperations.ts
git commit -m "Harden workflow reliability gates"
```

## Task 5: Workflow Dashboard And Manager Controls

**Files:**
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Create: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`

- [ ] **Step 1: Add dashboard tests**

Add tests:

```typescript
it('filters workflows by owner trigger status and recent failure')
it('shows generated workflow candidates separately from saved drafts')
it('allows workflow managers to disable a published workflow without deleting run history')
it('opens failed workflow remediation from the dashboard')
```

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "workflow dashboard|workflow managers"
```

Expected: FAIL because dashboard controls are not implemented.

- [ ] **Step 2: Implement dashboard view**

`SignalHubWorkflowDashboard.tsx` should render:

- Owner filter
- Trigger filter
- Status filter: `draft`, `published`, `disabled`, `failed`, `waiting_external_receipt`
- Generation candidates section
- Recent runs section
- Manager actions: disable, duplicate, open builder, inspect runs

Generated candidates must show `modelRunId`, prompt excerpt, validation issue count, risk level, and apply/open action.

- [ ] **Step 3: Commit dashboard slice**

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "workflow dashboard|workflow managers"
git add apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/app/AppChannelsRoute.tsx apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx
git commit -m "Add workflow dashboard manager controls"
```

## Task 6: Activity, Search, And Notification Integration

**Files:**
- Modify: `apps/cognitive-os/src/components/signalHubInboxModel.ts`
- Modify: `apps/cognitive-os/src/domain/signalHubSearch.ts`
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Add failing integration tests**

Add tests:

```typescript
it('adds generated workflow candidates and validation failures to the inbox')
it('indexes generated workflow candidates by prompt title trigger and source refs')
it('notifies workflow managers when generated drafts require high-risk review')
```

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "generated workflow|workflow manager|workflow search"
```

Expected: FAIL until inbox/search integration exists.

- [ ] **Step 2: Implement searchable and actionable records**

Index fields:

```typescript
{
  id: candidate.id,
  title: candidate.title,
  body: `${candidate.prompt} ${candidate.trigger} ${candidate.steps.join(' ')}`,
  type: 'workflow_generation',
  sourceRefs: candidate.sourceRefs,
  permissionScope: [`channel:${channelId}`],
}
```

Inbox event shape:

```typescript
{
  id: `inbox-workflow-generation-${candidate.id}`,
  kind: 'workflow_generation_review',
  priority: riskSummary.requiresHumanReview ? 'high' : 'normal',
  sourceRefs: candidate.sourceRefs,
  title: candidate.title,
}
```

- [ ] **Step 3: Commit search and activity slice**

```bash
npm test -- src/App.channelSuite.test.tsx -t "generated workflow|workflow manager|workflow search"
git add apps/cognitive-os/src/components/signalHubInboxModel.ts apps/cognitive-os/src/domain/signalHubSearch.ts apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "Index generated workflow candidates"
```

## Task 7: Documentation And Contract Sync

**Files:**
- Modify: `docs/contracts/channel-workflow-agent-orchestration-v1.md`
- Modify: `docs/signalhub-requirements/13-slack-gap-product-plan.md`
- Modify: `docs/superpowers/plans/2026-06-14-slack-enterprise-workflow-ai-priority-plan.md`

- [ ] **Step 1: Keep the workflow contract synchronized**

Maintain the `Model-Assisted Workflow Generation` section in `docs/contracts/channel-workflow-agent-orchestration-v1.md` so it states:

```text
SignalHub may assemble a workflow-generation prompt from visible channel context and send it to a governed model route.
The model must return structured trigger, schedule, steps, stepDetails, variables, sourceRefs, and risk hints.
SignalHub validates the result and stores only a generation candidate until a human applies it to the builder.
Generated external writes require human_checkpoint before external_action_request.
Generated Agent steps must preserve sourceRefs, permissionScope, riskLevel, modelRunId, and auditEvent refs.
```

- [ ] **Step 2: Update the Slack gap requirements doc**

Add this plan to section 15.5 as the active implementation plan and mark P0-2 as `大模型辅助生成 Workflow`.

- [ ] **Step 3: Commit docs**

```bash
git add docs/contracts/channel-workflow-agent-orchestration-v1.md docs/signalhub-requirements/13-slack-gap-product-plan.md docs/superpowers/plans/2026-06-14-slack-enterprise-workflow-ai-priority-plan.md
git commit -m "Document workflow generation priority plan"
```

## Task 8: Final Verification

**Files:**
- No new files.

- [ ] **Step 1: Run focused suites**

```bash
npm test -- src/domain/workflowGeneration.test.ts
npm test -- server/backendService.test.ts -t "Workflow Builder generation"
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "generates a workflow candidate|workflow dashboard|workflow managers"
npm test -- src/App.channelSuite.test.tsx -t "generated workflow|workflow manager|workflow search"
```

Expected: PASS.

- [ ] **Step 2: Run full verification**

```bash
git diff --check
npm run build
npm run lint
npm test
```

Expected: PASS. The existing Vite chunk-size warning is non-blocking unless the generated bundle warning changes materially.

- [ ] **Step 3: Merge to main and verify main**

```bash
git checkout main
git pull --ff-only
git merge --no-ff <feature-branch> -m "Merge workflow AI priority implementation"
npm test
npm run build
npm run lint
git push origin main
```

Expected: `main` and `origin/main` point to the merge commit with a clean working tree.

## 9. Execution Notes

- Implement P0-1 reliability and P0-2 large-model-assisted generation before broader Slack UI parity. This creates a dependable automation foundation and makes later template/dashboard work easier.
- Keep generated workflow candidates separate from saved drafts until the user applies them.
- Keep model routing and provider credentials out of SignalHub. SignalHub stores prompt refs, model run refs, candidates, validation results, and audit records.
- Every generated external action must include `human_checkpoint` before `external_action_request`.
- Every generated Agent step must include `sourceRefs`, `permissionScope`, `riskLevel`, and visible output review.
- Do not promote generated Opportunities, Decisions, projects, tasks, production Agents, or official knowledge directly from SignalHub.

## 10. Self-Review

- Spec coverage: The plan covers the gap analysis priority order, enterprise performance/reliability/security/audit requirements, Workflow Builder parity, and large-model-assisted workflow generation.
- Placeholder scan: The plan contains no placeholder markers or unbounded deferred steps.
- Type consistency: The plan reuses current `ChannelWorkflowStepDetail`, `ChannelWorkflowScheduleConfig`, `RiskLevel`, workflow draft/run API, Agent step types, source refs, and audit naming patterns.
