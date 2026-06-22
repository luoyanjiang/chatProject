# NexaOS Triad Docker Service Dependencies

This document lists SignalHub service dependencies for triad integration with AgentHub and OntoCore. Its purpose is to help the integration session decide which Docker services can be shared and which should stay system-specific.

Related integration handoff docs:

- [NexaOS Triad Integration Test Cases](./nexaos-triad-integration-test-cases.md)
- [Prompt For Triad Deployment Script Generation](./triad-deployment-script-prompt.md)

## SignalHub Runtime Scope

Repository path: `apps/cognitive-os`

Core runtime entries:

| Runtime | Command | Default port | Required for |
| --- | --- | --- | --- |
| Docker image | `REGISTRY=registry.lan:8088 TAG=latest docker compose -f apps/cognitive-os/ops/docker-compose.production.yml build` | none | API, workers, release job, optional frontend preview |
| Frontend dev server | `npm run dev` | Vite default `5173` | Local UI development |
| Frontend preview container | `npm run preview` through Compose `web` profile | `4173` | Optional production-built UI for triad demos |
| Backend API | `npm run backend` | `4180` | API mode, triad webhooks, Postgres mode, connector callbacks |
| Postgres migrations/release | `npm run db:migrate`, `npm run db:release` | none | Production-like Postgres setup |
| Demo seed | `npm run db:seed:demo` | none | Shared demo data in a new SignalHub database |
| Workflow outbox worker | `npm run worker:outbox:postgres:loop` | none | Durable external-action/outbox processing |
| Connector worker | `npm run worker:connector:postgres:loop` | none | Durable Jira/Generic connector jobs |
| Jira polling worker | `npm run jira-status-poll` | none | Optional Jira status sync |
| Integration smoke | `npm run smoke:nexaos-integrations` | none | Contract smoke checks |

## Shared Docker Services

| Service | Required by SignalHub | Can be shared across triad | Notes |
| --- | --- | --- | --- |
| Postgres 16 | Required for production-like `RESOURCE_REPOSITORY_MODE=postgres` | Yes, as one cluster; prefer a dedicated database or schema/search_path per system | SignalHub migrations create unqualified tables such as `resource_rows`, `audit_events`, `workflow_outbox_items`, `connector_jobs`, and worker run tables. To avoid name collisions, do not point AgentHub/OntoCore at the same database/schema unless table ownership is already partitioned. |
| Redis 7 | Optional | Yes | SignalHub currently uses Redis for AgentHub webhook idempotency through `REDIS_URL`. Keys are prefixed `nexaos:webhook:seen:`. If absent or unavailable, SignalHub logs a warning and accepts duplicates. |
| Object storage | Future/optional | Yes | Production design expects object storage for attachments, exports, and external scan raw references, but current local runtime does not require it. |
| Prometheus/Grafana | Optional operations | Yes | Compose sample includes Prometheus. SignalHub exposes metrics at `/api/workspaces/:workspaceId/metrics` and worker health at `/api/workspaces/:workspaceId/worker-health`. |
| Reverse proxy | Optional | Yes | Recommended to keep frontend/API same-origin and route `/api` to SignalHub backend. |

## System-Specific Services

| Service | Owner | SignalHub expectation |
| --- | --- | --- |
| AgentHub API/runtime | AgentHub | SignalHub calls AgentHub through `AGENTHUB_API_URL` or `AGENTHUB_URL` and receives webhook callbacks at `/api/webhooks/agenthub`. SignalHub does not deploy AgentHub runtime. |
| OntoCore API/callbacks | OntoCore | SignalHub accepts callbacks and may call knowledge/OntoCore integration endpoints. SignalHub does not deploy OntoCore ontology, policy, or memory stores. |
| DeliveryHub / project execution | DeliveryHub or external tools | SignalHub stores handoff intent and receipts. Project truth stays external. |
| External scanner | Scanner service | SignalHub owns governance UI/contracts and result intake, not crawler execution. |
| Jira | Atlassian or test stub | Optional connector target; only needed for Jira adapter/polling integration. |

## Recommended Triad Compose Shape

Use a single shared infrastructure compose for common services:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: nexaos
      POSTGRES_PASSWORD: nexaos
      POSTGRES_DB: nexaos
    ports:
      - "5432:5432"
    volumes:
      - nexaos-postgres:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes
    ports:
      - "6379:6379"
    volumes:
      - nexaos-redis:/data

volumes:
  nexaos-postgres:
  nexaos-redis:
```

Then let each system run its own app/API/worker containers and connect to shared services with separate database names or schemas.

For SignalHub, the existing production compose sample is:

```text
apps/cognitive-os/ops/docker-compose.production.yml
```

That sample builds `apps/cognitive-os/Dockerfile` into
`${REGISTRY:-registry.lan:8088}/signalhub/cognitive-os:${TAG:-latest}` and uses the same image for
SignalHub `api`, `outbox-worker`, `connector-worker`, `db-release`, and the
optional `web` profile. It also includes `postgres`, `redis`, and `prometheus`.
In triad integration, remove or disable its `postgres` and `redis` services if
the shared triad compose already provides them.

SignalHub image build command:

```bash
REGISTRY=registry.lan:8088 TAG=latest docker compose -f apps/cognitive-os/ops/docker-compose.production.yml build
```

SignalHub production compose build:

```bash
cd apps/cognitive-os
docker compose -f ops/docker-compose.production.yml build
docker compose -f ops/docker-compose.production.yml up -d
docker compose -f ops/docker-compose.production.yml --profile web up -d
```

## SignalHub Environment Variables

Minimum production-like API mode:

```text
HOST=0.0.0.0
PORT=4180
RESOURCE_REPOSITORY_MODE=postgres
DATABASE_URL=postgres://nexaos:nexaos@postgres:5432/signalhub
TENANT_ID=tenant-local
WORKSPACE_ID=default
ENTERPRISE_TENANT_ID=tenant-local
ENTERPRISE_DEFAULT_ACTOR_ID=system
```

Frontend talking to backend:

```text
VITE_COGNITIVE_OS_API_BASE_URL=/
VITE_COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_PROXY_TARGET=http://api:4180
```

Shared Redis for webhook idempotency:

```text
REDIS_URL=redis://redis:6379
```

AgentHub integration:

```text
AGENTHUB_API_URL=http://agenthub:PORT
AGENTHUB_URL=http://agenthub:PORT
AGENTHUB_SERVICE_JWT=optional-service-token
AGENTHUB_WEBHOOK_SECRET=shared-hmac-secret-for-agenthub-webhooks
SIGNALHUB_WEBHOOK_SECRET=shared-hmac-secret-for-signalhub-callbacks
```

OntoCore / knowledge integration:

```text
ONTOCORE_CALLBACK_SECRET=shared-hmac-secret
KNOWLEDGE_CALLBACK_SHARED_SECRET=shared-hmac-secret
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL=http://ontocore:PORT
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID=signalhub-service
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES=viewer,knowledge_reader
```

Jira connector, optional:

```text
JIRA_BASE_URL=https://acme.atlassian.net
JIRA_DEPLOYMENT_KIND=cloud
JIRA_PROJECT_KEY=COPS
JIRA_EMAIL=ops@example.com
JIRA_API_TOKEN=secret
JIRA_WEBHOOK_SECRET=optional-webhook-secret
PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET=shared-hmac-secret
```

LLM / document Agent, optional:

```text
OPENAI_API_KEY=secret
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4.1-mini
DOCUMENT_AGENT_CHAT_COMPLETIONS_URL=optional-compatible-chat-completions-url
```

## Database Notes

SignalHub Postgres mode expects:

```bash
cd apps/cognitive-os
DATABASE_URL=postgres://nexaos:nexaos@postgres:5432/signalhub npm run db:migrate
DATABASE_URL=postgres://nexaos:nexaos@postgres:5432/signalhub TENANT_ID=tenant-local WORKSPACE_ID=default npm run db:seed:demo
```

Triad guidance:

- A shared Postgres server is fine.
- A shared physical database is only safe if each system has an isolated schema/search_path and migrations are confirmed schema-safe.
- The safest default is one Postgres container with separate databases: `signalhub`, `agenthub`, `ontocore`.
- SignalHub migration code currently assumes its tables are owned by SignalHub in the connected database/search_path.

## Ports And Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Liveness and migration inventory |
| `GET /api/readiness` | Local config readiness without exposing secrets |
| `GET /api/contracts/cognitive-os` | API contract snapshot |
| `POST /api/webhooks/agenthub` | AgentHub execution/evolution webhook intake |
| `POST /api/workspaces/:workspaceId/knowledge-integration/query` | OntoCore/knowledge query gateway |
| `POST /api/external-scanner/webhooks/results` | External scanner result intake |
| `GET /api/workspaces/:workspaceId/metrics` | Prometheus metrics |
| `GET /api/workspaces/:workspaceId/worker-health` | Worker health summary |

## Special Requirements

- SignalHub can run without Redis, but duplicate AgentHub webhook delivery may create duplicate downstream effects. For triad integration, share Redis and set `REDIS_URL`.
- SignalHub can run without Postgres in local mock/localStorage mode, but triad integration should use Postgres so callbacks, receipts, workers, and audit records survive restarts.
- Use the same HMAC secrets on both sides of each webhook pair. Do not reuse unrelated Jira/OntoCore/AgentHub secrets unless the integration owner explicitly chooses a shared secret policy.
- `COGNITIVE_OS_ALLOWED_ORIGINS` should be explicit when frontend/API are on different origins. Prefer same-origin `/api` routing through a reverse proxy.
- SignalHub stores external truth as projections, receipts, source refs, and local audit events. It should not share mutable canonical tables with OntoCore, AgentHub, or DeliveryHub.
- If triad deploys one shared Redis, no extra keyspace isolation is required for the current SignalHub idempotency keys. Add a deployment prefix before running multiple SignalHub instances against the same Redis.

## Quick Start With Shared Postgres And Redis

```bash
cd apps/cognitive-os

DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub npm run db:migrate
DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub TENANT_ID=tenant-local WORKSPACE_ID=default npm run db:seed:demo

HOST=0.0.0.0 \
PORT=4180 \
RESOURCE_REPOSITORY_MODE=postgres \
DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub \
REDIS_URL=redis://localhost:6379 \
TENANT_ID=tenant-local \
WORKSPACE_ID=default \
npm run backend
```

Optional workers:

```bash
DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub TENANT_ID=tenant-local WORKSPACE_ID=default npm run worker:outbox:postgres:loop
DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub TENANT_ID=tenant-local WORKSPACE_ID=default npm run worker:connector:postgres:loop
```
