# NexaOS Triad Integration Test Cases

Status: SignalHub-owned triad integration test plan  
Last updated: 2026-06-21  
Related docs:

- [SignalHub Docker Service Dependencies](./nexaos-triad-docker-service-dependencies.md)
- [SignalHub API Contract](./cognitive-os-api-contract.md)
- [SignalHub Contract Summary](./CONTRACT-SIGNALHUB.md)
- [AgentHub Conversation Loop Contract](./contracts/agenthub-conversation-loop-v1.md)
- [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md)

## 1. Scope

This document defines the first triad integration test suite for SignalHub,
AgentHub, OntoCore, and DeliveryHub or an external project-management system.
It is written from SignalHub's ownership boundary:

- SignalHub owns channel messages, threads, reply cards, source references,
  local receipts, callback intake, audit records, and operator visibility.
- AgentHub owns agent runtime, execution state, model/tool routing, and
  machine-facing execution and human-input APIs.
- OntoCore owns ontology, official knowledge, reviewed semantic truth, policy,
  durable memory, and canonical decisions.
- DeliveryHub or external project systems own project execution truth.

The first live triad run should prove a minimum closed loop before broad UI
coverage: shared infra readiness, SignalHub -> AgentHub trigger,
AgentHub -> SignalHub threaded reply, follow-up continuity, OntoCore callback
intake, and project-management status callback intake.

## 2. Shared Test Conventions

Recommended local service aliases:

```text
SIGNALHUB_API=http://signalhub-api:4180
SIGNALHUB_WEB=http://signalhub-web:5173
AGENTHUB_API=http://agenthub:3000
ONTOCORE_API=http://ontocore:3001
DELIVERYHUB_API=http://deliveryhub:3002
WORKSPACE_ID=default
CHANNEL_ID=channel-sales
ACTOR_ID=member-sales-owner
THREAD_ID=thread-sales-roi
```

Minimum shared dependencies:

- Postgres 16, preferably one shared cluster with separate databases:
  `signalhub`, `agenthub`, and `ontocore`.
- Redis 7, shared by the triad for lightweight idempotency. SignalHub uses
  keys prefixed with `nexaos:webhook:seen:`.
- Shared Docker network with stable service names.

Signature conventions:

- AgentHub -> SignalHub webhook:
  `x-agenthub-signature: v1=<HMAC_SHA256(AGENTHUB_WEBHOOK_SECRET, rawBody)>`.
- OntoCore and project-management callbacks:
  `x-cognitive-os-signature: v1=<HMAC_SHA256(secret, "${timestamp}.${rawBody}")>`
  plus `x-cognitive-os-timestamp: <timestamp>`.
- SignalHub -> AgentHub execution and HITL passback use AgentHub's shared
  machine-auth contract. In the current SignalHub implementation this can be
  `Authorization: Bearer ${AGENTHUB_SERVICE_JWT}` plus deterministic
  `idempotency-key` where applicable.

AgentHub `POST /api/executions` response contract for this triad run:

```json
{
  "statusCode": 201,
  "body": {
    "executionId": "exec-agenthub-123",
    "status": "queued"
  }
}
```

## 3. Readiness Gates

| Gate | Owner | Check | Pass evidence |
| --- | --- | --- | --- |
| R-0 | Shared deploy | Postgres and Redis containers are reachable from all app containers | `pg_isready`, `redis-cli ping`, and app logs show successful connections |
| R-1 | SignalHub | Migrations and seed ran against the SignalHub database | `npm run db:migrate` and `npm run db:seed:demo` exit 0 |
| R-2 | SignalHub | API liveness and readiness respond | `GET /api/health` 200 and `GET /api/readiness` 200 |
| R-3 | SignalHub | Contract discovery is available | `GET /api/contracts/cognitive-os` 200 |
| R-4 | AgentHub | Execution API accepts SignalHub service auth | `POST /api/executions` returns 201 with `status=queued` |
| R-5 | OntoCore | Knowledge query endpoint accepts SignalHub service identity | SignalHub query gateway returns OntoCore result or explicit upstream error |
| R-6 | DeliveryHub or external PM | Status callback fixture is accepted by SignalHub | `POST /commands/project-management-status-callback` returns 200 |

