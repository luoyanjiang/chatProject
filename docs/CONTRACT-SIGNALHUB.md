# CONTRACT-SIGNALHUB.md — NexaOS Integration Contract

**System**: SignalHub (communication & signal layer; repo: `chatproject`)
**Version**: v0.2.0-draft · 2026-06-18
**Branch**: main
**Counterparts**: AgentHub (`CONTRACT-AGENTHUB.md`), OntoCore (`CONTRACT-ONTOS.md`)

> **Naming note**: "Cognitive OS" is the legacy name for SignalHub. Code paths retain `cognitive-os` segments until a planned migration. This contract uses the official name `SignalHub` throughout.

---

## §1 · Responsibilities

### What SignalHub OWNS

| Responsibility | Detail |
|---|---|
| Communication layer | Channels, threads, messages — the collaboration interface |
| Signal discovery | Detects `@agent` mentions, semantic triggers, and routes to AgentHub |
| Context packaging | Assembles `injectedContext`, `scopeContext`, `certaintyLevel`, `sourceEvent` before calling AgentHub |
| AgentHub trigger | Calls `POST /api/executions` on AgentHub |
| Execution result routing | Receives `execution.status_changed` webhook; routes reply to originating channel |
| Knowledge gateway | Proxies workspace knowledge queries to OntoCore |
| OntoCore callback handling | Receives `knowledge-platform-callback` events; surfaces to users |
| Evolution signal ingestion | Receives `evolution.signal` from AgentHub; surfaces insights |
| **Unified external fan-out** | **Receives OntoCore callbacks → fans out to Slack, Jira, and other external systems** |
| **External event ingestion** | **Receives GitHub/Jira webhooks → classifies as strong-certainty signals → triggers AgentHub** |

### What SignalHub does NOT OWN

| NOT Responsible For | Canonical Owner |
|---|---|
| Canonical semantic truth, ontology | OntoCore |
| Agent execution engine and runtimes | AgentHub |
| ScopeContext derivation | OntoCore |
| Long-term memory (L5 company knowledge) | OntoCore |
| Direct connections from OntoCore to Slack/Jira | SignalHub owns this routing — OntoCore only calls SignalHub |

### Temporary Local Agent Facade (to be deprecated)

SignalHub currently maintains `managed_agents`, `agent_skills`, `agent_memories` as a stopgap for real AgentHub calls. See §8 TODO S-2.

---

## §2 · Exposed APIs (Inbound — what others call SignalHub)

Base URL: `http://{SIGNALHUB_HOST}:4180`

### Canonical service endpoints

The canonical SignalHub integration surface is implemented by the backend service and exposed in the generated API contract at `GET /api/contracts/cognitive-os`:

- `POST /api/webhooks/agenthub`
- `POST /api/webhooks/github`
- `POST /api/webhooks/jira`
- `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback`

Conversation-native AgentHub trigger/reply/HITL semantics are specified in
`docs/contracts/agenthub-conversation-loop-v1.md`.

`server/nodeServer.ts` also intercepts `/api/webhooks/nexaos/github`, `/api/webhooks/nexaos/jira`, and `/api/webhooks/nexaos/ontocore` as Node-layer compatibility routes for edge-style deployments. New counterpart integrations should use the canonical service endpoints above unless an ingress layer explicitly requires the compatibility prefix.

### 2.1 AgentHub Webhook Receiver

**Endpoint**: `POST /api/webhooks/agenthub`  
**Status**: Implemented in `server/backendService.ts`; covered by `server/backendService.test.ts` and the local NexaOS smoke lane.
**Source**: AgentHub (`SIGNALHUB_WEBHOOK_URL=http://localhost:3000/api/webhooks/agenthub`)

Verification:
1. Read `X-AgentHub-Signature: v1=<hex>`
2. Compute `HMAC-SHA256(SIGNALHUB_WEBHOOK_SECRET, rawBody)`
3. Reject `401` if mismatch
4. Deduplicate on `id` field

