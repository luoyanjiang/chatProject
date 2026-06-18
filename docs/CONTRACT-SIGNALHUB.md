# CONTRACT-SIGNALHUB.md — NexaOS Integration Contract

**System**: SignalHub (communication & signal layer; repo: `chatproject`)
**Version**: v0.1.0-draft · 2026-06-18
**Branch**: claude/nexaos-integration-contracts-c32tth
**Counterparts**: AgentHub (`CONTRACT-AGENTHUB.md`), OntoCore (`CONTRACT-ONTOS.md`)

> **Naming note**: "Cognitive OS" is the legacy name for SignalHub. Code paths retain `cognitive-os` segments until a planned migration. This contract uses the official name `SignalHub` throughout.

---

## §1 · Responsibilities

### What SignalHub OWNS

| Responsibility | Detail |
|---|---|
| Communication layer | Channels, threads, messages — the collaboration interface |
| Signal discovery | Detects `@agent` mentions, semantic triggers, and routes to AgentHub |
| Context packaging | Assembles `injectedContext` and `scopeContext` before calling AgentHub |
| AgentHub trigger | Calls `POST /api/executions` on AgentHub (currently via local facade; to be replaced) |
| Execution result routing | Receives `execution.status_changed` webhook from AgentHub; routes reply to originating channel |
| Knowledge gateway | Proxies workspace knowledge queries to OntoCore |
| OntoCore callback handling | Receives `knowledge-platform-callback` events from OntoCore; surfaces to users |
| Evolution signal ingestion | Receives `evolution.signal` from AgentHub; surfaces insights to workspace |

### What SignalHub does NOT OWN

| NOT Responsible For | Canonical Owner |
|---|---|
| Canonical semantic truth, ontology | OntoCore |
| Agent execution engine and runtimes | AgentHub |
| ScopeContext derivation | OntoCore |
| Long-term memory (L5 company knowledge) | OntoCore |

### Temporary Local Agent Facade (to be deprecated)

SignalHub currently maintains a local implementation (`managed_agents`, `agent_skills`, `agent_memories`) that substitutes for real AgentHub calls. This is a stopgap. See §8 TODO item S-2 for the migration plan.

---

## §2 · Exposed APIs (Inbound — what others call SignalHub)

Base URL: `http://{SIGNALHUB_HOST}:4180`

### 2.1 AgentHub Webhook Receiver (TODO)

**Endpoint**: `POST /api/webhooks/agenthub`  
**Status**: **P0 TODO — endpoint does not yet exist**  
**Source**: AgentHub env var `SIGNALHUB_WEBHOOK_URL=http://localhost:3000/api/webhooks/agenthub`

This endpoint receives signed webhook events from AgentHub.

Verification steps:
1. Read `X-AgentHub-Signature` header: `v1=<hex>`
2. Compute `HMAC-SHA256(SIGNALHUB_WEBHOOK_SECRET, rawBody)`
3. Compare hex digest in constant time; reject `401` if mismatch
4. Check `id` field against seen-IDs store; respond `200` and skip if already processed

#### Handled event: `execution.status_changed`
```json
{
  "id": "string (idempotency key — deduplicate on this)",
  "event": "execution.status_changed",
  "timestamp": "ISO-8601 string",
  "data": {
    "executionId": "string",
    "agentId": "string",
    "orgId": "string",
    "channelId": "string | null",
    "status": "completed | failed | paused_for_human",
    "output": {
      "text": "string",
      "citations": []
    }
  }
}
```

Action: If `channelId` is set, post `output.text` as a message in that channel. If `status == paused_for_human`, render a HITL approval card.

#### Handled event: `evolution.signal`
```json
{
  "id": "string (idempotency key)",
  "event": "evolution.signal",
  "timestamp": "ISO-8601 string",
  "data": {
    "orgId": "string",
    "period": "7d",
    "insights": [
      {
        "theme": "string",
        "summary": "string",
        "executionCount": "number",
        "importance": "number (0.0-1.0)"
      }
    ]
  }
}
```

Action: Surface insights to relevant workspace channels or admin dashboard.

Response for all webhook events: `200 OK` with `{"received": true}`.

### 2.2 OntoCore Knowledge Callback (existing)

**Endpoint**: `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback`  
**Auth**: `x-cognitive-os-signature: v1=<hex(HMAC-SHA256(KNOWLEDGE_CALLBACK_SHARED_SECRET, body))>`  
**Source**: OntoCore

Verify signature before processing. Idempotency: deduplicate on `id` field.

Handled event types: `ontologyConflict`, `knowledgeGapConfirmed`, `conceptCreated`, `conceptUpdated`, `memoryConsolidated`

See `CONTRACT-ONTOS.md §2.5` for full event schemas.

