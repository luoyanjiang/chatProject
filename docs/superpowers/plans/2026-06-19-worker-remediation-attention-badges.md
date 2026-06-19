# Worker Remediation Attention Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or the repo's verified feature-slice workflow to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make unresolved Connector remediation state visible in the Worker anomaly queue without forcing operators to open the drawer or scan the full Connector Jobs panel.

**Architecture:** Keep this as a UI projection in `WorkerOperationsOverviewPanel`. `WorkerOperationsOverview.connectorRemediationSummary` already owns unresolved and replay-queued counts, so this slice only changes when the Connector Worker row appears and which compact condition badges it shows. Connector job state transitions, remediation commands, backend contracts, and summary calculation remain unchanged.

**Interaction principles:**

- Scenario-triggered: show Connector Worker attention when worker deployment is unhealthy **or** connector remediation needs operator follow-up.
- Condition-triggered: badges appear only when their count is non-zero.
- Compact by default: badges stay inside the queue row, below the short row detail, and do not expand the drawer by default.
- No information overload: show only `未解决处置 <n>` and `重放排队 <n>`; detailed records remain in the existing `处置` tab history fold.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add optional `signalItems` to worker attention rows.
  - Render row-level condition badges only when present.
  - Let unresolved/replay-queued remediation state make the Connector Worker row visible.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact queue-row badge styling scoped to Worker attention rows.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Add a focused test where remediation state exists without worker deployment anomalies.
  - Tighten the existing connector worker test to assert the badges when worker anomalies and remediation state coexist.

## Task 1: RED Tests

- [x] **Step 1: Add a remediation-only attention test**

Create a test in `apps/cognitive-os/src/App.workerOperations.test.tsx`:

- Use `createInitialCognitiveOsSnapshot`.
- Add one `ConnectorRemediationRecord` with `status: 'started'`.
- Keep `connectorWorkerRuns` empty so there are no Connector Worker deployment anomalies.
- Open the Jobs view through `uiState.activeView = 'jobs'`.
- Assert:
  - `Worker 异常队列` appears.
  - The queue contains `Connector Worker`.
  - The row shows `未解决处置 1`.
  - The row does not show `重放排队 1`.
  - Opening the drawer and switching to `处置` still shows the existing status and history fold.

- [x] **Step 2: Tighten the existing connector worker test**

In `shows connector worker operational queue counts in operations`, assert the queue row shows:

```tsx
expect(within(workerAttentionQueue).getByText('未解决处置 1')).toBeTruthy();
expect(within(workerAttentionQueue).getByText('重放排队 1')).toBeTruthy();
```

- [x] **Step 3: Run focused tests and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "connector remediation attention"
npm test -- src/App.workerOperations.test.tsx -t "connector worker operational"
```

Expected: FAIL because the Connector Worker row is not visible from remediation-only state and row-level badges do not exist yet.

## Task 2: Queue Badges

- [x] **Step 1: Extend row shape**

In `WorkerOperationsOverviewPanel.tsx`, add:

```tsx
signalItems?: string[];
```

to `WorkerAttentionRow`.

- [x] **Step 2: Derive Connector remediation signals**

In the Connector Worker row:

```tsx
signalItems: [
  operationsOverview.connectorRemediationSummary.unresolvedCount > 0
    ? `未解决处置 ${operationsOverview.connectorRemediationSummary.unresolvedCount}`
    : undefined,
  operationsOverview.connectorRemediationSummary.replayQueuedCount > 0
    ? `重放排队 ${operationsOverview.connectorRemediationSummary.replayQueuedCount}`
    : undefined,
].filter((item): item is string => Boolean(item)),
```

- [x] **Step 3: Extend Connector Worker visibility**

Add remediation summary signals to the Connector Worker row `visible` condition:

```tsx
operationsOverview.connectorRemediationSummary.unresolvedCount > 0 ||
operationsOverview.connectorRemediationSummary.replayQueuedCount > 0
```

- [x] **Step 4: Render condition badges**

Inside each worker attention row, below `<p>{row.detail}</p>`, render:

```tsx
{row.signalItems && row.signalItems.length > 0 && (
  <div className="worker-attention-signals" aria-label={`${row.label} 条件提示`}>
    {row.signalItems.map((item) => (
      <span key={item}>{item}</span>
    ))}
  </div>
)}
```

## Task 3: Styling

- [x] **Step 1: Add compact badge styles**

In `App.css`, near the worker attention styles, add:

```css
.worker-attention-signals {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.worker-attention-signals span {
  min-width: 0;
  padding: 4px 7px;
  border: 1px solid rgba(99, 102, 241, 0.2);
  border-radius: 999px;
  background: rgba(99, 102, 241, 0.08);
  color: #5b21b6;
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
npm test -- src/App.workerOperations.test.tsx -t "connector remediation attention"
npm test -- src/App.workerOperations.test.tsx -t "connector worker operational"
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

- remediation-only state shows Worker anomaly queue.
- Connector Worker row shows `未解决处置 1`.
- row remains compact on desktop and mobile.
- opening the drawer still works and the `处置` tab history fold remains available.
- console has no relevant errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-remediation-attention-badges.md
git commit -m "feat: surface worker remediation badges"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-remediation-attention-badges -m "Merge Worker remediation attention badges"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-remediation-attention-badges
```

Expected: `main...origin/main` clean after push.