#### Event: `execution.status_changed`
```json
{
  "id": "string (idempotency key)",
  "event": "execution.status_changed",
  "timestamp": "ISO-8601 string",
  "data": {
    "executionId": "string",
    "agentId": "string",
    "orgId": "string",
    "channelId": "string | null",
    "status": "completed | failed | paused_for_human",
    "output": { "text": "string", "citations": [] }
  }
}
```
Action: post `output.text` to `channelId`. If `paused_for_human` → render HITL approval card.

#### Event: `evolution.signal`
```json
{
  "id": "string (idempotency key)",
  "event": "evolution.signal",
  "data": {
    "orgId": "string",
    "period": "7d",
    "insights": [
      { "theme": "string", "summary": "string", "executionCount": "number", "importance": "number" }
    ]
  }
}
```
Action: surface insights to workspace channel or admin dashboard.

Response for all events: `200 OK` with `{"received": true}`.

### 2.2 OntoCore Knowledge Callback (existing + extended)

**Endpoint**: `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback`  
**Auth headers**:

- `x-cognitive-os-timestamp: <unix seconds | unix milliseconds | ISO-8601 timestamp>`
- `x-cognitive-os-signature: v1=<hex(HMAC-SHA256(KNOWLEDGE_CALLBACK_SHARED_SECRET, "${timestamp}.${rawBody}"))>`

Verify the signature against the exact raw request body and the timestamp header
value as sent. Deduplicate on `id`.

SignalHub accepts both `event` and `kind` as the callback type discriminator.
The compatibility fan-out layer handles only `ontologyChangeTaskCreated`; all
other valid callback kinds fall through to the backend service and are persisted
as local knowledge interaction records, review items, source refs, and audit
events.

#### Handled event: `ontologyChangeTaskCreated` ← NEW

```json
{
  "event": "ontologyChangeTaskCreated",
  "data": {
    "taskId": "string",
    "title": "string",
    "description": "string",
    "proposedChanges": [
      {
        "operation": "create_concept | update_concept | merge_concepts | deprecate_concept",
        "conceptId": "string (optional)",
        "conceptTitle": "string",
        "rationale": "string"
      }
    ],
    "certaintyBasis": "string — e.g. 'code_merged: PR#123'",
    "priority": "high | medium | low",
    "reviewUrl": "string — deep link to OntoCore task UI",
    "expiresAt": "ISO-8601 string (optional)"
  }
}
```

**SignalHub fan-out actions on this event**:

| Target | Action | Note |
|---|---|---|
| SignalHub channel | Render review card with `[Review in OntoCore]` CTA button linking to `reviewUrl` | Always |
| Slack | Post notification to configured workspace Slack channel | Requires Slack integration configured |
| Jira | Create Jira issue with `title`, `description`, `reviewUrl` as external link | Requires Jira integration configured |

Slack message format:
```
🧠 Ontology Change Proposed: <title>
<description (truncated to 200 chars)>
Triggered by: <certaintyBasis>
Priority: <priority>
👉 Review in OntoCore: <reviewUrl>
```

Jira issue fields:
```json
{
  "summary": "[OntoCore] <title>",
  "description": "<description>\n\nReview URL: <reviewUrl>\nTriggered by: <certaintyBasis>",
  "priority": "<mapped from priority field>",
  "labels": ["nexaos", "ontology-change"],
  "externalLink": "<reviewUrl>"
}
```

#### Other handled events
- `ontologyConflictDetected` — render conflict alert card in SignalHub
- `knowledgeGapConfirmed` — render knowledge gap card
- `conceptCreated` / `conceptUpdated` — silent acknowledgement (no card unless importance threshold met)
- `memoryConsolidated` — silent acknowledgement

### 2.3 External System Webhook Receivers ← NEW

SignalHub is the **single ingestion point** for external strong-certainty events. These are parsed into `certaintyLevel: "high"` signals that flow to AgentHub.

#### 2.3.1 GitHub Webhook Receiver

