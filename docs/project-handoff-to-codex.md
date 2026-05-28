# Project Handoff To Codex

## Purpose

This document prepares the current conversation-built Cognitive OS prototype for migration into a persistent Codex project.

Cognitive OS is an AI-native innovation platform for enterprise opportunity discovery, idea incubation, feasibility evaluation, project initiation, production handoff, and post-launch learning.

It is not the enterprise knowledge base itself. It connects bidirectionally with a separate knowledge management and ontology platform. It is also not the external crawler runtime. External scanning should run as an independently deployed service and return governed results to Cognitive OS.

## Current Repository State

- Main app: `apps/cognitive-os`
- Frontend: Vite + React + TypeScript
- Backend service: `apps/cognitive-os/server/nodeServer.ts`
- Domain layer: `apps/cognitive-os/src/domain`
- Primary docs: `docs`
- Production worker runbook: `apps/cognitive-os/docs/production-worker-runbook.md`
- Current default branch: `main`
- Current verification standard: `npm test`, `npm run build`, `npm run lint`

The current local repository has no Git remote configured yet. Before creating a Codex project, push this repository to a durable Git provider such as GitHub or GitLab.

## Suggested Codex Project Setup

Use the repository root as the Codex project root.

Use `apps/cognitive-os` as the default working directory for build and test commands.

Recommended commands:

```bash
npm install
npm test
npm run build
npm run lint
```

Recommended dev commands:

```bash
npm run dev
npm run backend
```

Recommended frontend backend mode:

```bash
VITE_COGNITIVE_OS_API_BASE_URL=http://127.0.0.1:4180 \
VITE_COGNITIVE_OS_WORKSPACE_ID=default \
npm run dev
```

Recommended migration flow:

```bash
git remote add origin git@github.com:<org>/<repo>.git
git push -u origin main
```

Then create a Codex project from that Git repository and set the default working directory to `apps/cognitive-os`.

## Product Model

The product currently follows this lifecycle:

1. Domain or project channel is created.
2. Humans and AI expert collaborators join the channel.
3. Channel discussion captures tacit knowledge through IM-style conversation, shared posts, and AI participation.
4. Daily insight combines channel content and external scanner signals.
5. Good knowledge or signals become idea candidates.
6. Channel admins can assign an idea owner.
7. Idea detail pages support discussion, AI research, feasibility analysis, evidence, assumptions, and validation planning.
8. Feasible ideas become project initiation packages.
9. Project packages are handed off to production systems such as Jira or Plane.
10. Production status writes back to Cognitive OS.
11. The system evaluates outcomes and organizes retrospectives.
12. Reliable learnings and interaction records are synced to the external knowledge platform.

## Major Completed Areas

- Channel tree navigation with domain channels, project channels, and channel management.
- Channel IM discussion, participants, AI role entry, invitations, join and follow behavior.
- Daily insight, opportunity radar, idea pool, research, validation, project package, handoff, work orders, and review learning views.
- External scanner boundary docs, source governance, compliance gates, scanner health, and webhook result contract.
- Knowledge platform contract docs, callback/HMAC patterns, intake sync examples, and client/mock layers.
- Generic, Plane, and Jira project management adapter foundations.
- Jira Cloud/Data Center abstraction, field mapping settings, repair guidance, auth mode, and secret-ref configuration.
- Backend resource model, command APIs, mock resource repository, Postgres repository direction, typed tables, and durable worker skeletons.
- Workflow outbox and connector worker operations visibility, retry, dead-letter, remediation, metrics, and queue-depth telemetry.
- RBAC role binding management, audit export entrypoints, scanner source compliance governance, and enterprise access design.

## Current Gaps

- Real production authentication and OIDC/JWT are not fully wired into the app shell.
- User, group, service account, and AI principal management still need deeper UI and backend enforcement.
- Jira adapter still needs live field discovery UX, credential validation against real tenants, webhook installation management, and richer repair flows.
- Knowledge platform real integration should wait until the external service is deployed.
- External scanner worker should be developed in a separate service using the existing contracts.
- Postgres workers need stronger runtime behavior: running-state persistence, heartbeat updates, stale lease recovery, and operational run reconciliation.
- Deployment topology needs final environment templates, secrets management, monitoring dashboards, and production runbook hardening.

## Near-Term Backlog

### P0: Worker Production Runtime

- Persist worker run records at batch start with `running` status.
- Update heartbeat during long batches.
- Mark runs completed, completed with errors, or stale.
- Surface stale workers and expired leases in operations.
- Add run reconciliation for worker crashes.

### P1: Jira Production Adapter

- Add real credential validation paths for Cloud and Data Center.
- Add field discovery and project metadata checks.
- Turn validation repair actions into guided admin UI.
- Improve idempotent rerun receipts and partial success recovery.
- Harden webhook and polling fallback state sync.

### P2: Enterprise Governance

- Deepen role binding CRUD with user, group, service account, and AI principal targets.
- Enforce tenant and workspace scope through all resource and command APIs.
- Add fine-grained channel, idea, project package, scanner, connector, and knowledge permissions.
- Expand audit export filters and compliance evidence chains.

### P3: Scanner And Knowledge Integration Readiness

- Keep scanner source governance and webhook contract stable.
- Provide OpenAPI/schema/example packets for the external scanner project.
- Keep knowledge platform contract tests and mock server ready.
- Wire the uploaded external knowledge API only when the service is deployed.

## Engineering Rules To Preserve

- Always develop on a feature branch.
- Test the feature branch before merging.
- Merge back to `main`.
- Run tests, build, and lint on `main`.
- Only consider a task complete after `main` passes.
- Prefer `rg` for searching.
- Use `apply_patch` for manual file edits.
- Do not revert user changes unless explicitly asked.
- Keep changes scoped to the request and current architecture.

## Useful References

- Product design: `docs/cognitive-os-innovation-platform-product-design.md`
- PRD: `docs/ai-native-org-cognitive-os-prd.md`
- Backend service: `docs/cognitive-os-backend-service.md`
- API contract: `docs/cognitive-os-api-contract.md`
- Persistence design: `docs/cognitive-os-data-model-and-persistence.md`
- Scanner contract: `docs/production-contracts-external-scanner.md`
- Knowledge contract: `docs/production-contracts-knowledge-platform.md`
- Jira contract: `docs/production-contracts-jira-adapter.md`
- RBAC design: `docs/production-rbac-tenancy-audit-design.md`
- Deployment design: `docs/production-persistence-deployment-design.md`