### 2.3 Knowledge Integration Query (existing)

**Endpoint**: `POST /api/workspaces/:workspaceId/knowledge-integration/query`  
**Auth**: JWT Bearer (workspace member)  
**Behavior**: SignalHub proxies this to OntoCore `POST /api/integrations/knowledge/query`, enriching with workspace context

Request:
```json
{
  "query": "string",
  "filters": {
    "domainId": "string (optional)",
    "projectId": "string (optional)"
  },
  "topK": "number (optional)"
}
```

Response: passthrough from OntoCore, augmented with workspace metadata.

### 2.4 HITL Human Input Passback (TODO)

**Endpoint**: `POST /api/executions/:executionId/approve` (proposed path — confirm with team)  
**Status**: P1 TODO  
**Behavior**: UI action that calls `POST {AGENTHUB_URL}/api/executions/:executionId/human-input` on behalf of the approving user

---

## §3 · Consumed APIs (Outbound — what SignalHub calls)

### 3.1 AgentHub — Create Execution

**Endpoint**: `POST {AGENTHUB_URL}/api/executions`  
**Auth**: `Authorization: Bearer <JWT>` (service account with `orgId` claim)  
**Current state**: Routed through local agent facade. **P0 TODO: replace with real AgentHub call.**

SignalHub assembles `ExecutionInput` before calling:

```json
{
  "agentId": "string — resolved from @agent mention or AI role config",
  "input": {
    "message": "string — the triggering user message",
    "history": "array — recent channel messages (default last 10)",
    "attachments": "array — file attachments if any",
    "injectedContext": [
      {
        "source": "signalhub_assets | context_fabric",
        "sourceId": "string",
        "title": "string",
        "content": "string"
      }
    ],
    "scopeContext": {
      "projectId": "string (optional — fetched from OntoCore; omit if unavailable)",
      "domainId": "string (optional)",
      "departmentId": "string (optional)",
      "companyId": "string (optional)"
    }
  },
  "channelId": "string — MUST be set; AgentHub echoes this in the webhook for reply routing"
}
```

Context packaging rules:
1. `message` = the triggering user message
2. `history` = last N messages from channel (configurable, default 10)
3. `attachments` = files uploaded in the message
4. `injectedContext` = relevant docs/assets from SignalHub's knowledge graph; use `source: 'signalhub_assets'`
5. `scopeContext` = fetched from `GET {ONTOCORE_URL}/api/org/{orgId}/scope-context` (TODO; omit if unavailable)
6. `channelId` = current channel ID — **never omit**

### 3.2 OntoCore — Knowledge Integration Query

**Endpoint**: `POST {COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL}/api/integrations/knowledge/query`  
**Auth**: `x-cognitive-os-service-account-id` + `x-cognitive-os-service-account-token`

See `CONTRACT-ONTOS.md §2.3` for full schema.

### 3.3 OntoCore — ScopeContext Resolution (TODO)

**Endpoint**: `GET {ONTOCORE_URL}/api/org/{orgId}/scope-context`  
**Status**: P0 TODO — OntoCore endpoint not yet implemented

Until available, SignalHub omits `scopeContext` from `ExecutionInput`. AgentHub treats `scopeContext` as optional and continues without it.

---

## §4 · Data Models & ID Mapping

| ID / Field | SignalHub Role | Notes |
|---|---|---|
| `workspaceId` | SignalHub-internal identifier | Mapped to `orgId` in AgentHub/OntoCore calls; see P0 TODO S-3 |
| `channelId` | SignalHub-internal channel ID | Passed as-is in `CreateExecutionRequest`; echoed back in AgentHub webhook |
| `actorId` | User who triggered the agent | Becomes JWT `sub` claim in service account call to AgentHub |
| `agentId` | AgentHub-generated UUID | Mapped from SignalHub AI role config to AgentHub `agentId` |
| `executionId` | AgentHub-generated | Stored by SignalHub to correlate webhook events; enables HITL routing |
| `orgId` | OntoCore/AgentHub identifier | Treated as `workspaceId` until mapping is formally defined |

### Context Packaging Invariants

- `channelId` MUST be set in every `CreateExecutionRequest` — AgentHub routes the reply using it
- `scopeContext` is optional — omit if OntoCore scope-context API is unavailable
- SignalHub-originated context items use `source: 'signalhub_assets'`
- OntoCore-originated context items use `source: 'ontocore'` with `sourceId` = OntoCore `conceptId`

---

## §5 · Auth / Trust Model

