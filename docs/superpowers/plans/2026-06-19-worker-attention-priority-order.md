# Worker Attention Priority Order Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the repo verified feature-slice workflow or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Order Worker anomaly queue rows by operational urgency so critical rows are seen first without adding more default content to the Jobs page.

**Architecture:** Keep this entirely in `WorkerOperationsOverviewPanel`. `WorkerOperationsOverview` remains the source of truth for worker counts and remediation counts. The panel adds a local `priority` score to visible attention rows, sorts those rows before rendering, and leaves drawer state, remediation actions, backend contracts, connector retry behavior, and worker health probes unchanged.

**Interaction principles:**

- Scenario-triggered: sorting only applies when multiple Worker anomaly rows are visible.
- Condition-triggered: critical signals (`deadLetter`, failed run, stale worker, unresolved remediation) outrank retry-only signals.
- Compact by default: no new always-visible explanation text; the queue simply shows the most urgent row first.
- Stable and predictable: ties preserve the existing row order.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add `priority` to `WorkerAttentionRow`.
  - Compute row-local priority from already available summary counts.
  - Sort visible rows by descending priority before rendering.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Add a focused DOM-order test where Connector Worker critical state must appear before Outbox retry-only state.
- Modify: `docs/superpowers/plans/2026-06-19-worker-attention-priority-order.md`
  - Track this spec and verification results.

## Task 1: RED Test

- [x] **Step 1: Add a priority ordering test**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, add a test:

- Build an Outbox item that is `failed` with `nextAttemptAt` already due, so Outbox Worker is visible from retry-only state.
- Add a Connector Worker run with `status: 'completed_with_errors'` and `failedCount: 1`, so Connector Worker is critical.
- Assert that `Worker 异常队列` contains two rows.
- Assert first row text contains `Connector Worker`.
- Assert second row text contains `Outbox Worker`.

- [x] **Step 2: Run focused test and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "orders worker attention rows"
```

Expected: FAIL because the panel currently renders Outbox before Connector based on static candidate array order.

## Task 2: Priority Sort

- [x] **Step 1: Add row priority**

In `WorkerOperationsOverviewPanel.tsx`, add:

```tsx
priority: number;
```

to `WorkerAttentionRow`.

- [x] **Step 2: Compute Outbox priority**

Use existing counts only:

```tsx
priority:
  operationsOverview.workflowWorkerDeployment.deadLetterCount * 100 +
  operationsOverview.workflowWorkerDeployment.failedRunCount * 80 +
  operationsOverview.workflowWorkerDeployment.staleWorkerCount * 60 +
  operationsOverview.workflowWorkerDeployment.retryCount * 10,
```

- [x] **Step 3: Compute Connector priority**

Use existing counts only:

```tsx
priority:
  operationsOverview.connectorWorkerDeployment.deadLetterCount * 100 +
  operationsOverview.connectorWorkerDeployment.failedRunCount * 80 +
  operationsOverview.connectorWorkerDeployment.staleWorkerCount * 60 +
  operationsOverview.connectorRemediationSummary.unresolvedCount * 50 +
  operationsOverview.connectorRemediationSummary.replayQueuedCount * 20 +
  operationsOverview.connectorWorkerDeployment.retryScheduledCount * 10 +
  operationsOverview.connectorWorkerDeployment.retryCount * 10,
```

- [x] **Step 4: Sort visible rows**

Keep ties stable by preserving the original candidate index:

```tsx
const workerAttentionRows = workerAttentionCandidates
  .map((row, index) => ({ row, index }))
  .filter(({ row }) => row.visible)
  .sort((left, right) => right.row.priority - left.row.priority || left.index - right.index)
  .map(({ row }) => row);
```

## Task 3: Verification, Commit, Merge

- [x] **Step 1: Focused verification**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "orders worker attention rows"
npm test -- src/App.workerOperations.test.tsx
git diff --check
```

- [x] **Step 2: Full feature-branch verification**

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
```

- [x] **Step 3: Rendered QA**

Start local frontend:

```bash
cd apps/cognitive-os
VITE_COGNITIVE_OS_API_BASE_URL= npm run dev -- --host 127.0.0.1
```

Validate:

- when both Outbox retry-only and Connector failed-run rows are visible, Connector appears first.
- queue remains compact on desktop and mobile.
- opening both detail drawers still works.
- console has no relevant errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-attention-priority-order.md
git commit -m "feat: prioritize worker attention rows"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-attention-priority-order -m "Merge Worker attention priority order"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-attention-priority-order
```

Expected: `main...origin/main` clean after push.
