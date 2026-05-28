# Cognitive OS Agent Guide

This repository contains the Cognitive OS prototype: an AI-native opportunity incubation and project feasibility platform for organizations.

## Product Direction

Cognitive OS helps teams move from weak signals and tacit discussion to validated ideas, project initiation packages, production handoff, and post-launch learning.

The core loop is:

1. Create domain or project channels.
2. Discuss through IM-style channel conversations, shared posts, and AI expert collaborators.
3. Aggregate internal channel signals and external scan results into daily insight and idea candidates.
4. Promote promising ideas into dedicated idea detail pages.
5. Run AI-assisted research, feasibility analysis, and validation planning.
6. Generate project initiation packages and push them to project management systems such as Jira, Plane, Feishu, or Linear.
7. Receive production status callbacks, evaluate results, run retrospectives, and sync reliable learnings to the external knowledge platform.

The knowledge management and ontology platform is a separate system. Cognitive OS stores interaction records, evidence references, intake status, callback state, and operational audit trails. It does not own the stable enterprise ontology.

The external information scanner is also a separate service. Cognitive OS owns source governance, compliance gates, scanner job contracts, webhook result intake, digest review, and audit records.

## Repository Layout

- `apps/cognitive-os`: main Vite React app, domain model, mock API, backend service, adapters, workers, and tests.
- `apps/cognitive-os/server`: Node backend service, project-management adapters, Postgres repositories, durable workers, and service entrypoints.
- `apps/cognitive-os/src/domain`: domain types, selectors, workflow logic, RBAC, worker operations, callbacks, and mock API.
- `apps/cognitive-os/src/App.tsx`: current frontend shell and product views.
- `docs`: product requirements, contracts, architecture notes, and production design docs.
- `docs/contracts`: JSON schemas for scanner, knowledge platform, and project management callbacks.
- `docs/examples`: example packets for integration teams.

## Local Commands

Run commands from `apps/cognitive-os` unless noted otherwise.

```bash
npm install
npm run dev
npm run backend
npm test
npm run build
npm run lint
```

Useful service commands:

```bash
npm run db:migrate
npm run db:seed:demo
npm run worker:outbox:postgres
npm run worker:outbox:postgres:loop
npm run worker:connector:postgres
npm run worker:connector:postgres:loop
npm run jira-status-poll
```

Frontend backend mode:

```bash
VITE_COGNITIVE_OS_API_BASE_URL=http://127.0.0.1:4180 \
VITE_COGNITIVE_OS_WORKSPACE_ID=default \
npm run dev
```

## Development Rules

- Do not develop directly on `main`.
- Start each task on a feature branch.
- Run targeted tests while developing.
- Before merging, run on the feature branch:

```bash
npm test
npm run build
npm run lint
```

- Merge the feature branch back to `main`.
- Run the same verification on `main`.
- A task is not complete until `main` passes tests, build, and lint.
- Keep existing user or generated changes unless the user explicitly asks to revert them.
- Prefer small, production-shaped increments over broad rewrites.
- For UI work, preserve the current product direction: channel-first navigation, operational density, and admin controls inside Settings.

## Current Product Priorities

1. Worker productionization: durable run records, heartbeat, stale lease detection, retry, dead-letter, remediation, and operator visibility.
2. Jira production adapter: auth configuration, field mapping validation, repair guidance, receipts, webhook and polling callbacks.
3. Enterprise governance: tenant/workspace/user/group/service-account model, RBAC enforcement, audit export, and fine-grained data permissions.
4. External scanner governance: source policy gates, legal review flow, metadata-only mode, health, dedupe, and webhook result contract.
5. Knowledge platform integration: keep contract/client/mock layers ready; real deployment and live integration can happen later.
6. Postgres deployment: migrations, seed data, scoped repositories, queue workers, metrics, and runbook.

## Important Boundaries

- Jira is the first production-grade project management adapter. Plane, Feishu, Linear, and Generic adapters should remain compatible but should not distract from Jira hardening unless requested.
- Knowledge platform integration should not block other work until the external service is deployed.
- Scanner implementation belongs in a separately deployable service. This repository should keep reference clients, contracts, governance UI, and webhook intake.
- Avoid adding broad new abstractions unless they remove real duplication or match an existing local pattern.

## Recent Mainline Checkpoint

Latest known verified state before this handoff:

- Branch: `main`
- Verification: `npm test`, `npm run build`, and `npm run lint` passed.
- Recent work included Jira auth/secret settings and worker queue-depth telemetry fixes.