**Endpoint**: `POST /api/webhooks/github`  
**Auth**: `X-Hub-Signature-256: sha256=<hex(HMAC-SHA256(GITHUB_WEBHOOK_SECRET, body))>`  
**Status**: Implemented in `server/backendService.ts`; covered by webhook routing tests and the local NexaOS smoke lane.

Handled event types:

| GitHub event | `action` | Mapped `sourceEvent.type` |
|---|---|---|
| `pull_request` | `closed` + `merged: true` | `code_merged` |
| `release` | `published` | `requirement_released` |
| `push` | — (to default branch) | `code_merged` |

On receipt: SignalHub constructs `sourceEvent` and triggers AgentHub execution on the relevant workspace channel agent with `certaintyLevel: "high"`.

#### 2.3.2 Jira Webhook Receiver

**Endpoint**: `POST /api/webhooks/jira`  
**Auth**: Jira webhook shared secret (`X-Jira-Signature` or IP allowlist)  
**Status**: Implemented in `server/backendService.ts`; covered by webhook routing tests and the local NexaOS smoke lane.

Handled Jira events:

| Jira event | Condition | Mapped `sourceEvent.type` |
|---|---|---|
| `jira:issue_updated` | `status` transition to `Released` / `Done` | `requirement_released` |
| `jira:issue_created` | issue type `Epic` or `Story` | `conversation_insight` (medium certainty) |

#### 2.3.3 Generic Webhook (future)

**Endpoint**: `POST /api/webhooks/:source` — extensible for Linear, Notion, etc.

### 2.4 Project Management Status Callback

**Endpoint**: `POST /api/workspaces/:workspaceId/commands/project-management-status-callback`

**Auth headers**:

- `x-cognitive-os-timestamp: <unix seconds | unix milliseconds | ISO-8601 timestamp>`
- `x-cognitive-os-signature: v1=<hex(HMAC-SHA256(PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET, "${timestamp}.${rawBody}"))>`

`PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET` is the authoritative shared secret
for DeliveryHub or external project-management status callbacks. Signature input
is the exact timestamp header value, a literal `.`, and the exact raw request
body. Bad signatures return `401`; valid duplicate callback ids return an
idempotent replay response.

Accepted body shapes:

```json
{
  "id": "jira-status-pip-idea-roi-2026-05-25",
  "targetSystem": "jira",
  "projectPackageId": "pip-idea-roi",
  "externalProjectId": "COPS-1024",
  "status": "needs_review",
  "summary": "Jira issues are done and the project is ready for post-launch review.",
  "occurredAt": "2026-05-25T12:00:00.000Z",
  "externalItemStatuses": [
    { "externalKey": "work-order-idea-roi-1", "externalId": "COPS-1025", "status": "done" }
  ],
  "externalDocumentIds": [
    { "externalKey": "project-requirements-idea-roi", "externalId": "COPS-1024#description" }
  ]
}
```

The backend also accepts the relay envelope `{ "actor": "...", "actorType":
"service", "callback": <ProjectManagementStatusCallback> }` for internal Jira
webhook and polling relays.

Action: update the matching connector job receipt, external project/document
ids, production work-order projection, project package projection, and audit
event. SignalHub stores projections and receipts only; DeliveryHub or the
external project-management system remains the project execution source of
truth.

### 2.5 Knowledge Integration Query (existing)

**Endpoint**: `POST /api/workspaces/:workspaceId/knowledge-integration/query`  
**Auth**: JWT Bearer (workspace member)

Request:
```json
{
  "query": "string",
  "filters": { "domainId": "string (optional)", "projectId": "string (optional)" },
  "topK": "number (optional)"
}
```

Response: passthrough from OntoCore, augmented with workspace metadata.

### 2.6 HITL Human Input Passback

**Endpoint**: `POST /api/executions/:executionId/approve`  
**Workspace-scoped alias**: `POST /api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input`
**Status**: Implemented in `server/backendService.ts`; covered by `server/backendService.test.ts`.
**Behavior**: Verifies the actor can decide in the linked SignalHub channel, calls `POST {AGENTHUB_URL}/api/executions/:executionId/human-input`, stores a SignalHub-local audit event and backend mutation receipt, and keeps the local Agent runtime run blocked until AgentHub sends a continuation/completion webhook.

