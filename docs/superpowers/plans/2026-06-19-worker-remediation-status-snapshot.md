# Worker Remediation Status Snapshot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the current remediation state inside the Worker anomaly detail drawer so operators see whether dead-letter/replay work is already in progress before jumping to the full remediation panels.

**Architecture:** Keep this as a UI projection over `WorkerOperationsOverview`. `WorkerOperationsOverviewPanel` already owns the anomaly drawer and receives `outboxSummary`, `latestOutboxRun`, and `connectorRemediationSummary`; no backend, connector, outbox transition, or domain ownership changes are needed.

**Tech Stack:** Vite, React, TypeScript, Testing Library/Vitest, existing SignalHub CSS primitives.

---

## Interaction Spec

- The existing Worker anomaly queue and detail drawer remain unchanged structurally.
- The `处置` tab gains a compact `处置状态` block above the textual checklist.
- For Outbox Worker, the status block shows:
  - `Outbox 死信`
  - `Outbox 可重试`
  - `阻塞`
  - `最近批次`
- For Connector Worker, the status block shows:
  - `处置总数`
  - `未解决`
  - `重放排队`
  - `最近处置`
- The Connector `最近处置` line should include the latest remediation job id and status when present.
- If there are no Connector remediation records, show `最近处置` as `无`.
- Keep the block dense and conditional: it appears only in the `处置` tab and uses existing overview data.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add `remediationStatusItems` to `WorkerAttentionRow`.
  - Build row-specific status data from `operationsOverview`.
  - Render the compact status block in the `处置` tab.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact grid styles for the remediation status block.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend the existing Outbox and Connector Worker drawer tests.

### Task 1: RED Tests

- [x] **Step 1: Add Outbox remediation status assertions**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend the existing `shows workflow worker deployment telemetry in operations` test after switching to the `处置` tab:

```tsx
expect(within(workerAttentionDrawer).getByText('处置状态')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('Outbox 死信').nextElementSibling?.textContent).toBe('1');
expect(within(workerAttentionDrawer).getByText('Outbox 可重试').nextElementSibling?.textContent).toBe('0');
expect(within(workerAttentionDrawer).getByText('阻塞').nextElementSibling?.textContent).toBe('0');
expect(within(workerAttentionDrawer).getByText('最近批次').nextElementSibling?.textContent).toBe('worker-run-stale');
```

- [x] **Step 2: Add Connector remediation status assertions**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend the existing `shows connector worker operational queue counts in operations` test by adding one pre-existing `connectorRemediationRecords` item to the localStorage fixture:

```tsx
const connectorRemediationRecord: ConnectorRemediationRecord = {
  actor: 'ops-admin',
  adapterPayloadId: 'handoff-payload-jira-remediation',
  auditEventIds: ['audit-connector-remediation-replayed'],
  createdAt: '2026-05-24T08:20:00.000Z',
  errorClassLabel: '配置错误',
  errorCode: 'JIRA_FIELD_MAPPING_INVALID',
  id: 'connector-remediation-jira-worker-drawer',
  jobId: 'connector-job-jira-remediation',
  reason: '字段映射修复后重放',
  remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
  remediationKind: 'fix_configuration',
  remediationLabel: '修字段映射',
  replayJobStatus: 'queued',
  replayTriggered: true,
  status: 'replayed',
  targetSystem: 'jira',
  updatedAt: '2026-05-24T08:21:00.000Z',
};
```

Then, after switching to the `处置` tab, assert:

```tsx
expect(within(workerAttentionDrawer).getByText('处置状态')).toBeTruthy();
expect(within(workerAttentionDrawer).getByText('处置总数').nextElementSibling?.textContent).toBe('1');
expect(within(workerAttentionDrawer).getByText('未解决').nextElementSibling?.textContent).toBe('0');
expect(within(workerAttentionDrawer).getByText('重放排队').nextElementSibling?.textContent).toBe('1');
expect(within(workerAttentionDrawer).getByText('最近处置').nextElementSibling?.textContent).toContain(
  'connector-job-jira-remediation · replayed',
);
```

- [x] **Step 3: Run focused tests and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "worker|connector remediation"
```

Expected: FAIL because `处置状态` does not exist in the drawer yet.

### Task 2: Drawer Projection

- [x] **Step 1: Add row status data**

In `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`, extend the row type:

```tsx
interface WorkerAttentionRow {
  actionLabel: string;
  detail: string;
  evidenceItems: Array<[string, string]>;
  kind: WorkerAttentionKind;
  label: string;
  meta: string;
  remediationItems: string[];
  remediationStatusItems: Array<[string, string]>;
  visible: boolean;
}
```

- [x] **Step 2: Project Outbox status**

Add these fields to the Outbox row:

```tsx
remediationStatusItems: [
  ['Outbox 死信', String(operationsOverview.outboxSummary.deadLetter)],
  ['Outbox 可重试', String(operationsOverview.outboxSummary.retryable)],
  ['阻塞', String(operationsOverview.outboxSummary.blocked)],
  ['最近批次', operationsOverview.latestOutboxRun?.id ?? '无'],
],
```

- [x] **Step 3: Project Connector remediation status**

Before row construction, derive:

```tsx
const latestConnectorRemediation = operationsOverview.connectorRemediationSummary.recentRecords[0];
```

Add these fields to the Connector row:

```tsx
remediationStatusItems: [
  ['处置总数', String(operationsOverview.connectorRemediationSummary.total)],
  ['未解决', String(operationsOverview.connectorRemediationSummary.unresolvedCount)],
  ['重放排队', String(operationsOverview.connectorRemediationSummary.replayQueuedCount)],
  [
    '最近处置',
    latestConnectorRemediation
      ? `${latestConnectorRemediation.jobId} · ${latestConnectorRemediation.status}`
      : '无',
  ],
],
```

- [x] **Step 4: Render the status block**

In the `处置` tab branch, render this block between the action buttons and checklist:

```tsx
<div className="worker-remediation-status-block" aria-label={`${selectedWorkerAttention.label} 处置状态`}>
  <strong>处置状态</strong>
  <div className="worker-remediation-status-grid">
    {selectedWorkerAttention.remediationStatusItems.map(([label, value]) => (
      <div key={label}>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    ))}
  </div>
</div>
```

### Task 3: Styling

- [x] **Step 1: Add compact status styles**

In `apps/cognitive-os/src/App.css`, add:

```css
.worker-remediation-status-block {
  display: grid;
  gap: 8px;
  margin-bottom: 10px;
}

.worker-remediation-status-block > strong {
  color: var(--text-strong);
  font-size: 12px;
}

.worker-remediation-status-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.worker-remediation-status-grid div {
  min-width: 0;
  padding: 8px 9px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #ffffff;
}

.worker-remediation-status-grid span,
.worker-remediation-status-grid strong {
  display: block;
  min-width: 0;
}

.worker-remediation-status-grid span {
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.3;
}

.worker-remediation-status-grid strong {
  color: var(--text-strong);
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
```

### Task 4: Verification, Commit, Merge

- [x] **Step 1: Focused verification**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "worker|connector remediation"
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
- Worker drawer opens.
- `处置` tab shows status block.
- Connector drawer shows recent remediation status after a replay action exists.
- Desktop and mobile drawer layouts are readable, with no clipping or text overlap.
- Console has no relevant errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-remediation-status-snapshot.md
git commit -m "feat: show worker remediation status snapshot"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-remediation-status-snapshot -m "Merge Worker remediation status snapshot"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-remediation-status-snapshot
```

Expected: `main...origin/main` clean after push.
