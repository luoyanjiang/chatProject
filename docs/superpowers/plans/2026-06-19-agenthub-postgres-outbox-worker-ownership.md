# AgentHub Postgres Outbox Worker Ownership Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the repo verified feature-slice workflow or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent the standalone Postgres workflow outbox worker from silently processing AgentHub outbound execution items as generic successes.

**Architecture:** Route AgentHub outbound side effects explicitly through the backend worker cycle for now. The standalone `npm run worker:outbox:postgres` command keeps ownership of generic workflow outbox state transitions, but excludes `targetSystem: "agenthub"` from claim. A worker run with reserved AgentHub items records an audit note so operators can see why queue depth remains open. This avoids two worker entrypoints competing for the same external AgentHub execution.

**Interaction and operations principles:**

- Scenario-triggered: the audit note appears only when open AgentHub outbox items exist.
- Condition-triggered: generic outbox items continue to process normally; AgentHub items are excluded only by target system.
- Progressive disclosure: the detail lives in the worker run audit trail and queue-depth counters, not as always-visible UI text.
- Ownership clarity: AgentHub external dispatch remains in backend worker cycle until a shared dispatch module is extracted.

## Files

- Modify: `apps/cognitive-os/server/postgresWorkflowOutboxWorker.test.ts`
  - Add RED coverage for reserved AgentHub items.
- Modify: `apps/cognitive-os/server/postgresResourceRepository.ts`
  - Let workflow outbox claim exclude reserved target systems.
- Modify: `apps/cognitive-os/server/postgresWorkflowOutboxWorker.ts`
  - Exclude `agenthub` by default.
  - Count reserved AgentHub open items and append an audit entry to the run.
- Modify: `docs/nexaos-integration-productionization-plan.md`
  - Update the AgentHub outbound gap from "ambiguous standalone CLI" to "explicitly backend-worker owned; live sandbox still pending."
- Modify: `docs/production-persistence-deployment-design.md`
  - Document that the standalone Postgres outbox worker reserves AgentHub items for backend worker cycle.

## Task 1: RED Test

- [x] **Step 1: Add a reserved AgentHub ownership test**

In `postgresWorkflowOutboxWorker.test.ts`:

- Seed one open AgentHub item and one generic outbox item.
- Run `runPostgresWorkflowOutboxWorkerBatch`.
- Assert the SQL claim excludes `agenthub`.
- Assert the generic item is processed.
- Assert the AgentHub item is not persisted as succeeded/failed/dead-letter by this worker.
- Assert the worker run audit trail mentions AgentHub dispatch is reserved for backend worker cycle.

- [x] **Step 2: Run focused test and confirm RED**

```bash
cd apps/cognitive-os
npm test -- server/postgresWorkflowOutboxWorker.test.ts -t "reserves AgentHub"
```

Expected: FAIL because the claim query does not exclude AgentHub and the worker run has no ownership audit note yet.

## Task 2: Exclude AgentHub Claims

- [x] **Step 1: Add claim exclusion option**

Add `excludedTargetSystems?: WorkflowOutboxTargetSystem[]` to the Postgres workflow outbox claim options.

- [x] **Step 2: Add SQL filter**

When exclusions are present, claim only rows whose `row_data->>'targetSystem'` is not in the excluded set.

- [x] **Step 3: Pass reserved target systems from standalone worker**

Default `runPostgresWorkflowOutboxWorkerBatch` to exclude `['agenthub']` unless overridden for tests/future extraction.

## Task 3: Operator Evidence

- [x] **Step 1: Count reserved AgentHub open items**

Query open `workflow_outbox_items` with `targetSystem = 'agenthub'`.

- [x] **Step 2: Add audit note**

If the count is non-zero, append a `batch_completed` audit entry to the worker run explaining that AgentHub outbox dispatch is owned by backend worker cycle.

- [x] **Step 3: Keep queue metrics honest**

Keep queue depth counters across all open items so operators still see that work remains pending.

## Task 4: Docs And Verification

- [x] **Step 1: Update integration productionization plan**

Move the standalone CLI ambiguity out of "remaining gap" and document the current explicit ownership rule.

- [x] **Step 2: Focused verification**

```bash
cd apps/cognitive-os
npm test -- server/postgresWorkflowOutboxWorker.test.ts -t "reserves AgentHub"
npm test -- server/postgresWorkflowOutboxWorker.test.ts
git diff --check
```

- [x] **Step 3: Full verification**

```bash
cd apps/cognitive-os
npm run build
npm run lint
npm test
```

- [x] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/server/postgresResourceRepository.ts apps/cognitive-os/server/postgresResourceRepository.test.ts apps/cognitive-os/server/postgresWorkflowOutboxWorker.ts apps/cognitive-os/server/postgresWorkflowOutboxWorker.test.ts docs/nexaos-integration-productionization-plan.md docs/production-persistence-deployment-design.md docs/superpowers/plans/2026-06-19-agenthub-postgres-outbox-worker-ownership.md
git commit -m "fix: reserve AgentHub outbox for backend worker"
git checkout main
git pull --ff-only
git merge --no-ff codex/agenthub-postgres-outbox-worker -m "Merge AgentHub outbox worker ownership"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/agenthub-postgres-outbox-worker
```

Expected: `main...origin/main` clean after push.
