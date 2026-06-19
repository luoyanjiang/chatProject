# Worker Attention Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact, condition-triggered Worker attention queue to the Operations overview so operators can see Outbox and Connector worker anomalies without scanning every metric tile.

**Architecture:** Keep canonical worker health facts in `WorkerOperationsOverview`; the UI derives display-only attention rows from the existing deployment summaries. Use an inline collapsible `<details>` panel in `WorkerOperationsOverviewPanel` rather than adding new commands, backend contracts, or retry semantics.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Operations CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Derive attention rows from `operationsOverview.workflowWorkerDeployment`, `operationsOverview.connectorWorkerDeployment`, and existing top-level retry/dead-letter counts.
  - Render a condition-triggered `<details>` block only when at least one attention row exists.
  - Keep the existing `运行 Backend Cycle` button as the execution path.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend the existing worker telemetry test to assert the Outbox attention queue.
  - Extend the existing connector worker operational-count test to assert the Connector attention queue.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact styles for the collapsible attention queue and rows.

## Task 1: Red Test

- [x] **Step 1: Extend the Outbox worker telemetry test**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend `shows workflow worker deployment telemetry in operations` after the existing worker telemetry assertions:

```tsx
    expect(screen.getByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    expect(within(workerAttentionQueue).getByText('Outbox Worker')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('过期 1 · 异常批次 0 · 死信 1 · 到期重试 0')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('检查 worker 心跳和 lease；死信项先在 Outbox 面板重放或标记。')).toBeTruthy();
```

- [x] **Step 2: Extend the Connector worker operational-count test**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend `shows connector worker operational queue counts in operations` after the existing connector worker assertions:

```tsx
    expect(screen.getByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    expect(within(workerAttentionQueue).getByText('Connector Worker')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('过期 1 · 异常批次 1 · 死信 0 · 重试安排 1')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('确认连接器权限、字段映射和目标系统回执后再重放。')).toBeTruthy();
```

- [x] **Step 3: Confirm RED**

Run:

```bash
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

Expected: FAIL because Operations does not yet expose `Worker 异常队列`.

## Task 2: Implementation

- [x] **Step 1: Derive condition-triggered attention rows**

In `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`, add local rows inside `WorkerOperationsOverviewPanel` before `return`:

```ts
  const workerAttentionRows = [
    {
      detail: '检查 worker 心跳和 lease；死信项先在 Outbox 面板重放或标记。',
      label: 'Outbox Worker',
      meta: `过期 ${operationsOverview.workflowWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.workflowWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.workflowWorkerDeployment.deadLetterCount} · 到期重试 ${operationsOverview.workflowWorkerDeployment.retryCount}`,
      visible:
        operationsOverview.workflowWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.workflowWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.workflowWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.workflowWorkerDeployment.retryCount > 0,
    },
    {
      detail: '确认连接器权限、字段映射和目标系统回执后再重放。',
      label: 'Connector Worker',
      meta: `过期 ${operationsOverview.connectorWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.connectorWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.connectorWorkerDeployment.deadLetterCount} · 重试安排 ${operationsOverview.connectorWorkerDeployment.retryScheduledCount}`,
      visible:
        operationsOverview.connectorWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.connectorWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.connectorWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.connectorWorkerDeployment.retryScheduledCount > 0,
    },
  ].filter((row) => row.visible);
```

- [x] **Step 2: Render the compact collapsible queue**

In `WorkerOperationsOverviewPanel`, render the queue after `.worker-command-bar` and before metric grids:

```tsx
      {workerAttentionRows.length > 0 && (
        <details className="worker-attention-queue" open>
          <summary>
            <span>Worker 异常队列</span>
            <strong>{workerAttentionRows.length} 项需关注</strong>
          </summary>
          <div className="worker-attention-list" role="list" aria-label="Worker 异常队列">
            {workerAttentionRows.map((row) => (
              <article className="worker-attention-row" key={row.label} role="listitem">
                <div>
                  <strong>{row.label}</strong>
                  <span>{row.meta}</span>
                </div>
                <p>{row.detail}</p>
              </article>
            ))}
          </div>
        </details>
      )}
```

- [x] **Step 3: Add compact CSS**

In `apps/cognitive-os/src/App.css`, near `.worker-health`, add:

```css
.worker-attention-queue {
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid #fde68a;
  border-radius: 8px;
  background: #fffbeb;
}

.worker-attention-queue summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  color: var(--text-strong);
  font-size: 13px;
  font-weight: 800;
  line-height: 1.35;
}

.worker-attention-queue summary strong {
  color: #92400e;
  font-size: 12px;
}

.worker-attention-list {
  display: grid;
  gap: 8px;
  margin-top: 10px;
}

.worker-attention-row {
  display: grid;
  gap: 6px;
  padding: 9px 10px;
  border: 1px solid #fde68a;
  border-radius: 7px;
  background: #ffffff;
}

.worker-attention-row div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.worker-attention-row strong,
.worker-attention-row span,
.worker-attention-row p {
  min-width: 0;
}

.worker-attention-row strong {
  color: var(--text-strong);
  font-size: 13px;
}

.worker-attention-row span,
.worker-attention-row p {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
}
```

## Task 3: Verify and Ship

- [x] Run focused worker test:

```bash
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

- [x] Run the full worker operations test file:

```bash
npm test -- src/App.workerOperations.test.tsx
```

- [x] Run whitespace validation:

```bash
git diff --check
```

- [x] Run full verification on the feature branch:

```bash
npm test
npm run build
npm run lint
```

- [ ] Commit, merge to `main`, verify main, push `origin/main`.
