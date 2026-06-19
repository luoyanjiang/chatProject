# Worker Remediation History Fold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an on-demand, collapsible recent remediation history inside the Connector Worker anomaly drawer so operators can inspect recent actions without overloading the default remediation view.

**Architecture:** Keep this as a React UI projection over `WorkerOperationsOverview.connectorRemediationSummary.recentRecords`. `WorkerOperationsOverviewPanel` already owns the drawer and tab state, so no domain, backend, connector retry, or outbox transition changes are needed.

**Tech Stack:** Vite, React, TypeScript, Testing Library/Vitest, existing SignalHub CSS primitives.

---

## Interaction Spec

- Only the Connector Worker `处置` tab shows the history fold.
- The fold appears only when `connectorRemediationSummary.recentRecords.length > 0`.
- The fold is a native `<details>` element with a compact summary:
  - Left: `最近处置记录`
  - Right: `<count> 条`
- The fold defaults closed to keep the drawer compact.
- Expanding the fold shows up to 3 recent records, each with:
  - job id and status
  - remediation label and error class
  - actor and updated timestamp
- Outbox Worker remains unchanged; it has no connector remediation history fold.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Derive the top 3 recent connector remediation records.
  - Render a conditional `<details>` fold below the status snapshot and above the checklist.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact fold/list styling scoped to the Worker drawer.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend the existing Connector Worker drawer test.

### Task 1: RED Tests

- [x] **Step 1: Add a second remediation record to the Connector Worker fixture**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, inside `shows connector worker operational queue counts in operations`, add a second record:

```tsx
const startedConnectorRemediationRecord: ConnectorRemediationRecord = {
  ...connectorRemediationRecord,
  auditEventIds: ['audit-connector-remediation-started'],
  createdAt: '2026-05-24T08:22:00.000Z',
  id: 'connector-remediation-jira-worker-started',
  jobId: 'connector-job-jira-started',
  reason: '已开始核对 Jira 字段映射',
  replayJobStatus: undefined,
  replayTriggered: false,
  status: 'started',
  updatedAt: '2026-05-24T08:23:00.000Z',
};
```

Store both records:

```tsx
connectorRemediationRecords: [connectorRemediationRecord, startedConnectorRemediationRecord],
```

- [x] **Step 2: Assert the Connector history fold after switching to `处置`**

Add these assertions after the existing `最近处置` status assertions:

```tsx
expect(within(workerAttentionDrawer).getByText('最近处置记录')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('2 条')).toBeTruthy();
await userEvent.click(within(workerAttentionDrawer).getByText('最近处置记录'));
expect(within(workerAttentionDrawer).getByText('connector-job-jira-started · started')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('connector-job-jira-remediation · replayed')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('修字段映射 · 配置错误')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('ops-admin · 2026-05-24T08:23:00.000Z')).toBeTruthy();
```

- [x] **Step 3: Run focused tests and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "connector worker operational"
```

Expected: FAIL because `最近处置记录` does not exist in the Worker drawer yet.

### Task 2: Drawer History Fold

- [x] **Step 1: Derive recent records**

In `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`, add:

```tsx
const recentConnectorRemediationRecords = operationsOverview.connectorRemediationSummary.recentRecords.slice(0, 3);
```

- [x] **Step 2: Render the conditional fold**

In the `处置` tab branch, after `.worker-remediation-status-block` and before `.worker-attention-remediation-list`, render:

```tsx
{selectedWorkerAttention.kind === 'connector' && recentConnectorRemediationRecords.length > 0 && (
  <details className="worker-remediation-history-fold">
    <summary>
      <span>最近处置记录</span>
      <strong>{recentConnectorRemediationRecords.length} 条</strong>
    </summary>
    <div className="worker-remediation-history-list">
      {recentConnectorRemediationRecords.map((record) => (
        <article key={record.id}>
          <strong>
            {record.jobId} · {record.status}
          </strong>
          <span>
            {record.remediationLabel} · {record.errorClassLabel}
          </span>
          <small>
            {record.actor} · {record.updatedAt}
          </small>
        </article>
      ))}
    </div>
  </details>
)}
```

### Task 3: Styling

- [x] **Step 1: Add compact fold styles**

In `apps/cognitive-os/src/App.css`, add:

```css
.worker-remediation-history-fold {
  margin-bottom: 10px;
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #ffffff;
}

.worker-remediation-history-fold summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  color: var(--text-strong);
  font-size: 12px;
  font-weight: 800;
}

.worker-remediation-history-fold summary strong {
  color: var(--text-muted);
  font-size: 11px;
}

.worker-remediation-history-list {
  display: grid;
  gap: 8px;
  margin-top: 9px;
}

.worker-remediation-history-list article {
  display: grid;
  gap: 3px;
  min-width: 0;
  padding: 8px 9px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #f8fafc;
}

.worker-remediation-history-list strong,
.worker-remediation-history-list span,
.worker-remediation-history-list small {
  min-width: 0;
  overflow-wrap: anywhere;
  line-height: 1.35;
}

.worker-remediation-history-list strong {
  color: var(--text-strong);
  font-size: 12px;
}

.worker-remediation-history-list span,
.worker-remediation-history-list small {
  color: var(--text-muted);
  font-size: 11px;
}
```

### Task 4: Verification, Commit, Merge

- [x] **Step 1: Focused verification**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "connector worker operational"
```

Expected: PASS.

- [x] **Step 2: Full feature-branch verification**

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
git diff --check
```

Expected: all pass.

- [x] **Step 3: Rendered QA**

Start local frontend:

```bash
cd apps/cognitive-os
VITE_COGNITIVE_OS_API_BASE_URL= npm run dev -- --host 127.0.0.1
```

Validate:

- jobs view loads.
- Connector Worker detail drawer opens.
- `处置` tab shows the collapsed `最近处置记录` fold.
- Expanding the fold shows recent records without clipping, overlap, or text overflow.
- Mobile drawer remains readable.
- Console has no relevant errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-remediation-history-fold.md
git commit -m "feat: fold worker remediation history"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-remediation-history-fold -m "Merge Worker remediation history fold"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-remediation-history-fold
```

Expected: `main...origin/main` clean after push.