Do not start broad UI testing until R-0 through R-4 pass.

## 4. Test Matrix

| ID | Area | Primary owner | Integration owners | Priority |
| --- | --- | --- | --- | --- |
| SH-T0-01 | Shared infra and SignalHub readiness | SignalHub | Triad deploy | P0 |
| SH-T0-02 | SignalHub contract discovery | SignalHub | Triad deploy | P0 |
| SH-T0-03 | Redis idempotency for AgentHub callbacks | SignalHub | AgentHub | P0 |
| SH-A1-01 | `@Agent` or `/agent` trigger packaging | SignalHub | AgentHub | P0 |
| SH-A1-02 | Selected-message Ask Agent packaging | SignalHub | AgentHub | P0 |
| SH-A1-03 | Slash command trigger packaging | SignalHub | AgentHub | P1 |
| SH-A2-01 | AgentHub `execution.replied` threaded card | SignalHub | AgentHub | P0 |
| SH-A2-02 | AgentHub lifecycle callback compatibility | SignalHub | AgentHub | P0 |
| SH-A2-03 | Invalid AgentHub webhook signature rejection | SignalHub | AgentHub | P0 |
| SH-A3-01 | Follow-up continuity under AgentHub card | SignalHub | AgentHub | P0 |
| SH-A4-01 | HITL paused card and passback | SignalHub | AgentHub | P1 |
| SH-O1-01 | OntoCore callback intake and replay | SignalHub | OntoCore | P0 |
| SH-O1-02 | OntoCore query gateway with source refs | SignalHub | OntoCore | P1 |
| SH-D1-01 | Project-management status callback intake | SignalHub | DeliveryHub | P0 |
| SH-D1-02 | Handoff outbox worker to connector receipt | SignalHub | DeliveryHub | P1 |
| SH-Ops-01 | Worker health and Prometheus metrics | SignalHub | Triad deploy | P1 |
| SH-Ops-02 | Restart durability | SignalHub | Triad deploy | P1 |

## 5. Detailed Test Cases

### SH-T0-01: Shared Infra And SignalHub Readiness

Purpose: prove SignalHub runs in production-like API mode on shared services.

Steps:

1. Start shared Postgres and Redis.
2. Run SignalHub migrations and demo seed against the `signalhub` database.
3. Start SignalHub API with `RESOURCE_REPOSITORY_MODE=postgres` and
   `REDIS_URL` set.
4. Call:

```bash
curl -fsS "$SIGNALHUB_API/api/health"
curl -fsS "$SIGNALHUB_API/api/readiness"
```

Expected:

- Both endpoints return 200.
- Readiness does not expose secrets.
- API logs show no Redis or Postgres connection failure.

Failure routing:

- Database migration or table errors: SignalHub/deploy.
- Redis connection errors: shared deploy; SignalHub can degrade, but P0
  integration should use Redis to test webhook idempotency.

### SH-T0-02: Contract Discovery

Purpose: allow triad automation to discover SignalHub route contracts.

Steps:

```bash
curl -fsS "$SIGNALHUB_API/api/contracts/cognitive-os"
```

Expected:

- Response includes `POST /api/webhooks/agenthub`.
- Response includes
  `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback`.
- Response includes
  `POST /api/workspaces/:workspaceId/commands/project-management-status-callback`.
- Response includes
  `POST /api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input`.

### SH-T0-03: Redis Idempotency For AgentHub Callbacks

Purpose: verify stable AgentHub webhook ids are de-duplicated by SignalHub.

Fixture:

