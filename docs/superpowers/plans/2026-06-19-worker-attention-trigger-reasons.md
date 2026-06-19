# Worker Attention Trigger Reasons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the repo verified feature-slice workflow or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Explain why each Worker anomaly queue row appeared without adding more always-visible text to the Jobs page.

**Architecture:** Keep this in `WorkerOperationsOverviewPanel`. The panel already owns Worker anomaly row construction, priority ordering, and row rendering. This slice derives local `triggerItems` from existing summary counts and renders them in a collapsed row-level disclosure. No backend contracts, worker execution logic, connector retry logic, remediation commands, or health probe output change.

**Interaction principles:**

- Scenario-triggered: trigger reasons appear only on visible Worker anomaly rows.
- Condition-triggered: each trigger reason appears only when its count is non-zero.
- Compact by default: the disclosure is native `<details>` and defaults closed.
- Progressive disclosure: queue rows still show only title, meta, short detail, badges, and actions by default; detailed counts appear only when the operator opens `触发原因`.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add optional `triggerItems` to `WorkerAttentionRow`.
  - Derive trigger items from existing Worker/remediation counts.
  - Render a collapsed row-level disclosure below condition badges.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact styling for the trigger-reason disclosure.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Tighten the priority ordering test to assert trigger reasons for both Connector and Outbox rows.

## Task 1: RED Test

- [x] **Step 1: Extend priority ordering test**

In `orders worker attention rows by criticality`, after asserting row order:

- Assert Connector row shows `触发原因` and `2 项`.
- Open Connector row trigger disclosure and assert `过期 Worker 1` and `异常批次 1`.
- Assert Outbox row shows `触发原因` and `1 项`.
- Open Outbox row trigger disclosure and assert `到期重试 1`.

- [x] **Step 2: Run focused test and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "orders worker attention rows"
```

Expected: FAIL because queue rows do not yet render trigger reason disclosures.

## Task 2: Trigger Reason Disclosure

- [x] **Step 1: Add row trigger items**

In `WorkerOperationsOverviewPanel.tsx`, add:

```tsx
triggerItems?: string[];
```

to `WorkerAttentionRow`.

- [x] **Step 2: Derive Outbox triggers**

For Outbox Worker:

```tsx
triggerItems: [
  operationsOverview.workflowWorkerDeployment.deadLetterCount > 0
    ? `死信 ${operationsOverview.workflowWorkerDeployment.deadLetterCount}`
    : undefined,
  operationsOverview.workflowWorkerDeployment.failedRunCount > 0
    ? `异常批次 ${operationsOverview.workflowWorkerDeployment.failedRunCount}`
    : undefined,
  operationsOverview.workflowWorkerDeployment.staleWorkerCount > 0
    ? `过期 Worker ${operationsOverview.workflowWorkerDeployment.staleWorkerCount}`
    : undefined,
  operationsOverview.workflowWorkerDeployment.retryCount > 0
    ? `到期重试 ${operationsOverview.workflowWorkerDeployment.retryCount}`
    : undefined,
].filter((item): item is string => Boolean(item)),
```

- [x] **Step 3: Derive Connector triggers**

For Connector Worker:

```tsx
triggerItems: [
  operationsOverview.connectorWorkerDeployment.deadLetterCount > 0
    ? `死信 ${operationsOverview.connectorWorkerDeployment.deadLetterCount}`
    : undefined,
  operationsOverview.connectorWorkerDeployment.failedRunCount > 0
    ? `异常批次 ${operationsOverview.connectorWorkerDeployment.failedRunCount}`
    : undefined,
  operationsOverview.connectorWorkerDeployment.staleWorkerCount > 0
    ? `过期 Worker ${operationsOverview.connectorWorkerDeployment.staleWorkerCount}`
    : undefined,
  operationsOverview.connectorWorkerDeployment.retryScheduledCount > 0
    ? `重试安排 ${operationsOverview.connectorWorkerDeployment.retryScheduledCount}`
    : undefined,
  operationsOverview.connectorRemediationSummary.unresolvedCount > 0
    ? `未解决处置 ${operationsOverview.connectorRemediationSummary.unresolvedCount}`
    : undefined,
  operationsOverview.connectorRemediationSummary.replayQueuedCount > 0
    ? `重放排队 ${operationsOverview.connectorRemediationSummary.replayQueuedCount}`
    : undefined,
].filter((item): item is string => Boolean(item)),
```

- [x] **Step 4: Render collapsed disclosure**

Below row signal badges:

```tsx
{row.triggerItems && row.triggerItems.length > 0 && (
  <details className="worker-attention-trigger-fold">
    <summary>
      <span>触发原因</span>
      <strong>{row.triggerItems.length} 项</strong>
    </summary>
    <div className="worker-attention-trigger-list">
      {row.triggerItems.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </div>
  </details>
)}
```

## Task 3: Styling

- [x] **Step 1: Add compact fold styles**

In `App.css`, near the worker attention row styles, add:

```css
.worker-attention-trigger-fold {
  margin-top: 2px;
  padding: 6px 7px;
  border: 1px solid rgba(245, 158, 11, 0.24);
  border-radius: 7px;
  background: #fffbeb;
}

.worker-attention-trigger-fold summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  color: #78350f;
  font-size: 11px;
  font-weight: 800;
}

.worker-attention-trigger-fold summary strong {
  color: #92400e;
  font-size: 11px;
}

.worker-attention-trigger-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
}

.worker-attention-trigger-list span {
  min-width: 0;
  padding: 3px 6px;
  border: 1px solid rgba(245, 158, 11, 0.24);
  border-radius: 999px;
  background: #ffffff;
  color: #78350f;
  font-size: 11px;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
```

## Task 4: Verification, Commit, Merge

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

- Worker queue rows show collapsed `触发原因`.
- Opening Connector row trigger reasons shows `异常批次 1`.
- Opening Outbox row trigger reasons shows `到期重试 1`.
- Desktop and mobile remain compact with no overlap.
- console has no relevant errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-attention-trigger-reasons.md
git commit -m "feat: explain worker attention triggers"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-attention-trigger-reasons -m "Merge Worker attention trigger reasons"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-attention-trigger-reasons
```

Expected: `main...origin/main` clean after push.
