# Cognitive OS Production Worker Runbook

## Scope

This runbook covers the Postgres-backed worker processes that operate the durable workflow outbox and project-management connector queues.

## Processes

- API service: `npm run backend`
- Database release job: `npm run db:release`
- Workflow outbox loop: `npm run worker:outbox:postgres:loop`
- Connector loop: `npm run worker:connector:postgres:loop`
- One-shot workflow outbox batch: `npm run worker:outbox:postgres`
- One-shot connector batch: `npm run worker:connector:postgres`
- Local NexaOS integration smoke lane: `npm run smoke:nexaos-integrations`

## Required Environment

- Copy `.env.production.example` to `.env.production` and replace secret placeholders before running the Compose topology.
- `DATABASE_URL`: Postgres connection string.
- `DB_RELEASE_LOCK_KEY`: Postgres advisory lock key for the one-shot release job.
- `TENANT_ID`: tenant scope, defaults to `default`.
- `WORKSPACE_ID`: workspace scope, defaults to `default`.
- `OUTBOX_WORKER_ID`: stable workflow worker id.
- `CONNECTOR_WORKER_ID`: stable connector worker id.
- `WORKER_LOOP_POLL_INTERVAL_MS`: active poll interval, defaults to `1000`.
- `WORKER_LOOP_IDLE_BACKOFF_MS`: backoff after idle cycles, defaults to `5000`.
- `WORKER_LOOP_MAX_FAILURES`: consecutive failure stop threshold, defaults to `3`.
- `WORKER_LOOP_MAX_CYCLES`: optional finite cycle limit for smoke jobs.
- `WORKER_LOOP_STOP_AFTER_IDLE_CYCLES`: optional idle limit for drain jobs.

## Compose Topology

The reference production topology is in `ops/docker-compose.production.yml`.

The compose file builds the local SignalHub image from `apps/cognitive-os/Dockerfile`
and tags it as `${COGNITIVE_OS_IMAGE:-cognitive-os:latest}`. The same image runs
the API, database release job, workflow outbox worker, connector worker, and the
optional frontend preview service.

It runs:

- `db-release`: one-shot `npm run db:release`, protected by a Postgres advisory lock and completed before services start.
- `api`: Cognitive OS backend API.
- `outbox-worker`: `npm run worker:outbox:postgres:loop`.
- `connector-worker`: `npm run worker:connector:postgres:loop`.
- `postgres`: durable resource rows and typed worker fact tables.
- `redis`: queue/cache placeholder for the durable queue layer.
- `prometheus`: scrapes `/api/workspaces/default/metrics` and loads `ops/prometheus-alerts.yml`.
- Optional `web` profile: `npm run preview`, serving the built frontend on
  `COGNITIVE_OS_PREVIEW_PORT` and proxying `/api` to the API service.

Typical bootstrap:

```bash
cp .env.production.example .env.production
docker compose -f ops/docker-compose.production.yml build
npm run db:release
npm run db:seed:demo
docker compose -f ops/docker-compose.production.yml up -d
```

For real production, let the Compose `db-release` service or an equivalent deployment release phase run `npm run db:release` before starting API and workers. Replace the demo seed with tenant/workspace provisioning.

## Probes

- `GET /api/health`: process liveness, migration catalog and repository mode.
- `GET /api/readiness`: local configuration readiness without secret leakage.
- `GET /api/workspaces/:workspaceId/worker-health`: workspace worker health summary.
- `GET /api/workspaces/:workspaceId/metrics`: Prometheus text metrics.
- `POST /api/workflow-outbox/:itemId/retry`: operator replay for failed, blocked or dead-letter workflow outbox items.
- `POST /api/connector-jobs/:jobId/retry`: operator replay for failed, blocked or dead-letter project-management connector jobs.

The worker-health endpoint returns `ok`, `status`, component health, compact failure signals and queue/dead-letter counts. Components include workflow outbox, connector worker, NexaOS AgentHub/OntoCore integration, project status and approvals. In enterprise mode it requires `audit.read` on `audit:worker-health:{workspaceId}`.

## NexaOS Integration Smoke Lane

Run `npm run smoke:nexaos-integrations` from `apps/cognitive-os` before wiring real AgentHub, OntoCore, Slack or Jira credentials. The smoke lane uses the canonical SignalHub backend handler, an in-memory workspace/resource repository, HMAC-signed sample GitHub/Jira/AgentHub/OntoCore payloads, and fake AgentHub/Slack/Jira fetch implementations. It verifies:

- `POST /api/webhooks/github` maps a merged PR into a high-certainty AgentHub execution.
- `POST /api/webhooks/agenthub` routes a completed execution back into the originating channel.
- `POST /api/webhooks/jira` maps a released issue into a high-certainty AgentHub execution.
- `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback` accepts `ontologyChangeTaskCreated` and fans out to Slack and Jira adapters.

This is a local contract smoke test, not a live external-system acceptance test. After it passes, repeat the same path against sandbox secrets and real webhook delivery before production rollout.

## NexaOS Integration Audit Export

Use `GET /api/workspaces/:workspaceId/audit/export` with the following query filters when an operator needs evidence for AgentHub, OntoCore, Slack or Jira integration incidents:

- `integration=agenthub`: AgentHub outbound execution and HITL passback evidence recorded by SignalHub.
- `integration=ontocore`: OntoCore callback receipt, review-card, and callback fan-out audit rows stored locally by SignalHub.
- `integration=slack_fanout`: Slack notification fan-out outcomes for OntoCore callback review cards.
- `integration=jira_fanout`: Jira task fan-out outcomes for OntoCore callback review cards.

Canvas/List governance exports also support `governance=work_artifact`, `governanceSeverity=info|review|restricted`, `governanceExportEligibility=blocked|review_required|eligible`, and `governanceLegalHold=recommended|not_recommended`.

These exports are SignalHub-local operational evidence. They do not make SignalHub the owner of AgentHub execution truth, OntoCore ontology truth, Slack delivery truth, or Jira issue truth.

## NexaOS Incident Commands

Set the operator command environment before running incident commands:

```bash
export SIGNALHUB_API_BASE_URL="${SIGNALHUB_API_BASE_URL:-http://localhost:4180}"
export WORKSPACE_ID="${WORKSPACE_ID:-default}"
export OUTBOX_ITEM_ID="outbox-agent-run-agenthub-..."
export CONNECTOR_JOB_ID="connector-job-jira-..."
```

Export audit evidence for the failing integration before replaying work:

```bash
curl -fsS "$SIGNALHUB_API_BASE_URL/api/workspaces/$WORKSPACE_ID/audit/export?integration=agenthub"
curl -fsS "$SIGNALHUB_API_BASE_URL/api/workspaces/$WORKSPACE_ID/audit/export?integration=ontocore"
curl -fsS "$SIGNALHUB_API_BASE_URL/api/workspaces/$WORKSPACE_ID/audit/export?integration=slack_fanout"
curl -fsS "$SIGNALHUB_API_BASE_URL/api/workspaces/$WORKSPACE_ID/audit/export?integration=jira_fanout"
```

Replay a repaired workflow outbox item after AgentHub credentials, webhook routing, or downstream policy causes are fixed:

```bash
curl -fsS -X POST "$SIGNALHUB_API_BASE_URL/api/workflow-outbox/$OUTBOX_ITEM_ID/retry" \
  -H "content-type: application/json" \
  -d '{"workspaceId":"'"$WORKSPACE_ID"'","triggeredBy":"ops-admin","reason":"AgentHub integration cause repaired"}'
```

Replay a repaired connector job after Jira auth, project key, issue type, or field mapping causes are fixed:

```bash
curl -fsS -X POST "$SIGNALHUB_API_BASE_URL/api/connector-jobs/$CONNECTOR_JOB_ID/retry" \
  -H "content-type: application/json" \
  -d '{"workspaceId":"'"$WORKSPACE_ID"'","triggeredBy":"ops-admin","reason":"Jira connector cause repaired"}'
```

Use these production placeholders to route incidents and define local response thresholds until the live on-call service owns paging:

- `SIGNALHUB_AGENTHUB_ESCALATION_CONTACT`: AgentHub/runtime integration owner.
- `SIGNALHUB_ONTOCORE_ESCALATION_CONTACT`: OntoCore callback, review-card, or ontology fan-out owner.
- `SIGNALHUB_JIRA_ESCALATION_CONTACT`: Jira connector or delivery handoff integration owner.
- `SIGNALHUB_AGENTHUB_DEAD_LETTER_SLO_MINUTES`: maximum tolerated AgentHub dead-letter age before escalation.
- `SIGNALHUB_AGENTHUB_HITL_PENDING_SLO_MINUTES`: maximum tolerated human-input pending window before operator follow-up.
- `SIGNALHUB_ONTOCORE_FANOUT_FAILURE_SLO_MINUTES`: maximum tolerated Slack/Jira fan-out failure window before escalation.
- `SIGNALHUB_ONTOCORE_CALLBACK_REPLAY_SLO_COUNT`: callback replay count that should trigger OntoCore delivery investigation.

