# SignalHub Mainline Development Handoff

Date: 2026-06-22

This handoff is for continuing SignalHub development from another machine. It summarizes the project goal, product scenario, architecture, current progress, deployment shape, verification commands, and the source-of-truth documents to read first.

## 1. Current Checkout Target

Use the remote `main` branch after the handoff merge is pushed.

```bash
git clone git@github.com:luoyanjiang/chatProject.git
cd chatProject
git checkout main
git pull --ff-only
```

Implementation continuity names still use `apps/cognitive-os`, `COGNITIVE_OS_*`, and package name `cognitive-os`. Product-facing language should use:

```text
NexaOS
  - SignalHub
  - OntoCore
  - DeliveryHub
```

## 2. Product Goal

SignalHub is the NexaOS collaboration, signal discovery, opportunity recognition, and AI-native organizational context hub.

It should help teams:

- Work in domain/project channels with Slack-like conversations, threads, tabs, Canvas documents, Lists, huddles, activity queue, and workflow tools.
- Turn weak signals, messages, scanner results, callbacks, documents, Lists, and Agent outputs into reviewed signal candidates.
- Draft opportunity framing, arguments, business cases, and decision handoff intent against OntoCore references.
- Invoke internal or external agents inside SignalHub context, render citations/actions/HITL cards, and collect local feedback/recommendations.
- Receive DeliveryHub/Jira/project callbacks and production learning signals without owning project execution truth.

Boundary rule:

```text
SignalHub discovers and collaborates.
OntoCore decides and governs.
DeliveryHub commits, executes, and feeds back.
AgentHub runs agents and owns runtime truth.
```

## 3. Core Scenarios

1. **Channel collaboration**
   - Create domain/project channels.
   - Discuss through messages, threads, mentions, AI coworkers, Canvas, Lists, huddle notes, and Workflow Builder.
   - Keep interaction dense and low-noise: tabs, drawers, collapsed detail, conditional panels, compact cards, and clear unread/attention cues.

2. **Signal discovery and review**
   - Mark or derive SignalCandidates from channel messages, scanner callbacks, knowledge callbacks, Jira/project callbacks, and Agent outputs.
   - Review, dedupe, cluster, and promote toward OntoCore-managed Signals/Opportunities.

3. **Opportunity workspace**
   - Use SignalHub workspaces, Canvas docs, Lists, comments, source refs, backlinks, and source health cues to frame opportunities.
   - Keep official Opportunity, BusinessCase, and Decision truth in OntoCore.

4. **Agent collaboration loop**
   - Trigger AgentHub from mentions, message shortcuts, slash commands, and follow-up replies.
   - Package `message`, `history`, `attachments`, `injectedContext`, `scopeContext`, `channelId`, `requesterId`, and `agentId`.
   - Render `execution.replied` cards with text, citations, actions, feedback, and follow-up composer.
   - Route HITL decisions through SignalHub first, then pass back to AgentHub.

5. **Delivery and learning feedback**
   - Prepare handoff intent and connector payloads.
   - Store local receipts, callback states, audit trails, and learning proposal surfaces.
   - Do not own issues, cycles, assignments, due dates, releases, incidents, or execution status truth.

## 4. Repository Map

Main app:

- `apps/cognitive-os`: Vite React frontend, domain model, mock API, backend service, adapters, workers, tests.
- `apps/cognitive-os/src/App.tsx`: current frontend shell.
- `apps/cognitive-os/src/app`: route, state, and command wiring.
- `apps/cognitive-os/src/components`: SignalHub product surfaces.
- `apps/cognitive-os/src/domain`: domain types, selectors, RBAC, workflow logic, callbacks, mock API.
- `apps/cognitive-os/server`: Node backend, Postgres repositories, workers, Jira/project adapters, webhook handlers.
- `apps/cognitive-os/ops`: production compose, Prometheus, Nginx example.
- `docs`: product, contracts, plans, deployment, examples, and handoffs.

Important component areas:

- Channels and discussion: `ChannelsView.tsx`, `ChannelMessageBubble.tsx`, `ChannelThreadDrawer.tsx`.
- Canvas docs: `ChannelCanvasSurface.tsx`, `ChannelCanvasDocument*.tsx`, `channelCanvas*` domain helpers.
- Lists: `ChannelListsSurface.tsx`, `ChannelListTable.tsx`, `ChannelListHeaderToolbar.tsx`, `ChannelListItemDetailPanel.tsx`.
- Search/inbox: `SignalHubSearchView.tsx`, `SignalHubInboxView.tsx`, `signalHubSearch.ts`, `signalHubInboxModel.ts`.
- Workflow Builder and operations: `SlackWorkflowBuilderWorkspace.tsx`, `SignalHubWorkflowDashboard.tsx`, workflow domain modules.
- Agent surfaces: `AgentMarketplaceView.tsx`, `AgentManagementView.tsx`, `AgentOutputCard.tsx`, `ChannelMessageHumanInputActions.tsx`.
- Settings/governance/ops: `SettingsView.tsx`, `SettingsAuditPanel.tsx`, `WorkerOperationsOverviewPanel.tsx`, connector panels.

## 5. Local Development

Run commands from `apps/cognitive-os` unless noted otherwise.

```bash
npm install
npm run dev
npm run backend
npm test
npm run build
npm run lint
```

Frontend connected to local backend:

```bash
VITE_COGNITIVE_OS_API_BASE_URL=http://127.0.0.1:4180 \
VITE_COGNITIVE_OS_WORKSPACE_ID=default \
npm run dev
```

Backend/Postgres mode:

```bash
RESOURCE_REPOSITORY_MODE=postgres \
DATABASE_URL=postgres://nexaos:nexaos@localhost:5432/signalhub \
npm run backend
```

Useful service commands:

```bash
npm run db:migrate
npm run db:seed:demo
npm run worker:outbox:postgres:loop
npm run worker:connector:postgres:loop
npm run jira-status-poll
npm run smoke:nexaos-integrations
```

## 6. Deployment And Harbor Image Handoff

SignalHub now uses the internal Harbor naming convention for its self-built image:

```text
registry.lan:8088/signalhub/cognitive-os:<tag>
```

Production compose:

```text
apps/cognitive-os/ops/docker-compose.production.yml
```

The shared app image is:

```yaml
${REGISTRY:-registry.lan:8088}/signalhub/cognitive-os:${TAG:-latest}
```

The same image is used by:

- `api`
- `db-release`
- `outbox-worker`
- `connector-worker`
- optional `web` profile

Official infrastructure images are intentionally not pushed to Harbor by SignalHub:

- `postgres:16-alpine`
- `redis:7-alpine`
- `prom/prometheus:v2.55.1`

GitHub workflow:

```text
.github/workflows/build-images.yml
```

It runs on `self-hosted` runner for `push` to `main`, tags, and manual dispatch. Required GitHub secrets:

```text
HARBOR_ROBOT_USERNAME
HARBOR_ROBOT_TOKEN
```

Local image config check:

```bash
env_file=apps/cognitive-os/.env.production
created=0
if [ ! -e "$env_file" ]; then : > "$env_file"; created=1; fi
REGISTRY=registry.lan:8088 TAG=testtag docker compose -f apps/cognitive-os/ops/docker-compose.production.yml --profile web config --images
if [ "$created" = 1 ]; then rm -f "$env_file"; fi
```

Expected self-built image entries should include:

```text
registry.lan:8088/signalhub/cognitive-os:testtag
```

## 7. Current Progress Snapshot

Recent mainline work completed before this handoff:

- Workflow Builder plan/status documentation sync.
- Workflow dashboard and remediation visibility refinements.
- Fanout audit event focus and operator visibility improvements.
- Document source summary, source focus, source health, and unsourced block focus actions.
- Document backlinks compact trace.
- Huddle follow-up draft preview, composer bridge, and source refs.
- Huddle sedimentation tabs and source trace.
- AgentHub embedded usage, reply feedback, follow-up, HITL UI/passback, and contract documentation.
- Search answer trust trace and source quality disclosures.
- Unified activity queue deepening.
- Lists upgraded toward Notion/Slack database behavior:
  - item detail drawer and comments,
  - field filtering and sorting,
  - saved view tabs,
  - current-state saved view creation from toolbar,
  - saved view persistence through `ChannelList.views`.
- Harbor image publishing branch added:
  - standardized SignalHub image name,
  - CI build/push workflow,
  - triad deployment docs updated.

The top-vendor GAP plan has completed Tasks 1-20 as of this handoff. The next work should add or continue the next verified batch in:

```text
docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md
```

## 8. Current Gaps And Recommended Next Work

