# Channel Workflow Agent Orchestration Contract v1

Status: design contract for the next Slack parity implementation slices.

Contract version: `channel-workflow.agent-orchestration.v1`

Owner surface: SignalHub Workflow Builder and channel collaboration UI.

Slack reference:

- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)
- [Guide to Slack AI features](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack)

## 1. Goal

Finish the Slack-like Workflow Builder transformation while making Agent orchestration a first-class, auditable workflow capability.

SignalHub should feel like Slack where Slack is the reference: Workflow Builder is a standalone workspace, workflow starts from channel shortcuts, runs show an activity log, user-input steps pause the run, and risky actions wait for a human. SignalHub adds NexaOS-specific Agent orchestration, but it must stay contract driven so Agent registry, runtime, model routing, memory permissions, evaluation truth, OntoCore actions, and DeliveryHub execution do not drift into SignalHub.

## 2. System Boundary

| Area | SignalHub owns | External owner |
| --- | --- | --- |
| Workflow draft | Trigger, steps, visual builder config, source refs, channel scope, author, activity log | none |
| Workflow run | Run state, step state, form responses, checkpoint decisions, output routing receipts, audit refs | none |
| Context selection | Visible channel/thread/document/List/message refs, permission preview, context snapshot ref | OntoCore owns semantic truth and durable memory |
| Agent call surface | Agent picker, invocation draft, selected context, output card, action suggestions, feedback UI | Agent management/OntoCore owns canonical registry, runtime policy, credentials, model route, evaluation truth |
| External writes | Action intent, human confirmation, receipt display, retry/dead-letter visibility | OntoCore/DeliveryHub/connectors own accepted writes and external state |

Non-negotiable boundary: a workflow Agent node can recommend, draft, summarize, route, or submit an intent. It cannot silently create canonical Opportunities, Decisions, official knowledge, production Agents, projects, tasks, releases, incidents, or external records.

Temporary local Agent facade: before the external Agent Platform exists, SignalHub supports lightweight local Agents for penetration tests. `managed_agents` may carry local `promptTemplate`, `skillIds`, `contextPolicy`, and `memoryPolicy`; `agent_skills` stores prompt snippets; `agent_memories` stores medium/long local memory records. This is replaceable infrastructure and must not become canonical Agent lifecycle, registry, policy, or durable memory ownership.

## 3. Node Types

Existing nodes remain supported:

| Node type | Current role | v1 rule |
| --- | --- | --- |
| `send_message` | Posts a workflow message into the channel | Can interpolate variables from trigger, form, agent output, checkpoint decision, and external receipt |
| `collect_form` | Pauses for a user form response | Continues after response and exposes answer variables |
| `update_list_item` | Draft support for List writes | Must require a target List and source refs before backend execution |
| `write_canvas` | Draft support for Canvas writes | Must require user-visible preview before writing |
| `request_approval` | Draft support for human approval | Becomes the simple form of `human_checkpoint` |
| `condition_branch` | Slack-style Utilities / Add a branch step | Evaluates `Only continue if` variables during run creation and marks inactive branch labels `skipped` |

New Agent orchestration nodes:

| Node type | Purpose | Required config |
| --- | --- | --- |
| `context_injector` | Select and freeze the visible context refs available to later Agent nodes | `contextScope`, `permissionScope`, `sourceRefs`, optional `contextSnapshotId` |
| `agent_caller` | Request an Agent run through the governed runtime/outbox path | `agentRef`, `purpose`, `promptTemplate`, `contextRefs`, `allowedActions`, `riskLevel`, `outputSchemaRef` |
| `human_checkpoint` | Pause the run for approval, rejection, edits, or action selection | `checkpointReason`, `decisionOptions`, `requiredReviewerRole`, `riskLevel` |
| `output_router` | Route approved output into SignalHub-local artifacts or external action intents | `routes`, `requiresCheckpoint`, `idempotencyKeyTemplate` |
| `external_action_request` | Submit an OntoCore, DeliveryHub, connector, or agent-management intent and wait for a receipt | `targetSystem`, `operation`, `payloadSchemaRef`, `receiptSchemaRef`, `requiresCheckpoint` |
| `evaluation_collector` | Capture user feedback on the Agent run and optionally submit an improvement/recommendation proposal | `agentRunRef`, `ratingOptions`, `proposalTarget` |

## 4. Draft Step Detail Contract

`ChannelWorkflowDraft.stepDetails[]` remains the builder source of truth. v1 extends step details without changing the current shape for existing nodes.

