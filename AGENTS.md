# SignalHub Agent Guide

This repository contains the SignalHub prototype: the enterprise communication, signal discovery, and opportunity recognition surface in NexaOS.

Legacy note: older docs, code paths, package names, and environment variables still use `Cognitive OS` or `apps/cognitive-os`. Treat those as implementation continuity names until a dedicated rename migration. Product-facing language should use:

```text
NexaOS
  - SignalHub
  - OntoCore
  - DeliveryHub
```

## Product Direction

SignalHub helps teams move from weak signals and tacit discussion to reviewed signal candidates, opportunity workspaces, decision drafts, project handoff intent, and post-launch learning feedback.

SignalHub also serves as the AI-native organizational context hub for NexaOS. It connects scattered system data, conversations, documents, lists, scanner outputs, delivery feedback, and external tool records by topic, domain, opportunity, and workflow context. Users should be able to use internal or external AI agents in this context, evaluate them through group interaction, propose improvements, recommend useful agents to others, and create personal agent workflows through a user-friendly SignalHub surface. Canonical agent registry, runtime governance, evaluation truth, and lifecycle management remain outside SignalHub, primarily in OntoCore or the dedicated agent management system.

The core loop is:

1. Create domain or project channels.
2. Discuss through IM-style channel conversations, shared posts, and AI expert collaborators.
3. Aggregate internal channel signals, external scan results, cross-system context records, and agent outputs into SignalCandidates and daily insight.
4. Review, cluster, and promote candidates into OntoCore-managed Signals and Opportunities.
5. Use SignalHub workspaces to frame opportunities, draft arguments, prepare business cases, and draft decisions against OntoCore refs.
6. Use AI agents against the shared context to draft, review, critique, summarize, and propose next actions, with human confirmation for writes.
7. Send approved decision and handoff intent through OntoCore policy/action contracts toward DeliveryHub or external project systems.
8. Receive delivery and production callbacks, evaluate outcomes, run retrospectives, and send learning proposals, agent feedback, and context improvement proposals back to OntoCore or the relevant management system.

OntoCore is a separate system and is the semantic, decision, action, memory, and governance core. SignalHub stores communication records, evidence references, draft workspaces, intake status, callback state, and operational audit trails. It does not own the stable enterprise ontology, official knowledge, final Decision truth, or company-level action permission model.

Agent management is also outside SignalHub's canonical ownership. SignalHub provides the user-facing agent usage, collaboration, feedback, recommendation, and personal-agent-workflow creation surfaces. Agent registry, policy, runtime credentials, model routing, evaluation records, and lifecycle controls belong to OntoCore or the dedicated agent management system.

DeliveryHub or external project systems own project execution. SignalHub may prepare handoff intent, connector payloads, receipts, and delivery feedback views; it does not own projects, issues, cycles, assignments, due dates, releases, incidents, or execution status truth.

The external information scanner is also a separate service. SignalHub owns source governance UI, compliance gates, scanner job contracts, webhook result intake, digest review, and audit records.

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
5. OntoCore integration: keep contract/client/mock layers ready; real deployment and live integration can happen later.
6. Postgres deployment: migrations, seed data, scoped repositories, queue workers, metrics, and runbook.

## Important Boundaries

- Jira is the first production-grade project management adapter. Plane, Feishu, Linear, and Generic adapters should remain compatible but should not distract from Jira hardening unless requested.
- OntoCore integration should not block other work until the external service is deployed.
- Scanner implementation belongs in a separately deployable service. This repository should keep reference clients, contracts, governance UI, and webhook intake.
- SignalHub must not claim canonical ownership of ReviewedSignal, Opportunity, BusinessCase, Decision, official ontology objects, durable memory, action permissions, or project execution state. Those belong to OntoCore and DeliveryHub according to `docs/nexaos-platform-boundary-and-naming.md`.
- Avoid adding broad new abstractions unless they remove real duplication or match an existing local pattern.

## Recent Mainline Checkpoint

Latest known verified state before this handoff:

- Branch: `main`
- Verification: `npm test`, `npm run build`, and `npm run lint` passed.
- Recent work included Jira auth/secret settings and worker queue-depth telemetry fixes.

## Imported Claude Cowork project instructions