```json
{
  "id": "evt-agenthub-idempotency-001",
  "idempotencyKey": "evt-agenthub-idempotency-001",
  "event": "execution.replied",
  "timestamp": "2026-06-21T00:00:00.000Z",
  "data": {
    "executionId": "exec-agenthub-idempotency-001",
    "agentId": "agenthub-agent-default-channel-sales",
    "channelId": "channel-sales",
    "threadId": "thread-sales-roi",
    "rootMessageId": "message-sales-1",
    "status": "completed",
    "text": "This is a duplicate-delivery test.",
    "citations": [],
    "actions": []
  }
}
```

Steps:

1. Sign the exact raw JSON body with `AGENTHUB_WEBHOOK_SECRET`.
2. POST the signed body twice to `POST /api/webhooks/agenthub`.

```bash
BODY='{"id":"evt-agenthub-idempotency-001","idempotencyKey":"evt-agenthub-idempotency-001","event":"execution.replied","timestamp":"2026-06-21T00:00:00.000Z","data":{"executionId":"exec-agenthub-idempotency-001","agentId":"agenthub-agent-default-channel-sales","channelId":"channel-sales","threadId":"thread-sales-roi","rootMessageId":"message-sales-1","status":"completed","text":"This is a duplicate-delivery test.","citations":[],"actions":[]}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$AGENTHUB_WEBHOOK_SECRET" -hex | awk '{print $2}')
curl -sS -X POST "$SIGNALHUB_API/api/webhooks/agenthub" \
  -H "content-type: application/json" \
  -H "x-agenthub-signature: v1=$SIG" \
  --data "$BODY"
curl -sS -X POST "$SIGNALHUB_API/api/webhooks/agenthub" \
  -H "content-type: application/json" \
  -H "x-agenthub-signature: v1=$SIG" \
  --data "$BODY"
```

Expected:

- First response is 200 and creates or updates the local AgentHub reply
  projection.
- Second response is 200 with `deduplicated=true`.
- Redis contains a `nexaos:webhook:seen:evt-agenthub-idempotency-001` key.

### SH-A1-01: `@Agent` Or `/agent` Trigger Packaging

Purpose: prove SignalHub can package a channel message into AgentHub execution
input without moving chat UI ownership to AgentHub.

Trigger:

```bash
curl -sS -X POST \
  "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/channels/$CHANNEL_ID/messages" \
  -H "content-type: application/json" \
  --data '{
    "actorId": "member-sales-owner",
    "content": "/agent 帮我分析这个频道的 ROI 证据链缺口。"
  }'
```

Expected SignalHub -> AgentHub request:

```json
{
  "workspaceId": "default",
  "agentId": "agenthub-agent-default-channel-sales",
  "requesterId": "member-sales-owner",
  "channelId": "channel-sales",
  "input": {
    "message": "帮我分析这个频道的 ROI 证据链缺口。",
    "history": [],
    "attachments": [],
    "injectedContext": [],
    "scopeContext": {
      "workspaceId": "default",
      "channelId": "channel-sales",
      "rootMessageId": "<created-message-id>"
    }
  }
}
```

Expected AgentHub response:

- HTTP 201.
- JSON body contains `executionId` and `status: "queued"`.

Expected SignalHub evidence:

- Channel message is persisted.
- Response contains an `agentHubTrigger` receipt.
- A local `agent_runtime_runs` projection exists with source refs for the
  AgentHub execution.

### SH-A1-02: Selected-Message Ask Agent Packaging

Purpose: prove Slack-style message actions can trigger AgentHub with selected
message context and attachments.

Trigger:

```bash
curl -sS -X POST \
  "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/channels/$CHANNEL_ID/messages/message-sales-1/agenthub-executions" \
  -H "content-type: application/json" \
  --data '{
    "actorId": "member-sales-owner",
    "prompt": "请基于这条消息给出预算委员会下一步证据补强建议。"
  }'
```