```ts
type ChannelWorkflowAgentStepType =
  | 'context_injector'
  | 'agent_caller'
  | 'human_checkpoint'
  | 'output_router'
  | 'external_action_request'
  | 'evaluation_collector';

interface ChannelWorkflowAgentStepDetail {
  id: string;
  type: ChannelWorkflowAgentStepType;
  label: string;
  config: ChannelWorkflowAgentStepConfig;
}
```

Common fields required by every Agent orchestration node:

```ts
type RiskLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';

interface ChannelWorkflowAgentStepBaseConfig {
  sourceRefs: string[];
  permissionScope: string[];
  riskLevel: RiskLevel;
  humanCheckpointRequired: boolean;
}
```

SignalHub uses the existing `RiskLevel` scale. `L2`, `L3`, and `L4` are treated as high-risk workflow levels and must require a human checkpoint before output routing or external submission.

## 5. Context Injector

Context is passed by reference, not copied as hidden truth.

```ts
interface WorkflowContextScope {
  channelId: string;
  threadId?: string;
  canvasId?: string;
  listId?: string;
  messageIds?: string[];
  listItemIds?: string[];
  contextSnapshotId?: string;
  topicRefs?: string[];
  opportunityRefs?: string[];
  sourceRefs: string[];
  permissionScope: string[];
}
```

Rules:

- The context preview must show source system, object label, permission scope, and inclusion reason.
- The backend must reject refs outside the target workspace/channel permission boundary.
- Agent prompts receive context summaries plus refs; full source data is loaded only by the governed runtime/worker path.

## 6. Agent Caller

Agent calls go through the existing `AgentRuntimeRun` boundary and future workflow-specific task kind.

```ts
interface WorkflowAgentCallRequest {
  actorId: string;
  workflowDraftId: string;
  workflowRunId: string;
  stepId: string;
  agentRef: {
    agentId: string;
    agentVersion?: string;
    registryRef?: string;
    source: 'internal' | 'external';
  };
  purpose: string;
  promptTemplate: string;
  contextRefs: string[];
  allowedActions: string[];
  blockedActions: string[];
  riskLevel: RiskLevel;
  outputSchemaRef: string;
  idempotencyKey: string;
}
```

Required runtime result:

```ts
interface WorkflowAgentOutput {
  agentRunId: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked';
  outputSummary: string;
  outputRefs: string[];
  sourceRefs: string[];
  confidence?: number;
  riskLevel: RiskLevel;
  actionSuggestions: Array<{
    id: string;
    label: string;
    target: 'message' | 'canvas' | 'list_item' | 'opportunity_draft' | 'action_request' | 'agent_management_submission';
    payloadRef: string;
    requiresHumanConfirmation: boolean;
  }>;
}
```

Rules:

- `agent_caller` must write or queue an append-only Agent runtime fact.
- High and critical risk outputs must create a `human_checkpoint` before any write or external submission.
- Agent output cards must show source refs, run id, risk, confidence when available, and action suggestions.

## 7. Human Checkpoint

Checkpoint decisions pause the workflow without replacing the current UI surface. The UI should use a floating modal or side panel over the current workspace.

```ts
interface WorkflowCheckpointDecisionRequest {
  actorId: string;
  workflowRunId: string;
  checkpointId: string;
  decision: 'approved' | 'rejected' | 'needs_changes';
  comment?: string;
  selectedActionSuggestionIds?: string[];
  editedPayloadRefs?: string[];
}
```

Rules:

- A rejected checkpoint completes the step as blocked and stops downstream writes.
- `needs_changes` keeps the run in `awaiting_user_action`.
- Approved actions must be routed through `output_router` or `external_action_request`; the checkpoint itself does not write external state.
- Approved checkpoints can continue later `send_message` steps with the local `checkpoint.*` variables. Replaying the same checkpoint decision returns the same generated messages rather than creating duplicates.

## 8. Output Router

Output routes are explicit so the same Agent output can become a channel message, Canvas block, List item, opportunity draft, or external action intent only after permission checks.

```ts
interface WorkflowOutputRoute {
  id: string;
  target: 'message' | 'canvas' | 'list_item' | 'opportunity_draft' | 'action_request' | 'agent_management_submission';
  targetRef?: string;
  payloadRef: string;
  requiresCheckpoint: boolean;
  idempotencyKey: string;
}
```

Routing rules:

- `message`, `canvas`, `list_item`, and `opportunity_draft` remain SignalHub-local writes.
- `action_request` submits an OntoCore intent.
- `agent_management_submission` submits an agent draft, evaluation, recommendation, or improvement proposal to the canonical Agent management path.
- Every route writes source refs and an audit event.

Connector step rule:

- A standalone `external_action_request` step with `targetSystem=connector` and no external output route is treated as a Slack-style connector action. Creating a run queues a SignalHub-local `external_action` outbox item, marks the matching step `waiting_external_receipt`, and keeps the local run `in_progress` until the connector receipt endpoint records `accepted`, `rejected`, or `needs_changes`.
- The outbox payload carries `workflowDraftId`, `workflowRunId`, `workflowStepId`, `workflowStepLabel`, `operation`, `payloadSchemaRef`, `receiptSchemaRef`, and source refs. SignalHub does not create or update the external Jira/project record directly.

Conditional branch rule:

- A `condition_branch` step stores `conditionBranch.condition.variableRef`, `operator`, optional `value`, `thenStepLabels`, optional `elseStepLabels`, and optional `nestedBranches` visual graph metadata. Each nested branch carries `id`, `label`, `parentPath`, `condition`, `thenStepLabels`, optional `elseStepLabels`, and optional recursive `children`.
- Run creation accepts `inputVariables`. If a condition does not match, SignalHub marks the `thenStepLabels` as `skipped`; if it matches, SignalHub marks the `elseStepLabels` as `skipped`. Nested branches are evaluated recursively only when their `parentPath` is active; inactive child subtrees have all descendant path labels marked `skipped`.
- This v1 contract supports equals, not-equals, contains, exists, not-exists, greater-than, and less-than operators. Branch decisions, nested branch ids, branch labels, parent paths, skipped labels, and input variable refs are recorded in run audit metadata. The runtime compatibility boundary remains the current linear run record and step-label matching, not a separately persisted graph execution DAG.

Send-message variable rule:

- `send_message.config.message` may interpolate built-in variables such as `channel_name`, `trigger_user`, `workflow_link`, form variables, and run `inputVariables`.
- Run `inputVariables` are persisted on `ChannelWorkflowRun` as string values so webhook, event, scheduled, and link runners can pass trigger payload facts into later message steps.
- Dot-path variable refs such as `webhook.source`, `trigger.priority`, and `event.message_id` are supported as flat keys in this v1 contract. SignalHub does not dereference arbitrary nested JSON paths during template rendering.
- Completed Agent nodes project SignalHub-local `agent.run_id`, `agent.actor`, `agent.status`, `agent.output_ref_count`, and `agent.output_summary` variables into the workflow run so later `send_message` steps can reference Agent output without making SignalHub the canonical Agent Runtime store.
- Checkpoint decisions project SignalHub-local `checkpoint.decision`, `checkpoint.comment`, `checkpoint.reviewer`, `checkpoint.reviewer_id`, `checkpoint.selected_action_ids`, and `checkpoint.edited_payload_refs` variables into the workflow run so approved checkpoints can continue later `send_message` steps.

## 9. Runtime State

Current top-level `ChannelWorkflowRun.status` remains compatible:

```text
complete
in_progress
workflow_error
canceled
awaiting_user_action
```

The Agent orchestration slice should add step-level detail without breaking current runs:

```text
pending
in_progress
awaiting_user_action
waiting_external_receipt
blocked
complete
workflow_error
skipped
canceled
```

Mapping rule: if any step is `awaiting_user_action`, the run is `awaiting_user_action`. If any step is `waiting_external_receipt`, the run is `in_progress` unless a human checkpoint is also open. If any required step is `blocked`, downstream write steps are `skipped`.

## 10. Backend Command Surface

The generated API contract should expose these only when implemented. Until then this document is the implementation contract.

### Save Workflow Drafts

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-drafts
```

Request body additions:

```json
{
  "title": "每日洞察发布",
  "trigger": "从链接启动",
  "steps": ["从链接启动", "向频道发送消息"]
}
```

Rules:

- `title` is optional for backwards compatibility. If omitted, SignalHub keeps the legacy channel-scoped draft title and id shape for existing Workflow Builder callers.
- If `title` is present, the draft identity includes both `title` and `trigger`, so one channel can hold multiple published workflows with the same trigger.
- Link runner callers should use the returned `ChannelWorkflowDraft.id` as `workflowLinkId`.

### Run Link Workflows

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-links/:workflowLinkId/runs
```

Request:

```json
{
  "actorId": "member-sales-owner",
  "clickId": "message-share-001",
  "inputVariables": {
    "link.surface": "channel_message"
  },
  "sourceRefs": ["channel-message:message-workflow-share"]
}
```

Rules:

- The link runner models Slack-style workflow links shared inside a channel or Slack surface. It is not an external webhook endpoint.
- `workflowLinkId` is the published `ChannelWorkflowDraft.id` in v1. The endpoint only executes that draft when it belongs to the requested channel, has trigger `从链接启动`, and has status `published`.
- `actorId` must be an active member of the channel. SignalHub uses the member as the run actor and generated message author.
- The run event id is `link:{workflowLinkId}:{clickId}`. If an `idempotency-key` request header is present, it is used as the stable click id; otherwise the request `clickId` is used, and finally a server timestamp fallback is used for one-off clicks.
- Each created run writes `channel-workflow-event:{draftId}:link:{workflowLinkId}:{clickId}`, `channel-workflow-link:{workflowLinkId}`, and `channel-workflow-link-click:{clickId}` source refs.
- Replaying the same link click returns the existing run, generated messages, external receipts, and audit event without duplicating workflow output.
- Link runs execute the same supported step effects as manual, scheduled, event, and webhook runs: `send_message` creates channel messages with workflow source refs, and standalone connector `external_action_request` steps create queued external receipts and keep the run waiting for receipt.

### Run Scheduled Workflows

```text
POST /api/workspaces/:workspaceId/channel-workflows/run-scheduled
```

Request:

```json
{
  "actorId": "workflow-scheduler",
  "scheduledAt": "2026-06-12T11:10:00.000Z",
  "holidayCalendarDates": {
    "external-calendar:company-cn": ["2026-06-12"]
  },
  "inputVariables": {
    "trigger.priority": "P0"
  }
}
```

Schedule config persisted on `ChannelWorkflowDraft`:

```json
{
  "trigger": "按时间表",
  "schedule": {
    "daysOfWeek": [5],
    "endAt": "2026-06-14T11:10:00.000Z",
    "frequency": "monthly",
    "holidayCalendar": "cn_fixed_holidays",
    "holidayCalendarSourceRef": "external-calendar:company-cn",
    "interval": 1,
    "occurrenceCount": 3,
    "skipDates": ["2026-07-03"],
    "startAt": "2026-06-12T11:10:00.000Z",
    "timezone": "Asia/Shanghai",
    "weekOfMonth": 1
  }
}
```

Cron schedule config uses the same draft boundary:

```json
{
  "trigger": "按时间表",
  "schedule": {
    "cronExpression": "10 11 * * 1-5",
    "frequency": "cron",
    "interval": 1,
    "startAt": "2026-06-12T11:10:00.000Z",
    "timezone": "Asia/Shanghai"
  }
}
```

Rules:

- The scheduler executes only `published` Workflow Builder drafts whose trigger is `按时间表` and whose persisted `schedule` is due for the incoming `scheduledAt` tick.
- A draft without schedule config is not due. This keeps the worker boundary deterministic and prevents legacy time-based labels from running accidentally.
- v1 supports Slack-aligned lightweight scheduled trigger cadences: `once`, `hourly`, `daily`, `weekly`, `monthly`, and `yearly` with `interval`, ISO `startAt`, optional `endAt`, optional `occurrenceCount`, optional `daysOfWeek` for weekly/monthly day selection, optional `weekOfMonth` for monthly rules, optional `skipDates` for local exception-date governance, optional `holidayCalendar` fixed-date holiday rule sets, and optional `holidayCalendarSourceRef` for an externally resolved holiday calendar. Supported v1 fixed calendars are `cn_fixed_holidays` and `us_fixed_holidays`; they are deterministic fixed-date skip rules, not a full statutory make-up-workday calendar. `daysOfWeek` and `weekOfMonth` are SignalHub's numeric projection of Slack's `on_days` and `on_week_num`. `endAt` and `occurrenceCount` are SignalHub's camelCase projection of Slack's scheduled trigger stop boundaries.
- v1 also supports `frequency: "cron"` with a five-field `cronExpression` in the order minute, hour, day-of-month, month, day-of-week. The parser supports `*`, numeric values, comma lists, numeric ranges, and step syntax such as `*/15`; all five fields must match the incoming UTC `scheduledAt` tick. `startAt`, optional `endAt`, optional `skipDates`, optional `holidayCalendar`, and optional scheduler-supplied `holidayCalendarDates` for the draft's `holidayCalendarSourceRef` still gate cron schedules. `occurrenceCount`, `daysOfWeek`, and `weekOfMonth` are not persisted for cron schedules in v1.
- `holidayCalendarSourceRef` is a SignalHub-local reference to an external calendar source, not a stored copy of that calendar. The scheduler may pass `holidayCalendarDates` as a map of source ref to ISO dates for the current evaluation window; matching dates skip due runs and are recorded in batch audit metadata as `holidayCalendarSourceRefs` and `skippedHolidayDraftIds`.
- `timezone` is stored for UI and external scheduler coordination; non-cron due checks compare the saved ISO minute for hourly runs and the saved ISO time of day for daily, weekly, monthly, and yearly runs.
- Workflow Builder clients may compute preview ticks from the same due-check rules and show the next few matching run times. The preview is advisory UI only; the scheduled runner endpoint remains the authoritative execution boundary.
- Workflow Builder clients may expose a navigable visual calendar grid for local exception-date editing. Calendar clicks write to the same `skipDates` array; they do not create a separate calendar truth or bypass scheduler due checks.
- Due scheduled runs execute the same supported step effects as manual run creation: `send_message` creates channel messages with workflow source refs, and standalone connector `external_action_request` steps create queued external receipts and keep the run waiting for receipt.
- Each scheduled tick writes a `channel-workflow-schedule:{draftId}:{scheduledAt}` source ref to created runs.
- Replaying the same scheduled tick is idempotent: SignalHub returns the existing batch audit event, existing runs, generated messages, and external receipts without creating duplicates.
- This endpoint is the worker/cron boundary. Rich calendar/cron rule editing can extend the same draft `schedule` config without changing run idempotency semantics.