Request:
```json
{
  "actorId": "string",
  "decision": "approve | reject",
  "comment": "string (optional)",
  "input": {}
}
```

Response:
```json
{
  "agentHubReceipt": {
    "responseStatus": 202,
    "responseBody": {}
  },
  "agentRun": {
    "status": "blocked",
    "approvalStatus": "approved | rejected"
  },
  "receipt": {},
  "workspaceId": "string"
}
```

Duplicate submissions with the same actor, execution id, and decision return the stored receipt with `idempotentReplay: true` and do not call AgentHub again.

---

## §3 · Consumed APIs (Outbound — what SignalHub calls)

### 3.1 AgentHub — Create Execution

**Endpoint**: `POST {AGENTHUB_URL}/api/executions`  
**Auth**: `Authorization: Bearer <JWT>`  
**Current state**: Local facade. **P0 TODO: replace with real AgentHub.**

SignalHub assembles full `ExecutionInput` before calling:

```json
{
  "agentId": "string",
  "input": {
    "message": "string",
    "history": "array (last N messages, default 10)",
    "attachments": "array",
    "injectedContext": [
      { "source": "signalhub_assets", "sourceId": "string", "title": "string", "content": "string" }
    ],
    "scopeContext": {
      "projectId": "string (optional)",
      "domainId": "string (optional)",
      "departmentId": "string (optional)",
      "companyId": "string (optional)"
    },
    "certaintyLevel": "high | medium | low",
    "sourceEvent": {
      "type": "code_merged | requirement_released | conversation_insight | ...",
      "sourceSystem": "github | jira | slack | signalhub",
      "sourceId": "string (optional)",
      "summary": "string (optional)"
    }
  },
  "channelId": "string — MUST always be set"
}
```

**`certaintyLevel` assignment rules**:

| Trigger source | `certaintyLevel` | `sourceEvent.type` |
|---|---|---|
| GitHub PR merged | `high` | `code_merged` |
| GitHub release published | `high` | `requirement_released` |
| Jira issue → Released/Done | `high` | `requirement_released` |
| Jira Epic/Story created | `medium` | `conversation_insight` |
| User `@agent` mention in channel | `low` | `conversation_insight` |
| Manual document upload | `low` | `document_processed` |

### 3.2 OntoCore — Knowledge Integration Query

**Endpoint**: `POST {COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL}/api/integrations/knowledge/query`  
**Auth**: `x-cognitive-os-service-account-id` + `x-cognitive-os-service-account-token`

See `CONTRACT-ONTOS.md §2.3`.

### 3.3 OntoCore — ScopeContext Resolution (TODO)

**Endpoint**: `GET {ONTOCORE_URL}/api/org/{orgId}/scope-context`  
**Status**: P0 TODO — OntoCore endpoint not yet implemented. Omit `scopeContext` until available.

### 3.4 Slack — Post Message (fan-out)

**Target**: Slack Web API `chat.postMessage`  
**Auth**: `SLACK_BOT_TOKEN`  
**Status**: Reference adapter path implemented for `ontologyChangeTaskCreated`; sandbox credential verification still required before production rollout.

### 3.5 Jira — Create Issue (fan-out)

**Target**: Jira REST API `POST /rest/api/3/issue`  
**Auth**: `JIRA_API_TOKEN` + `JIRA_USER_EMAIL`  
**Status**: Reference adapter path implemented for `ontologyChangeTaskCreated`; sandbox credential verification still required before production rollout.

---

## §4 · Data Models & ID Mapping