Expected SignalHub -> AgentHub request:

- `input.message` equals the submitted prompt.
- `input.injectedContext[]` includes the selected message content, author,
  channel id, message id, and source refs.
- `input.attachments[]` includes lightweight `{name,url}` entries for selected
  message attachments.
- `channelId` and `requesterId` are set.

Expected SignalHub evidence:

- Response contains `agentHubTrigger.mode = "agenthub"`.
- Source message shows a local trigger receipt. Final content still arrives only
  through AgentHub webhook reply.

### SH-A1-03: Slash Command Trigger Packaging

Purpose: align Slack slash-command behavior with the same execution contract.

Expected:

- `/agent <prompt>` maps to the same package shape as SH-A1-01.
- Other channel commands such as `/signal`, `/idea`, and `/decision` remain
  SignalHub-local workflow commands and must not call AgentHub unless explicitly
  configured.

### SH-A2-01: AgentHub `execution.replied` Threaded Card

Purpose: prove AgentHub results are rendered as SignalHub-owned threaded reply
cards with citations and compact actions.

AgentHub webhook fixture:

```json
{
  "id": "evt-agenthub-replied-001",
  "idempotencyKey": "evt-agenthub-replied-001",
  "event": "execution.replied",
  "timestamp": "2026-06-21T00:05:00.000Z",
  "data": {
    "executionId": "exec-agenthub-replied-001",
    "agentId": "agenthub-agent-default-channel-sales",
    "channelId": "channel-sales",
    "threadId": "thread-sales-roi",
    "rootMessageId": "message-sales-1",
    "status": "completed",
    "text": "预算委员会材料缺口主要是可复述 ROI 证据和反证处理。",
    "citations": [
      {
        "title": "预算材料消息",
        "sourceRef": "channel-message:message-sales-1",
        "excerpt": "预算委员会需要一页可转述 ROI 材料。"
      }
    ],
    "actions": [
      {
        "id": "write-canvas-block",
        "kind": "workflow_action",
        "label": "写入文档",
        "value": "signalhub:write_canvas_block",
        "variant": "secondary"
      }
    ]
  }
}
```

Expected:

- `POST /api/webhooks/agenthub` returns 200.
- SignalHub creates an AI insight message in `channel-sales`.
- The message is threaded under `rootMessageId`.
- `sourceRefs` include `agenthub:event:*`, `agenthub:execution:*`, and citation
  refs.
- `actions[]` are rendered as compact SignalHub workflow actions, not as raw
  JSON.

### SH-A2-02: AgentHub Lifecycle Callback Compatibility

Purpose: keep lifecycle events compatible while `execution.replied` carries
final user-visible reply content.

Fixture:

```json
{
  "id": "evt-agenthub-status-001",
  "event": "execution.status_changed",
  "timestamp": "2026-06-21T00:08:00.000Z",
  "data": {
    "executionId": "exec-agenthub-status-001",
    "agentId": "agenthub-agent-default-channel-sales",
    "channelId": "channel-sales",
    "status": "paused_for_human",
    "output": {
      "text": "需要人工确认是否写入预算审批文档。",
      "citations": []
    }
  }
}
```

Expected:

- SignalHub acknowledges with 200.
- `completed`, `failed`, `paused_for_human`, and `cancelled` are accepted.
- `paused_for_human` creates a local blocked Agent run or attention item.
- `failed` and `paused_for_human` may fan out to Slack/Jira when those optional
  connectors are configured.

### SH-A2-03: Invalid AgentHub Webhook Signature Rejection

Purpose: verify machine-to-machine ingress is not anonymous when a secret is
configured.

Steps:

1. Set `AGENTHUB_WEBHOOK_SECRET`.
2. POST any valid AgentHub webhook body with
   `x-agenthub-signature: v1=0000000000000000000000000000000000000000000000000000000000000000`.

Expected:

- SignalHub returns 401 with `SIGNATURE_INVALID`.
- No message, receipt, or Agent run is created from the invalid delivery.

### SH-A3-01: Follow-Up Continuity Under AgentHub Card

Purpose: prove multi-turn discussion remains a SignalHub thread while AgentHub
receives sufficient history.

Steps:

1. Complete SH-A2-01 so an AgentHub reply card exists.
2. Post a human reply under the AgentHub card.

Expected SignalHub -> AgentHub request:

- Same `channelId`.
- Same `threadId` or `rootMessageId` in `input.scopeContext`.
- `input.message` is the new human follow-up text.
- `input.history[]` includes prior thread messages; the prior AgentHub card text
  is included as `role: "assistant"`.
- `input.injectedContext[]` includes the previous AgentHub execution ref, for
  example `agenthub-execution:exec-agenthub-replied-001`.

Session rule:

- Treat `(channelId, threadId/rootMessageId)` as the conversation continuity key.
  `channelId` alone is not enough.

### SH-A4-01: HITL Paused Card And Passback

Purpose: prove AgentHub human-in-the-loop decisions can happen from SignalHub
without moving AgentHub runtime ownership into SignalHub.

Steps:

1. Deliver an AgentHub `paused_for_human` callback.
2. Verify SignalHub renders a compact pending human-input action.
3. Submit approval:

```bash
curl -sS -X POST \
  "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/agenthub/executions/exec-agenthub-hitl-001/human-input" \
  -H "content-type: application/json" \
  --data '{
    "actorId": "member-sales-owner",
    "decision": "approve",
    "comment": "确认写入预算审批文档。"
  }'
```

Expected SignalHub -> AgentHub request:

```text
POST {AGENTHUB_API}/api/executions/exec-agenthub-hitl-001/human-input
authorization: Bearer <AGENTHUB_SERVICE_JWT>
idempotency-key: agenthub-hitl:<workspaceId>:exec-agenthub-hitl-001:<actorId>:approve
```

Expected:

- SignalHub endpoint returns 200.
- AgentHub decision endpoint returns 202 or the status defined by AgentHub's
  human-input contract.
- SignalHub persists a local `agent.human_input_submitted` audit event.
- Repeating the same decision replays locally and does not call AgentHub twice.

### SH-O1-01: OntoCore Callback Intake And Replay

Purpose: verify OntoCore can notify SignalHub about knowledge or ontology
events while canonical semantic truth remains in OntoCore.

Endpoint:

```text
POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
```

Steps:

1. Build a payload from
   `docs/examples/knowledge-platform-callback.ontology-conflict.json`.
2. Sign it with `KNOWLEDGE_CALLBACK_SHARED_SECRET` or
   `ONTOCORE_CALLBACK_SECRET` according to the deployed route.
3. POST it twice with the same callback id.

Expected:

- First delivery returns 200 and writes a SignalHub-local
  `KnowledgeInteractionRecord`, review item, source refs, and audit event.
- Duplicate delivery returns 200 with idempotent replay behavior.
- User-facing review surfaces show a task or approval prompt only when the
  payload requires human review.
- SignalHub stores projection, callback state, and audit trail only; OntoCore
  remains source of truth for ontology and official knowledge.

### SH-O1-02: OntoCore Query Gateway With Source Refs

Purpose: prove SignalHub can ask OntoCore for context while preserving
permission scope and evidence references.

Trigger:

```bash
curl -sS -X POST \
  "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/knowledge-integration/query" \
  -H "content-type: application/json" \
  --data '{
    "actorId": "member-sales-owner",
    "channelId": "channel-sales",
    "query": "预算审批材料中还有哪些 ROI 证据缺口？",
    "mode": "both",
    "maxItems": 5
  }'
```

Expected:

- SignalHub validates workspace/channel scope.
- SignalHub calls OntoCore configured by
  `COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL`.