Near-term SignalHub-owned work:

1. Continue top vendor GAP implementation in small verified batches.
   - Keep each block spec-first.
   - Use compact, condition-triggered UI: tabs, drawers, popovers, disclosure panels, and low-noise badges.
   - Prefer channel-first operations over marketing-style pages.

2. Workflow Builder maturity.
   - Improve template library readiness, activity source filters, remediation checklists, test-run sandbox, and manager guardrails.
   - Keep execution receipts and retry/failure state visible in operations surfaces.

3. AgentHub conversation loop.
   - Keep SignalHub as the collaboration UI truth.
   - Verify `execution.replied`, follow-up packaging, HITL passback, citations/actions, and feedback projection against live AgentHub once triad environment is available.

4. Triad integration.
   - Integration is intentionally deferred until AgentHub/OntoCore environment exists.
   - Use `docs/nexaos-triad-integration-test-cases.md` and `docs/triad-deployment-script-prompt.md`.
   - Re-run callback fixtures for OntoCore knowledge callbacks and project-management callbacks after deployment.

5. Enterprise hardening.
   - Continue worker productionization, Jira adapter hardening, governance audit export, RBAC/data permissions, scanner governance, and Postgres deployment/runbook.

Out of scope for SignalHub:

- NotebookLM-style deep research notebook. That belongs in AgentHub.
- Canonical agent registry/runtime/evaluation truth.
- OntoCore ontology, memory, policy, official knowledge, final Decision truth.
- DeliveryHub project execution truth.

## 9. Architecture And Boundary Documents To Read First

Product and scope:

- `AGENTS.md`
- `docs/nexaos-platform-boundary-and-naming.md`
- `docs/signalhub-requirements/00-index.md`
- `docs/signalhub-requirements/13-slack-gap-product-plan.md`
- `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

Triad and deployment:

- `docs/nexaos-triad-docker-service-dependencies.md`
- `docs/nexaos-triad-integration-test-cases.md`
- `docs/triad-deployment-script-prompt.md`
- `apps/cognitive-os/ops/docker-compose.production.yml`
- `.github/workflows/build-images.yml`

Cross-system contracts:

- `docs/CONTRACT-SIGNALHUB.md`
- `docs/CONTRACT-PATCH-SIGNALHUB.md`
- `docs/contracts/agenthub-conversation-loop-v1.md`
- `docs/contracts/channel-workflow-agent-orchestration-v1.md`
- `docs/contracts/knowledge-platform-callback-v2.schema.json`
- `docs/contracts/project-management-status-callback.schema.json`
- `docs/contracts/external-scanner-result-v2.schema.json`

Persistence/backend:

- `docs/cognitive-os-data-model-and-persistence.md`
- `docs/production-persistence-deployment-design.md`
- `docs/production-rbac-tenancy-audit-design.md`
- `docs/cognitive-os-backend-service.md`

## 10. Development Rules For The Next Machine

- Do not develop directly on `main`.
- Start each task on a feature branch, preferably `codex/<short-task-name>`.
- Use TDD for feature or bugfix behavior.
- Run targeted tests while developing.
- Before merging to `main`, run from `apps/cognitive-os`:

```bash
npm test
npm run build
npm run lint
```

- Merge into `main`, then run the same three commands again on `main`.
- Push `main` only after verification passes.
- Keep unrelated user/generated changes; do not revert them unless explicitly asked.
- For UI work, preserve SignalHub style:
  - channel-first navigation,
  - compact operational density,
  - tabs/drawers/popovers/disclosures,
  - semantic CTAs,
  - visible receipts and auditability,
  - low information overload.

## 11. Fast Orientation Checklist

After pulling on the new machine:

```bash
git status --short --branch
cd apps/cognitive-os
npm install
npm run build
npm run lint
npm test
```

If Docker is available:

```bash
cd ../..
env_file=apps/cognitive-os/.env.production
created=0
if [ ! -e "$env_file" ]; then : > "$env_file"; created=1; fi
REGISTRY=registry.lan:8088 TAG=testtag docker compose -f apps/cognitive-os/ops/docker-compose.production.yml --profile web config --images
if [ "$created" = 1 ]; then rm -f "$env_file"; fi
```

Use this file as the starting handoff, then continue implementation from the top-vendor GAP plan unless a triad integration blocker or explicit user task interrupts the lane.