| ID / Field | SignalHub Role | Notes |
|---|---|---|
| `workspaceId` | SignalHub-internal | Maps to `orgId`; see P0 TODO S-3 |
| `channelId` | SignalHub-internal | Passed in `CreateExecutionRequest`; echoed in AgentHub webhook for reply routing |
| `actorId` | User who triggered | Becomes JWT `sub` in service account call |
| `agentId` | AgentHub UUID | Mapped from AI role config to `agentId` |
| `executionId` | AgentHub-generated | Stored to correlate webhook events; enables HITL routing |
| `certaintyLevel` | SignalHub assigns | Derived from trigger source (see §3.1 table); preserved through AgentHub to OntoCore |
| `sourceEvent` | SignalHub constructs | Built from webhook payload (GitHub/Jira); preserved through AgentHub to OntoCore |
| `taskId` | OntoCore-generated | Received in `ontologyChangeTaskCreated` callback; used to create Jira issue and Slack message |

### Context Packaging Invariants

- `channelId` MUST be set in every `CreateExecutionRequest`
- `certaintyLevel` MUST be set when trigger is a GitHub/Jira webhook event
- `injectedContext` from SignalHub uses `source: 'signalhub_assets'`
- `injectedContext` from OntoCore uses `source: 'ontocore'` with `sourceId` = OntoCore `conceptId`
- `scopeContext` is optional; omit if OntoCore scope API unavailable

---

## §5 · Auth / Trust Model

| Direction | Mechanism | Env Var |
|---|---|---|
| SignalHub → AgentHub | JWT Bearer (service account) | `AGENTHUB_SERVICE_JWT` (TODO) |
| AgentHub → SignalHub (webhook) | HMAC-SHA256 verify | `SIGNALHUB_WEBHOOK_SECRET` |
| SignalHub → OntoCore (query) | Service account headers | `COGNITIVE_OS_SERVICE_ACCOUNT_ID`, `COGNITIVE_OS_SERVICE_ACCOUNT_TOKEN` |
| OntoCore → SignalHub (callback) | HMAC-SHA256 verify | `KNOWLEDGE_CALLBACK_SHARED_SECRET` |
| DeliveryHub / project-management → SignalHub (status callback) | HMAC-SHA256 verify | `PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET` |
| GitHub → SignalHub (webhook) | HMAC-SHA256 verify | `GITHUB_WEBHOOK_SECRET` |
| Jira → SignalHub (webhook) | Shared secret / IP allowlist | `JIRA_WEBHOOK_SECRET` |
| SignalHub → Slack (fan-out) | Slack Bot Token | `SLACK_BOT_TOKEN` |
| SignalHub → Jira (fan-out) | API Token | `JIRA_API_TOKEN`, `JIRA_USER_EMAIL` |
| Users → SignalHub | JWT Bearer (user session) | Managed by SignalHub auth |

---

## §6 · End-to-End Sequences

### Sequence A: Channel @Agent → Execution → Reply

```
User    SignalHub        OntoCore    AgentHub
 |
 | @agent
 |------->
 |        | GET scope-context (TODO)
 |        |---------->
 |        | {scopeContext}
 |        |<----------
 |        |
 |        | POST /api/executions
 |        | {certaintyLevel: "low",
 |        |  sourceEvent: {conversation_insight}}
 |        |---------------------------->
 |        | 201 {executionId}
 |        |<----------------------------
 |        |                   [runs, queries OntoCore]
 |        |
 |        | POST /api/webhooks/agenthub
 |        | execution.status_changed
 |        |<----------------------------
 | reply  |
 |<-------|
```

### Sequence B: OntoCore Knowledge Query → Callback

```
User    SignalHub        OntoCore
 |
 | query
 |------->
 |        | POST /api/integrations/knowledge/query
 |        |---------->
 |        | {results, interactionId}
 |        |<----------
 | results|
 |<-------|
 |        |  [async — gap detected]
 |        | POST .../knowledge-platform-callback
 |        | {event: "knowledgeGapConfirmed"}
 |        |<----------
 | alert  |
 |<-------|
```

### Sequence C: 强确定性飞轮 — GitHub PR → 本体变更 → Slack/Jira 通知

