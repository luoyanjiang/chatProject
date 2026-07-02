# Project Management P0 Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the remaining P0 gaps for SignalHub project management: deployment port conflict, maintainable project workbench boundaries, governed model-route agent execution, BRD Canvas fixed-block constraints, and a backend-ready lifecycle event model.

**Architecture:** Deliver P0 as five low-risk vertical slices. Keep the project management UI scenario-first while moving derived packet models out of `ProjectPriorityWorkbench`; add domain-level agent and lifecycle modules that can be used by the frontend now and by the backend command API later; keep deployment changes environment-driven and safe for existing stacks.

**Tech Stack:** React + TypeScript, Vite, Vitest, Docker Compose, existing SignalHub domain/resource patterns.

---

## Scope

### P0-1 Deployment Port Conflict

Change production compose so the Postgres host port defaults away from common local allocations and document `POSTGRES_PORT`.

### P0-2 Workbench Split

Extract the recently added 20-point packet builders from `ProjectPriorityWorkbench.tsx` into focused model modules:

- `projectTrackingDeliveryExecutionPacketModel.ts`
- `projectRetrospectiveLearningImpactPacketModel.ts`

This does not redesign UI. It reduces coupling and makes later extraction of scenario components safer.

### P0-3 Governed Project Management Agent

Add `projectManagementAgent.ts` as a route-aware agent run model for BRD review, priority parameter suggestion, tracking risk review, and retrospective synthesis. It must use `project_planning` agent model routes and expose blocked/ready/completed results without storing raw API keys.

### P0-4 Lifecycle Event Model

Add `projectLifecycleEvents.ts` with event creation, idempotency keys, audit refs, and a reducer that derives project lifecycle state from submitted/approved/prioritized/tracking/retrospective/archive events.

### P0-5 BRD Canvas Fixed Template Constraints

Keep existing deletion lock and add domain-level guard helpers for fixed BRD template blocks so future UI/backend mutations can reject destructive delete/cut operations consistently.

## Verification

Run targeted tests first, then:

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
```

Commit after all verification passes.
