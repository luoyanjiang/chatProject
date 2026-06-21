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

The worker-health endpoint returns `ok`, `status`, component health, compact failure signals and queue/dead-letter counts. In enterprise mode it requires `audit.read` on `audit:worker-health:{workspaceId}`.

## NexaOS Integration Smoke Lane

Run `npm run smoke:nexaos-integrations` from `apps/cognitive-os` before wiring real AgentHub, OntoCore, Slack or Jira credentials. The smoke lane uses the canonical SignalHub backend handler, an in-memory workspace/resource repository, HMAC-signed sample GitHub/Jira/AgentHub/OntoCore payloads, and fake AgentHub/Slack/Jira fetch implementations. It verifies:

- `POST /api/webhooks/github` maps a merged PR into a high-certainty AgentHub execution.
- `POST /api/webhooks/agenthub` routes a completed execution back into the originating channel.
- `POST /api/webhooks/jira` maps a released issue into a high-certainty AgentHub execution.
- `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback` accepts `ontologyChangeTaskCreated` and fans out to Slack and Jira adapters.

This is a local contract smoke test, not a live external-system acceptance test. After it passes, repeat the same path against sandbox secrets and real webhook delivery before production rollout.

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
- Authorization denial spikes.

## Triage

1. Open `/api/workspaces/:workspaceId/worker-health` and confirm whether the failing component is workflow outbox, connector worker, project status polling or approvals.
2. For workflow outbox dead-letter items, inspect `workflow_outbox_items` and `workflow_outbox_worker_runs`; confirm idempotency key, attempts, `lastErrorMessage` and `blockedReason`.
3. For connector failures, inspect `connector_jobs`, `connector_worker_runs` and persisted receipts. Jira failures usually require checking auth, project key, issue type map or field map.
4. For stale worker heartbeat, restart the loop process and confirm the latest run updates `heartbeatAt` and `leaseExpiresAt`.
5. For repeated authorization denials, export audit logs and review service account role bindings.

Do not manually delete dead-letter records. Resolve the root cause, record the operator action in audit notes, then replay or enqueue a corrected intent.