```
GitHub   SignalHub         AgentHub        OntoCore     Slack / Jira
  |
  | POST /api/webhooks/github
  | {pull_request: merged}
  |---------->
  |           | [parse webhook]
  |           | [certaintyLevel = "high"]
  |           | [sourceEvent = {code_merged, github, PR#123}]
  |           |
  |           | POST /api/executions
  |           | {certaintyLevel: "high",
  |           |  sourceEvent: {code_merged},
  |           |  channelId: "ch-xxx"}
  |           |--------------->
  |           | 201 {executionId}
  |           |<---------------
  |           |                | [Agent runs]
  |           |                | [extracts insight]
  |           |                |
  |           |                | POST /memory
  |           |                | {certaintyLevel: "high",
  |           |                |  sourceEvent: {code_merged}}
  |           |                |--------------->
  |           |                | {ok, conceptId}
  |           |                |<---------------
  |           |                | [certainty routing]
  |           |                | → create OntologyChangeTask
  |           |                |
  |           | POST .../knowledge-platform-callback
  |           | {event: "ontologyChangeTaskCreated",
  |           |  taskId, title, reviewUrl,
  |           |  certaintyBasis: "code_merged: PR#123"}
  |           |<-------------------------------
  |           |
  |           |-------> Slack: post notification
  |           |-------> Jira: create issue + reviewUrl
  |           | [render review card in channel]
  |           |
  |     人工点击 reviewUrl → OntoCore UI
  |     编辑 / 提交 / 审核 OntologyChangeTask
```

---

## §7 · Versioning

| Field | Value |
|---|---|
| Contract version | v0.2.0-draft |
| Legacy name | "Cognitive OS" — code paths retain `cognitive-os` until planned migration |
| Breaking change policy | Notify counterpart teams ≥2 weeks before |

---

## §8 · SignalHub TODO List

### P0 — Remaining before live integration

Productionization backlog and runbook gates are tracked in `docs/nexaos-integration-productionization-plan.md`.

| # | Item | Owner |
|---|---|---|
| S-1 | Run `POST /api/webhooks/agenthub` with real AgentHub sandbox delivery and shared HMAC secret | SignalHub + AgentHub |
| S-2 | Replace local Agent facade with real calls to `POST {AGENTHUB_URL}/api/executions` | SignalHub team |
| S-3 | Define `workspaceId` ↔ `orgId` mapping rule (1:1 or 1:many) | Cross-team |
| S-4 | Verify `channelId` passback and end-to-end reply routing against AgentHub sandbox | SignalHub + AgentHub |
| S-5 | Exchange and configure `SIGNALHUB_WEBHOOK_SECRET` with AgentHub | SignalHub + AgentHub |
| S-6 | Validate `POST /api/webhooks/github` against GitHub sandbox delivery and HMAC signature | SignalHub team |
| S-7 | Validate `POST /api/webhooks/jira` against Jira sandbox webhook delivery and shared secret | SignalHub team |
| S-8 | Validate `ontologyChangeTaskCreated` Slack/Jira fan-out against sandbox credentials | SignalHub team |
| S-9 | Confirm `certaintyLevel` + `sourceEvent` mapping with counterpart teams and live samples | SignalHub team |

### P1 — Required before production readiness

| # | Item | Owner |
|---|---|---|
| S-10 | HITL approval card UI on `paused_for_human` webhook event | SignalHub team |
| S-11 | Implement `POST /api/executions/:executionId/approve` → AgentHub HITL endpoint | SignalHub team |
| S-12 | ScopeContext pre-fetch from OntoCore before each AgentHub call | SignalHub team |
| S-13 | `evolution.signal` ingestion and workspace surface | SignalHub team |
| S-14 | Per-workspace Slack channel and Jira project configuration for fan-out routing | SignalHub team |
| S-15 | Plan `cognitive-os` → `signalhub` code path migration | SignalHub team |

### P2 — Nice to have

| # | Item | Owner |
|---|---|---|
| S-16 | Streaming execution output via SSE or WebSocket | SignalHub team |
| S-17 | `POST /api/webhooks/:source` generic extensible webhook receiver | SignalHub team |
| S-18 | Execution status polling fallback if webhook delivery fails | SignalHub team |