- Response preserves item source refs and does not import official OntoCore
  truth as mutable SignalHub-owned objects.
- A local audit event records the query.

### SH-D1-01: Project-Management Status Callback Intake

Purpose: prove DeliveryHub or an external project system can update SignalHub's
handoff receipt and post-launch review projections.

Endpoint:

```text
POST /api/workspaces/:workspaceId/commands/project-management-status-callback
```

Fixture source:

```text
docs/examples/project-management-status-callback.jira.needs-review.json
```

Expected:

- Signed callback returns 200.
- Duplicate callback id returns idempotent replay.
- Matching connector job receipt, project package projection, production work
  order status, and audit event are updated.
- SignalHub does not become the owner of project assignment, sprint, release, or
  incident truth.

### SH-D1-02: Handoff Outbox Worker To Connector Receipt

Purpose: prove a SignalHub-approved handoff can be durably processed by workers.

Steps:

1. Approve a project package in SignalHub so a project-management handoff outbox
   item is queued.
2. Run `npm run worker:outbox:postgres:loop` or one bounded worker cycle.
3. Run `npm run worker:connector:postgres:loop` or one bounded connector cycle.

Expected:

- Outbox item transitions from queued to processing to succeeded or an explicit
  retry/dead-letter state.
- Connector job includes target system, external ids when available, receipt,
  requested actor/service account, and audit refs.
- Worker health reports queue depth and failures.

### SH-Ops-01: Worker Health And Metrics

Purpose: verify operational probes required by a shared deployment script.

Steps:

```bash
curl -fsS "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/worker-health"
curl -fsS "$SIGNALHUB_API/api/workspaces/$WORKSPACE_ID/metrics"
```

Expected:

- Worker health returns `ok` and component statuses.
- Metrics response is Prometheus text.
- Metrics include outbox, connector jobs, stale worker count, approval queue
  depth, and authorization-denial counters when enterprise mode is enabled.

### SH-Ops-02: Restart Durability

Purpose: prove callbacks, receipts, and queue records survive process restarts.

Steps:

1. Complete SH-A2-01 and SH-D1-01.
2. Restart SignalHub API and workers without clearing Postgres or Redis.
3. Reload relevant channel and operations views or call resource APIs.

Expected:

- AgentHub reply card remains visible.
- Project-management callback state remains visible.
- Duplicate AgentHub webhook id remains deduped while Redis TTL is active.
- Pending/retry/dead-letter worker state remains in Postgres.

## 6. Minimum Live Triad Sequence

Run this order for the first shared environment:

1. R-0 through R-4 readiness gates.
2. SH-A1-01: `/agent` trigger with fixed `channel-sales` and default AgentHub
   agent.
3. SH-A2-01: AgentHub sends `execution.replied` to SignalHub and SignalHub
   renders a threaded card.
4. SH-A3-01: user follow-up under the card triggers a second AgentHub execution.
5. SH-O1-01: OntoCore callback fixture is accepted and idempotent.
6. SH-D1-01: project-management callback fixture is accepted and idempotent.
7. SH-Ops-01: worker health and metrics are reachable.

HITL and selected-message actions should be the next slice after the minimum
trigger and reply path is stable.

## 7. Evidence To Capture

For each test run, capture:

- Git commit or image digest for SignalHub, AgentHub, OntoCore, and DeliveryHub.
- Tag name for the integration release candidate.
- Effective base URLs and Docker service names.
- Redacted env var matrix.
- Request and response bodies for each failed contract boundary.
- SignalHub audit event ids and local receipt ids.
- AgentHub execution ids.
- OntoCore callback ids and knowledge refs.
- DeliveryHub or project-management callback ids and external project ids.

Store failures with owner routing:

- Contract mismatch: add the exact expected vs actual payload/status/header.
- Deploy mismatch: add container name, health result, and env var key.
- Implementation gap: add owning repo and source contract doc path.