### Run Event Workflows

```text
POST /api/workspaces/:workspaceId/channel-workflows/run-event
```

Request:

```json
{
  "actorId": "member-sales-owner",
  "eventId": "message:message-price-gap:created",
  "eventSourceRefs": ["channel-message:message-price-gap"],
  "inputVariables": {
    "event.message_author_name": "销售负责人",
    "event.message_text": "预算委员会需要新的 ROI 证明链路。",
    "event.message_id": "message-price-gap"
  },
  "trigger": "消息发布"
}
```

Rules:

- The event runner executes only `published` Workflow Builder drafts whose trigger exactly matches the incoming non-scheduled `trigger`.
- This endpoint covers Slack-style automatic workflow starts such as `消息发布`, `成员加入频道`, `当有人使用表情回应`, and `List 项更新`; `按时间表` stays on the scheduled runner.
- Each created run writes `channel-workflow-event:{draftId}:{eventId}` plus incoming `eventSourceRefs` into `sourceRefs`.
- Replaying the same `{trigger, eventId}` is idempotent: SignalHub returns the existing batch audit event, existing runs, generated messages, and external receipts without creating duplicates.
- Event runs execute the same supported step effects as manual and scheduled runs: `send_message` creates channel messages with workflow source refs, and standalone connector `external_action_request` steps create queued external receipts and keep the run waiting for receipt.
- Event payload variables are passed to branch evaluation and send-message templates as `inputVariables`. SignalHub records event refs and audit facts but does not write OntoCore, DeliveryHub, external project, or Agent management truth directly.
- Channel message creation calls this same runner for the channel-scoped `消息发布` trigger after the user message is persisted. The generated event id is `message:{messageId}:created`, and message-posted runs include `event.message_id`, `event.message_kind`, `event.message_author_id`, `event.message_author_name`, and `event.message_text` variables. Replaying the same message write returns the existing workflow run instead of duplicating automation output.
- Channel reaction creation calls this same runner for the channel-scoped `当有人使用表情回应` trigger only when a reaction is added. Reaction runs include `event.message_id`, `event.message_text`, `event.reaction_key`, `event.reaction_label`, `event.reactor_id`, and `event.reactor_name`. Removing an existing reaction updates the message and audit log but does not start a workflow.
- Channel invitation acceptance calls this same runner for the channel-scoped `成员加入频道` trigger. Member-joined runs include `event.member_id`, `event.member_name`, and `event.member_role`. Rejecting or revoking an invitation updates the member state and audit log but does not start a workflow.
- Channel List item updates call this same runner for the channel-scoped `List 项更新` trigger through `PATCH /api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/:itemId`. List update runs include `event.list_id`, `event.list_item_id`, `event.list_item_title`, `event.status`, and `event.changed_field_ids`. The event id includes the request idempotency key, so replaying the same update returns the existing workflow run without duplicating automation output.

### Run Webhook Workflows

```text
POST /api/workspaces/:workspaceId/channel-workflows/run-webhook
```

Request:

```json
{
  "actorName": "CRM Webhook",
  "channelId": "channel-sales",
  "eventId": "crm-opportunity-risk-001",
  "inputVariables": {
    "webhook.source": "crm"
  },
  "webhookId": "crm-risk-intake"
}
```

Rules:

- The webhook runner executes only `published` Workflow Builder drafts whose trigger is `Webhook` or the UI-saved label `Webhook 传入`.
- `channelId` scopes the run to one channel. Omitting it allows workspace-level webhook dispatch for all matching published webhook drafts.
- The generated event id is `webhook:{webhookId}:{eventId}`. External systems should provide stable `eventId` values so retries return the existing workflow run.
- Source refs include `channel-workflow-webhook:{webhookId}` plus any supplied event source refs.