## Dead-Letter Replay

Use `POST /api/workflow-outbox/:itemId/retry` only after the root cause is fixed. The request requires `operations.manage` on `operations:workflow-outbox:{workspaceId}`. The replay resets the item to `queued`, clears lease/dead-letter/blocking fields, sets `replayedBy`, `replayedAt`, `replayReason`, increments `replayCount`, and writes a `workflow_outbox.item_replayed` audit event.

Use `POST /api/connector-jobs/:jobId/retry` after connector configuration, Jira permissions, field mapping, or external dependency issues are repaired. The request requires `operations.manage` on `operations:connector-jobs:{workspaceId}`. The replay resets the connector job to `queued`, clears lease/dead-letter/blocking/error fields, preserves any prior receipt for idempotent resume, records `replayedBy`, `replayedAt`, `replayReason`, increments `replayCount`, and writes a `connector.job_replayed` audit event.

## Graceful Shutdown

The loop workers listen for `SIGTERM` and `SIGINT`. When a signal arrives, the worker finishes the current batch, skips the next sleep, and exits with `stoppedReason: "shutdown_signal"` and `shutdownRequested: true` in the final JSON summary.

During rolling deploys, give workers enough termination grace time to finish the largest configured batch. If a process is killed before the batch returns, any claimed rows become eligible again after their lease expires.

## Alerts

Load `ops/prometheus-alerts.yml` into Prometheus or Alertmanager-compatible tooling. The first production alert set covers:

- Critical worker health.
- Workflow outbox dead-letter items.
- Stale workflow worker heartbeat.
- Connector worker failed runs.
- Project status polling failures.
- AgentHub dead-lettered executions.
- AgentHub HITL pending longer than the alert window.
- OntoCore Slack/Jira fan-out failures.
- Authorization denial spikes.

NexaOS integration dashboards should also chart:

- `cognitive_os_nexaos_agenthub_operations{status="queued|retrying|dead_letter|succeeded|failed|hitl_pending|hitl_submitted"}`.
- `cognitive_os_nexaos_ontocore_operations{kind="callbacks_received|callback_replays|review_cards"}`.
- `cognitive_os_nexaos_ontocore_fanout{target="slack|jira",status="succeeded|failed|skipped"}`.

Treat AgentHub `dead_letter > 0`, long-lived `hitl_pending`, OntoCore callback replay spikes, or Slack/Jira fan-out failures as integration incidents. Confirm `components.nexaosIntegration` in worker-health and the matching audit export filter before replaying or escalating.

## Triage

1. Open `/api/workspaces/:workspaceId/worker-health` and confirm whether the failing component is workflow outbox, connector worker, NexaOS integration, project status polling or approvals.
2. For workflow outbox dead-letter items, inspect `workflow_outbox_items` and `workflow_outbox_worker_runs`; confirm idempotency key, attempts, `lastErrorMessage` and `blockedReason`.
3. For connector failures, inspect `connector_jobs`, `connector_worker_runs` and persisted receipts. Jira failures usually require checking auth, project key, issue type map or field map.
4. For stale worker heartbeat, restart the loop process and confirm the latest run updates `heartbeatAt` and `leaseExpiresAt`.
5. For repeated authorization denials, export audit logs and review service account role bindings.
6. For AgentHub HITL issues, export `integration=agenthub`, confirm the `agent.human_input_submitted` audit row, then verify the external AgentHub execution before replaying or asking the user to resubmit.
7. For OntoCore callback review gaps, export `integration=ontocore`, confirm `knowledge.callback_received`, review-card `channel.message_sent`, and the per-target fan-out audit rows.
8. For Slack/Jira fan-out incidents, export `integration=slack_fanout` or `integration=jira_fanout`, repair credentials, channel mapping, Jira project key, issue type, or field mapping before replaying any queued connector/outbox work.

Do not manually delete dead-letter records. Resolve the root cause, record the operator action in audit notes, then replay or enqueue a corrected intent.