| Direction | Mechanism | Env Var |
|---|---|---|
| SignalHub → AgentHub | JWT Bearer (service account) | `AGENTHUB_SERVICE_JWT` (TODO — to be added) |
| AgentHub → SignalHub (webhook) | HMAC-SHA256 verify | `SIGNALHUB_WEBHOOK_SECRET` |
| SignalHub → OntoCore (query) | Service account headers | `COGNITIVE_OS_SERVICE_ACCOUNT_ID`, `COGNITIVE_OS_SERVICE_ACCOUNT_TOKEN` |
| OntoCore → SignalHub (callback) | HMAC-SHA256 verify | `KNOWLEDGE_CALLBACK_SHARED_SECRET` |
| Users → SignalHub | JWT Bearer (user session) | Managed by SignalHub auth stack |
| Enterprise RBAC | Service account ID header | `x-cognitive-os-service-account-id` |

---

## §6 · End-to-End Sequences

### Sequence A: @Agent Mention → Execution → Reply

```
User      SignalHub                   OntoCore           AgentHub
  |           |                          |                   |
  | @agent    |                          |                   |
  |---------->|                          |                   |
  |           | GET /api/org/{orgId}/    |                   |
  |           |   scope-context (TODO)  |                   |
  |           |------------------------->|                   |
  |           | {scopeContext}           |                   |
  |           |<-------------------------|                   |
  |           |                                              |
  |           | POST /api/executions                         |
  |           | {agentId, input, channelId}                  |
  |           |--------------------------------------------->|
  |           | 201 {executionId}                            |
  |           |<---------------------------------------------|
  |           |                                              |
  |           |  [AgentHub runs, calls OntoCore /query]      |
  |           |                                              |
  |           | POST /api/webhooks/agenthub (TODO)           |
  |           | execution.status_changed                     |
  |           | X-AgentHub-Signature                         |
  |           |<---------------------------------------------|
  |           |                          |                   |
  | reply     |                          |                   |
  |<----------|                          |                   |
```

### Sequence B: Knowledge Query → OntoCore Callback

```
User      SignalHub                   OntoCore
  |           |                          |
  | knowledge |                          |
  | query     |                          |
  |---------->|                          |
  |           | POST /api/integrations/  |
  |           |   knowledge/query        |
  |           |------------------------->|
  |           | {results, interactionId} |
  |           |<-------------------------|
  | results   |                          |
  |<----------|    [async — OntoCore detects knowledge gap]
  |           |                          |
  |           | POST .../knowledge-      |
  |           |   platform-callback      |
  |           | {event:                  |
  |           |  "knowledgeGapConfirmed"} |
  |           |<-------------------------|
  | gap alert |                          |
  |<----------|                          |
```

---

## §7 · Versioning

| Field | Value |
|---|---|
| Contract version | v0.1.0-draft |
| SignalHub API version | v1 (implied by existing route structure) |
| Legacy name | "Cognitive OS" — code paths retain `cognitive-os` segments until planned migration |
| Breaking change policy | Increment contract minor version; notify counterpart teams ≥2 weeks before |

---

## §8 · SignalHub TODO List

### P0 — Required before any real integration

| # | Item | Owner |
|---|---|---|
| S-1 | Implement `POST /api/webhooks/agenthub` with HMAC-SHA256 verification and idempotency deduplication | SignalHub team |
| S-2 | Replace local Agent facade (`managed_agents`, `agent_skills`, `agent_memories`) with real calls to `POST {AGENTHUB_URL}/api/executions` | SignalHub team |
| S-3 | Define and document `workspaceId` ↔ `orgId` mapping rule (1:1 or 1:many); implement mapping logic | Cross-team |
| S-4 | Implement `channelId` passback in execution requests and verify reply routing works end-to-end via webhook | SignalHub team |
| S-5 | Exchange and configure `SIGNALHUB_WEBHOOK_SECRET` with AgentHub team (shared HMAC secret) | SignalHub + AgentHub |

### P1 — Required before production readiness

| # | Item | Owner |
|---|---|---|
| S-6 | Implement HITL approval card UI triggered by `status == paused_for_human` webhook event | SignalHub team |
| S-7 | Implement `POST /api/executions/:executionId/approve` that calls AgentHub HITL endpoint | SignalHub team |
| S-8 | Implement ScopeContext pre-fetch from OntoCore before each AgentHub execution call (once `GET /api/org/{orgId}/scope-context` is available) | SignalHub team |
| S-9 | Implement `evolution.signal` ingestion and surface insights in workspace (notification, dashboard, or channel post) | SignalHub team |
| S-10 | Plan and execute code path migration from `cognitive-os` → `signalhub` naming convention | SignalHub team |

### P2 — Nice to have

| # | Item | Owner |
|---|---|---|
| S-11 | Add streaming support for long-running executions (progressive output via SSE or WebSocket) | SignalHub team |
| S-12 | Add execution status polling fallback for cases where webhook delivery fails | SignalHub team |