### Start or Queue Agent Node

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-runs
```

Request:

```json
{
  "actorId": "member-product-owner",
  "stepId": "step-agent-1",
  "contextSelection": {
    "sourceRefs": ["channel:channel-b2c", "channel-message:msg-1"],
    "permissionScope": ["channel:channel-b2c"]
  },
  "inputVariables": {
    "form:customer_segment": "B2C"
  }
}
```

Response:

```json
{
  "workflowRun": "ChannelWorkflowRun",
  "agentRun": "AgentRuntimeRun",
  "agentOutput": "WorkflowAgentOutput",
  "auditEvent": "AuditEvent",
  "snapshot": "CognitiveOsSnapshot"
}
```

Rules:

- Replaying the same actor/run/step/kind returns the existing Agent runtime run, runtime audit event, workflow audit event, created messages, workflow run, and `idempotentReplay: true`.
- Replaying the same actor/run/step with a different Agent task kind returns `409` and leaves the existing Agent runtime run, messages, audit, and workflow run facts unchanged.
- A succeeded Agent node marks the matching workflow step complete, records `agent.*` variables on the local `ChannelWorkflowRun`, and continues later `send_message` steps with source refs that include the Agent runtime run.

### Decide Checkpoint

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/checkpoints/:checkpointId/decision
```

Request:

```json
{
  "actorId": "member-product-owner",
  "decision": "approved",
  "comment": "可以先写入频道消息和机会草稿，不提交 OntoCore。",
  "selectedActionSuggestionIds": ["suggestion-message", "suggestion-opportunity-draft"]
}
```

Response:

```json
{
  "workflowRun": "ChannelWorkflowRun",
  "createdMessages": ["ChannelMessage"],
  "createdCanvasBlocks": [],
  "createdListItems": [],
  "createdOpportunities": [],
  "externalReceipts": [],
  "routeAuditEvents": ["AuditEvent"],
  "auditEvent": "AuditEvent",
  "snapshot": "CognitiveOsSnapshot"
}
```

Rules:

- Replaying the same actor/run/checkpoint decision with the same decision, comment, selected action suggestions, and edited payload refs is idempotent and returns the existing decision audit event, route audit events, generated messages, local artifacts, external receipts, workflow run, and `idempotentReplay: true`.
- Replaying the same actor/run/checkpoint decision with different decision content returns `409` and leaves the existing run, audit, local artifacts, and external outbox facts unchanged.

### Collect Agent Evaluation

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-evaluations
```

Request:

```json
{
  "actorId": "member-product-owner",
  "agentRunId": "agent-run-workflow-1",
  "rating": "useful",
  "critique": "结论可用，但缺少预算委员会反方证据。",
  "recommendation": "recommend_to_channel",
  "improvementSuggestion": "增加反证检索步骤。"
}
```

Response includes the SignalHub audit event and any queued `agent-management` external-action receipts:

```json
{
  "auditEvent": "AuditEvent",
  "externalReceipts": ["WorkflowOutboxItem"],
  "workflowRun": "ChannelWorkflowRun",
  "snapshot": "CognitiveOsSnapshot"
}
```

Rules:

- Submitting feedback completes the matching `evaluation_collector` run step.
- If the feedback queues an `agent-management` proposal receipt, the workflow run remains `in_progress` until that external receipt is recorded.
- Replaying the same actor/run/Agent evaluation with the same submitted content is idempotent: SignalHub returns the existing evaluation audit event, external receipts, workflow run, and `idempotentReplay: true` without writing duplicate activity or outbox records.
- Replaying the same actor/run/Agent evaluation with different rating, critique, recommendation, or improvement suggestion content returns `409` and leaves the existing audit, outbox, and run facts unchanged.
- SignalHub stores the rating and proposal as local workflow facts and outbox intent; canonical Agent evaluation and lifecycle truth remains outside SignalHub.

### Record External Action Receipt

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/external-receipts/:outboxItemId
```

Request:

```json
{
  "actorId": "ontocore-service",
  "status": "accepted",
  "externalRecordId": "ontocore-action-intent-789",
  "resultSummary": "OntoCore 已接收动作意图，等待策略评估。"
}
```

Rules:

- The target outbox item must be an `external_action` sourced from the same `ChannelWorkflowRun`.
- The target system must not be `agent-management`; Agent management proposals use the dedicated receipt endpoint below.
- `accepted` transitions the outbox item to `succeeded`, completes the matching `external_action_request` step, exposes receipt variables to later steps, executes downstream `send_message` steps, and completes the local run only when every run step is `complete` or `skipped` and every `ChannelWorkflowRun` external-action receipt for that run is `succeeded`.
- Receipt variables available to downstream message templates are `external.status`, `external.target_system`, `external.operation`, `external.record_id`, `external.result_summary`, `external.url`, `external.receipt_id`, and `external.error_message` when present.
- `rejected` moves the local run and matching `external_action_request` step to `workflow_error` with the receipt summary or error message. `needs_changes` keeps the run and matching step in `awaiting_user_action` so a human can revise the workflow or external action payload.
- Replaying the same receipt status for the same outbox item is idempotent: SignalHub returns the existing run, outbox item, audit event, generated messages, and `idempotentReplay: true` without writing duplicate audit or channel message records.
- Sending a different receipt status after one has already been recorded for the same outbox item returns `409` and leaves the existing run, outbox item, and audit facts unchanged.
- Operations replay of a failed, blocked, or dead-letter `ChannelWorkflowRun` external-action outbox item starts a new SignalHub-local receipt attempt: the outbox item returns to `queued`, prior active receipt payload is preserved in replay history, and the local run returns to `in_progress` with the matching step set to `waiting_external_receipt`.
- SignalHub records receipt status, refs, and audit only; the external system remains canonical for accepted records and execution truth.

### Record Agent Management Receipt

```text
POST /api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-management-receipts/:outboxItemId
```

Request:

```json
{
  "actorId": "agent-management-service",
  "status": "accepted",
  "externalProposalId": "agent-proposal-789",
  "resultSummary": "Agent 管理系统已接收频道推荐，等待管理员评估。"
}
```

Rules:

- The target outbox item must be an `external_action` sourced from the same `ChannelWorkflowRun`.
- The target system must be `agent-management`; SignalHub only records the receipt and never claims canonical agent lifecycle truth.
- `accepted` transitions the outbox item to `succeeded`, `rejected` transitions it to `failed`, and `needs_changes` transitions it to `blocked`.
- After an `accepted` receipt, SignalHub exposes `agent_management.status`, `agent_management.proposal_id`, `agent_management.result_summary`, `agent_management.url`, and `agent_management.receipt_id` to later steps, executes downstream `send_message` steps after the evaluation collector, and completes the local workflow run only when every run step is `complete` or `skipped` and every `ChannelWorkflowRun` external-action receipt for that run is `succeeded`.
- `rejected` moves the local run to `workflow_error` with the receipt summary or error message. `needs_changes` keeps the run in `awaiting_user_action` so a human can revise the workflow or Agent proposal.
- Replaying the same receipt status for the same outbox item is idempotent: SignalHub returns the existing run, outbox item, audit event, generated messages, and `idempotentReplay: true` without writing duplicate audit or channel message records.
- Sending a different receipt status after one has already been recorded for the same outbox item returns `409` and leaves the existing run, outbox item, and audit facts unchanged.

Message sequencing rule:

- `send_message` effects never cross an unfinished non-message step. Agent output can trigger a directly following message, but a message placed after `human_checkpoint`, `collect_form`, `evaluation_collector`, or `external_action_request` waits until that node has completed and supplied its variables.

## 11. Model-Assisted Workflow Generation

SignalHub can use a governed large-model route to generate Workflow Builder candidate drafts from a user prompt. This capability belongs to the Workflow Builder surface, not to the canonical Agent registry or external action systems.

Generation request:

```json
{
  "actorId": "member-sales-owner",
  "prompt": "每天 9 点总结销售频道高优先级消息并发到频道。",
  "sourceRefs": ["channel:channel-sales", "channel-message:message-price-gap"],
  "contextRefs": ["channel:channel-sales"],
  "modelProviderRef": "agent-management:model-route:workflow-drafter"
}
```

Required candidate response:

```json
{
  "id": "generated-workflow-sales-digest",
  "modelRunId": "model-run-001",
  "title": "每日销售风险摘要",
  "trigger": "按时间表",
  "schedule": {
    "frequency": "daily",
    "interval": 1,
    "startAt": "2026-06-15T09:00:00.000Z",
    "timezone": "Asia/Shanghai"
  },
  "steps": ["筛选频道消息", "向频道发送消息"],
  "stepDetails": [
    {
      "id": "step-generated-send-message",
      "type": "send_message",
      "label": "向频道发送消息",
      "config": {
        "message": "每日销售风险摘要：{{event.message_text}}",
        "variables": ["event.message_text"],
        "sourceRefs": ["channel:channel-sales", "workflow-generation:model-run-001"]
      }
    }
  ],
  "sourceRefs": ["channel:channel-sales", "workflow-generation:model-run-001"],
  "validationIssues": [],
  "riskSummary": {
    "hasAgentSteps": false,
    "hasExternalActions": false,
    "highestRiskLevel": "L1",
    "requiresHumanReview": false
  }
}
```

Rules:

- The model output is a candidate, not a draft, until a human applies it to the builder and saves through the existing `/workflow-drafts` command boundary.
- Generated candidates must preserve `prompt`, `modelRunId`, `sourceRefs`, `contextRefs`, validation issues, risk summary, and audit event refs.
- Generated `external_action_request` or `output_router` routes to `action_request` / `agent_management_submission` must include a prior or paired `human_checkpoint`.
- Generated Agent nodes must include `sourceRefs`, `permissionScope`, `riskLevel`, visible context refs, and output review rules.
- SignalHub validates trigger names, step types, schedule config, source refs, risk, and checkpoint requirements before the candidate can be applied to the builder.
- Any generated draft that still has error-level validation issues is blocked at execution time and produces a workflow reliability record with remediation action `edit_draft`.
- Publishing remains the normal Workflow Builder publish review path. Model generation cannot publish, disable, run, or mutate external records.
- Model routing, provider credentials, canonical model policy, and model lifecycle remain outside SignalHub. SignalHub stores only the generation request, candidate, validation result, source refs, model run ref, user apply/save action, and audit trail.

## 12. Idempotency

Default keys:

```text
channel-workflow-generation:{workspaceId}:{channelId}:{actorId}:{promptHash}
channel-workflow-agent-run:{workspaceId}:{channelId}:{runId}:{stepId}:{actorId}
channel-workflow-checkpoint:{workspaceId}:{runId}:{checkpointId}:{actorId}:{decision}
channel-workflow-output-route:{workspaceId}:{runId}:{stepId}:{routeId}
channel-workflow-agent-evaluation:{workspaceId}:{runId}:{agentRunId}:{actorId}
channel-workflow-external-receipt:{workspaceId}:{runId}:{outboxItemId}:{status}
channel-workflow-agent-management-receipt:{workspaceId}:{runId}:{outboxItemId}:{status}
```

Duplicate requests return the original receipt or command result instead of writing duplicate workflow candidates, messages, Canvas blocks, List items, action intents, or audit events.

## 13. Audit Events

Required actions:

```text
channel_workflow.generation_candidate_created
channel_workflow.generation_candidate_applied
channel_workflow.agent_node_requested
channel_workflow.agent_node_queued
channel_workflow.agent_node_completed
channel_workflow.agent_node_failed
channel_workflow.checkpoint_requested
channel_workflow.checkpoint_decided
channel_workflow.output_routed
channel_workflow.external_action_submitted
channel_workflow.external_receipt_received
channel_workflow.agent_evaluation_collected
channel_workflow.agent_management_receipt_received
```

Every event metadata must include:

```text
workspaceId
channelId
workflowDraftId
workflowRunId
stepId
actorId
sourceRefs
permissionScope
riskLevel where applicable
modelRunId where applicable
generationCandidateId where applicable
agentRunId where applicable
externalReceiptId where applicable
```

## 14. Implementation Order

1. Extend workflow domain types and normalization with draft-only Agent node configs.
2. Add focused tests for agent node normalization, invalid context refs, and high-risk checkpoint requirements.
3. Add Workflow Builder node picker/config UI for context injector, agent caller, human checkpoint, output router, external action request, and evaluation collector.
4. Add backend command for workflow Agent runs by wrapping or queuing the existing `agent-runtime/run` boundary.
5. Add floating checkpoint modal and activity log rows for Agent run, checkpoint, routed output, and receipts.
6. Add route execution for SignalHub-local message, Canvas, List, and opportunity draft writes.
7. Add external action intent submission and receipt display.
8. Add Agent evaluation collection and agent-management proposal receipts.
9. Add model-assisted workflow generation as candidate-only output, then apply candidates through the existing builder state and draft-save boundary.

## 15. Acceptance Criteria

- Workflow Builder can save and reopen Agent orchestration nodes with structured config.
- Workflow Builder can turn a natural-language workflow request into a validated candidate draft without saving or publishing automatically.
- Generated workflow candidates show prompt, model run ref, source refs, validation issues, risk summary, and checkpoint requirements before a human applies them.
- Running an Agent workflow node never hides the current channel/workspace UI.
- Agent output is shown as a workflow activity card with source refs, run id, risk, confidence, and suggested actions.
- Every `ChannelWorkflowRun` external-action outbox item is shown as an activity receipt card, even when the workflow has no Agent node. Connector receipt cards show target system, receipt status, external record/proposal id, and receipt summary without claiming external truth ownership.
- High-risk or external actions stop at a checkpoint until a human approves them.
- Approved local routes write messages, Canvas blocks, List items, or opportunity drafts with source refs and audit.
- External actions create intents and receipts; they do not mutate OntoCore, DeliveryHub, external project tools, or Agent management truth directly.
- Agent evaluations are captured in SignalHub and can be submitted as proposals to the canonical Agent management path.
