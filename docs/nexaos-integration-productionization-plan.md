# NexaOS Integration Productionization Plan

This plan turns the current SignalHub integration contract into a production-ready lane for AgentHub, OntoCore, Slack, Jira, and future DeliveryHub handoffs.

Source of truth:

- Canonical SignalHub contract: `docs/CONTRACT-SIGNALHUB.md`
- AgentHub conversation loop contract: `docs/contracts/agenthub-conversation-loop-v1.md`
- Platform ownership boundary: `docs/nexaos-platform-boundary-and-naming.md`
- Local operator runbook: `apps/cognitive-os/docs/production-worker-runbook.md`
- Local smoke command: `npm run smoke:nexaos-integrations`

## Current Baseline

Implemented and locally tested:

- `POST /api/webhooks/github` verifies GitHub HMAC signatures, maps merged PR events into high-certainty AgentHub execution triggers, and persists local runtime/audit receipts.
- `POST /api/webhooks/jira` verifies the configured Jira shared secret, maps released issues into high-certainty AgentHub execution triggers, and falls back to the local Agent facade when AgentHub is not configured.
- `POST /api/workspaces/:workspaceId/channels/channel-sales/messages` triggers the AgentHub fixed-channel conversation stub when messages start with `/agent` or `@Agent`, and triggers a follow-up execution when a user replies under an AgentHub reply card. AgentHub reply cards now expose a compact `追问 Agent` CTA that reuses the reply composer for that backend follow-up contract; the composer switches into compact `AgentHub 追问` mode so the user can see that sending the reply will trigger the next AgentHub execution. `POST /api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/agenthub-executions` provides the selected-message shortcut stub for `channel-sales`, injecting the selected message and its lightweight attachments before dispatching the same AgentHub execution path. The SignalHub message toolbar now exposes that stub as a compact `Ask Agent` prompt dialog in `channel-sales` when backend writes are available. These paths resolve the channel managed agent when configured, fall back to the default channel-sales stub agent id, and return a compact trigger receipt while final content still arrives through webhook reply cards.
- `POST /api/webhooks/agenthub` verifies AgentHub HMAC signatures, deduplicates by event id through resource mutation receipts, updates `agent_runtime_runs`, writes channel messages for completed, failed, or `paused_for_human` executions, and accepts `execution.replied` as the conversation-loop reply card projection.
- `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback` accepts `ontologyChangeTaskCreated`, writes SignalHub-local callback facts, renders channel review cards, and fans out to Slack/Jira adapters when configured.
- `npm run smoke:nexaos-integrations` exercises the canonical local path with in-memory repositories, fake external fetches, signed webhook bodies, and no real secrets.

Not yet proven:

- Live AgentHub, GitHub, Jira, Slack, and OntoCore sandbox delivery.
- Service account token exchange and rotation with counterpart systems.
- Durable retry and dead-letter handling for every external side effect.
- Operator visibility that lets support staff repair and replay failed AgentHub/OntoCore fan-out work without editing data manually.

## P0 Live Integration Gates

Before any production rollout, complete these gates in a sandbox workspace:

1. Run local contract smoke:
   `npm run smoke:nexaos-integrations`
2. Run backend with sandbox secrets and Postgres resource repository.
3. Deliver a GitHub merged PR webhook with `X-Hub-Signature-256` and confirm one AgentHub execution request.
4. Deliver a Jira released issue webhook with the configured shared secret and confirm one AgentHub execution request.
5. Post `/agent ...` or `@Agent ...` in `channel-sales`, then trigger the selected-message shortcut endpoint for one existing channel message, and confirm one AgentHub execution request for each trigger shape.
6. Deliver an AgentHub `execution.status_changed` webhook for `completed`, `failed`, and `paused_for_human`, then deliver an `execution.replied` webhook for a threaded reply card.
7. Reply under the AgentHub reply card and confirm a follow-up AgentHub execution request with assistant history and previous execution context.
8. Deliver an OntoCore `ontologyChangeTaskCreated` callback and confirm one SignalHub review card plus Slack/Jira fan-out receipts.
9. Replay the same webhook ids and confirm idempotency, not duplicate external actions.
10. Capture `/api/workspaces/:workspaceId/worker-health`, `/metrics`, persisted receipts, and audit export as evidence.

## AgentHub Outbound Execution

Goal: move AgentHub outbound calls from "request path can call external runtime" to durable, replayable work.

Current implementation progress:

- GitHub and Jira strong-certainty triggers derive a deterministic AgentHub idempotency key from `workspaceId`, `channelId`, `sourceEvent.sourceSystem`, `sourceEvent.sourceId`, and `certaintyLevel`.
- SignalHub persists a queued `agent_runtime_runs` row and `workflow_outbox_items` row before calling `POST {AGENTHUB_URL}/api/executions`.
- SignalHub sends the same idempotency key in the outbound `Idempotency-Key` header.
- Successful AgentHub acceptance stores the returned `executionId` in the run `inputRefs`, marks the AgentHub outbox item `succeeded`, and keeps final reply routing dependent on AgentHub webhook delivery.
- Retryable HTTP/network failures mark the outbox item `failed` with `nextAttemptAt` and keep the local run queued with error metadata.
- Permanent authorization-style failures mark the outbox item `dead_letter` and the local run `failed`.
- `POST /api/backend-worker/run-cycle` and the Node interval backend worker now dispatch queued or replayed `targetSystem: "agenthub"` outbox items, reuse the stored `Idempotency-Key`, update the AgentHub outbox payload with the external receipt, and update the linked `agent_runtime_runs` row.
- AgentHub worker dispatch handles successful replay, retryable transient failures, missing worker configuration, malformed AgentHub responses, and permanent authorization failures with operator remediation guidance.
- The standalone Postgres workflow outbox CLI (`npm run worker:outbox:postgres`) now excludes `targetSystem: "agenthub"` from claim and records a worker-run audit note when open AgentHub items remain. This makes AgentHub outbound dispatch explicitly backend-worker-cycle owned until a shared dispatch module is extracted.

Remaining gap:

- Live sandbox delivery still needs to prove backend-worker-owned AgentHub dispatch with real AgentHub credentials, retryable failures, dead-letter repair, and replay evidence. A later refactor may extract a shared AgentHub dispatch module if standalone worker ownership becomes required.

Required behavior:

- Create a deterministic idempotency key from `workspaceId`, `channelId`, `sourceEvent.sourceSystem`, `sourceEvent.sourceId`, and `certaintyLevel`.
- Persist an `agent_runtime_runs` row before calling AgentHub, with status `queued`, `inputRefs`, `requestedBy`, source refs, and expected `channelId`.
- Queue the outbound execution through the existing workflow outbox or an equivalent runtime outbox rather than introducing a second unrelated queue.
- On success, store `agenthub-execution:{executionId}` in `inputRefs`, persist the external receipt, and keep reply routing dependent on AgentHub webhook delivery.
- On failure, record retry count, last error, next retry time, and whether the failure is retryable.
- Move repeated failures to dead-letter with an operator-facing remediation reason.
- Expose operator visibility through worker health, metrics, audit export, and a replay action that preserves idempotency.

Acceptance:

- A transient AgentHub `503` retries without duplicate channel messages.
- A permanent AgentHub `401` enters dead-letter with clear repair guidance.
- Replaying after fixing credentials creates at most one external AgentHub execution for a given idempotency key.
- `paused_for_human` webhook events leave a human confirmation card and a blocked runtime run, not a completed local truth.

## OntoCore Callback Fan-Out

Goal: make OntoCore callback handling append-only inside SignalHub and make Slack/Jira side effects retryable.

Required behavior:

- Keep OntoCore semantic truth outside SignalHub. Store only callback receipt, evidence refs, review card projection, fan-out status, and audit facts.
- Use callback id as the primary idempotency key and derive child idempotency keys for Slack and Jira fan-out targets.
- Write the SignalHub channel review card before external fan-out so users can still review when Slack/Jira are unavailable.
- Queue Slack and Jira fan-out through existing connector/outbox machinery where possible.
- Persist per-target receipts with `accepted`, `rejected`, `retrying`, `dead_letter`, and `needs_changes` states.
- Retry transient Slack/Jira failures with bounded backoff.
- Dead-letter permanent failures with operator guidance for missing Slack channel, Jira project key, auth, field map, or permission problems.
- Surface fan-out status in the operator view and audit export.

Acceptance:

- Duplicate `ontologyChangeTaskCreated` callbacks replay as idempotent receipts.
- Slack success and Jira failure are visible as separate per-target outcomes.
- Jira field-map errors are repairable and replayable without creating duplicate review cards.
- SignalHub never promotes the callback into canonical ontology, Decision, or action permission truth.

## HITL Passback

Goal: complete the user confirmation loop for AgentHub `paused_for_human`.

Current implementation progress:

- `POST /api/executions/:executionId/approve` and `POST /api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input` accept approved or rejected human input for a paused AgentHub execution.
- SignalHub resolves the blocked `agent_runtime_runs` row, verifies channel membership or enterprise `approval.decide`, forwards the decision to `POST {AGENTHUB_URL}/api/executions/:executionId/human-input`, and persists a local audit event plus backend mutation receipt.
- Duplicate submissions with the same actor, execution id, and decision replay the stored receipt without calling AgentHub again.
- The local AgentHub run remains `blocked`; AgentHub remains runtime owner until it sends a continuation, completion, or failure webhook.
- AgentHub `human_input` message actions render compact approve/reject controls in the channel card when backend writes are available. The dialog submits through SignalHub's command API, refreshes the local snapshot, and shows a short receipt in the card instead of pushing extra channel noise.

Required behavior:

- Prove the passback flow against a live AgentHub sandbox.
- Capture the AgentHub continuation/completion webhook after passback and verify the same local run transitions only from webhook truth.
- Add operator-visible failed passback receipt handling if AgentHub rejects or times out.

Acceptance:

- A user without channel permission cannot approve a paused AgentHub action.
- A duplicate approval returns the existing receipt.
- AgentHub remains the runtime owner; SignalHub only records the user-facing passback and receipt.

## Operator Visibility

Add or verify the following signals before production:

Current implementation progress:

- OntoCore `ontologyChangeTaskCreated` Slack/Jira fan-out outcomes are persisted as audit events per target with `succeeded`, `failed`, or `skipped` status.
- Worker operations read model exposes `nexaosIntegrationSummary` for AgentHub outbound queue/retry/dead-letter/success/failure, AgentHub HITL pending/submitted, OntoCore callbacks/replays/review cards, and Slack/Jira fan-out status.
- Operations UI includes a compact NexaOS integration section with core counters, collapsible recommended remediation actions, audit export shortcuts, and AgentHub outbox replay when a repairable item is present.
- Audit export supports `integration=agenthub|ontocore|slack_fanout|jira_fanout`, plus backend parity for Canvas/List governance export eligibility and legal hold filters.
- Prometheus metrics expose `cognitive_os_nexaos_agenthub_operations`, `cognitive_os_nexaos_ontocore_operations`, and `cognitive_os_nexaos_ontocore_fanout` from the same worker operations read model.
- Worker health exposes `components.nexaosIntegration` so deployment probes can distinguish AgentHub/OntoCore integration issues from generic queue health.
- Prometheus alert rules cover AgentHub dead-letter, AgentHub HITL pending, and OntoCore Slack/Jira fan-out failures.
- `apps/cognitive-os/docs/production-worker-runbook.md` now documents NexaOS integration audit export filters, incident command templates, replay calls, SLO placeholders, and triage steps for AgentHub HITL, OntoCore callbacks, and Slack/Jira fan-out failures.
- `.env.production.example` includes SignalHub API base URL, AgentHub service/webhook secrets, Slack fan-out placeholders, and NexaOS integration SLO/escalation placeholders.
- Operations UI can locate the persisted Slack/Jira fan-out audit event directly from the NexaOS integration section and show a compact audit row in context. This remains an audit navigation affordance only; replaying Slack/Jira fan-out stays separate until per-target durable receipts exist.

Still required before production:

- Confirm live threshold values for AgentHub dead-letter, HITL pending age, OntoCore callback replay spikes, and Slack/Jira fan-out failure windows.
- Replace placeholder AgentHub, OntoCore, Slack, Jira, and SignalHub secret/contact names with the real sandbox and production owner values.
- Attach sandbox evidence for each incident command path once counterpart systems expose their live endpoints.

## Deployment Runbook Additions

Before production, extend `apps/cognitive-os/docs/production-worker-runbook.md` with:

- Required sandbox smoke evidence.
- Real secret names for AgentHub, OntoCore, GitHub, Jira, and Slack.
- Queue worker ownership for AgentHub outbound and OntoCore fan-out.
- Replay commands and expected audit events.
- Rollback rule: disable external fan-out first, keep SignalHub callback intake online, and do not delete accepted callback receipts.

## Sequencing

1. P0: keep the local smoke lane green and run sandbox delivery with real secrets.
2. P1: move AgentHub outbound execution into durable outbox and add retry/dead-letter behavior.
3. P1: move Slack/Jira fan-out into durable per-target receipts and replay.
4. P1: implement HITL passback endpoint and permission checks.
5. P2: add dashboards, alert rules, and deployment rollback drills.
