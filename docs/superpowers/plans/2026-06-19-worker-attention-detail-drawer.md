# Worker Attention Detail Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Operations `Worker 异常队列` actionable by opening a compact right-side detail drawer with evidence and remediation guidance for each worker family.

**Architecture:** Keep the change inside `WorkerOperationsOverviewPanel`, where the existing attention rows are derived from `WorkerOperationsOverview`. The drawer is view-only: it reads existing deployment summary fields, uses local UI state for selected row and tab, and does not introduce backend commands, retry semantics, or new domain ownership.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Operations drawer CSS, Browser plugin rendered QA.

---

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add local `selectedWorkerAttentionKind` and `workerAttentionDetailTab` state.
  - Extend the existing attention rows with `kind`, `evidenceItems`, and `remediationItems`.
  - Add a per-row `查看详情` button with accessible labels.
  - Render a right-side drawer using existing `ai-event-drawer` / `rail-section` conventions.
  - Use a compact two-tab control: `证据` and `处置`.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend the Outbox worker telemetry test to open the drawer and assert evidence/remediation tabs.
  - Extend the Connector worker operational-count test to open the drawer and assert connector-specific evidence.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact styles for the attention row action, drawer width, and tablist.

## Task 1: Red Test

- [x] **Step 1: Extend the Outbox worker telemetry test**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend `shows workflow worker deployment telemetry in operations` after the existing `Worker 异常队列` assertions:

```tsx
    await userEvent.click(within(workerAttentionQueue).getByRole('button', { name: '查看 Outbox Worker 异常详情' }));
    const workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Outbox Worker' })).toBeTruthy();
    const staleWorkerLabel = within(workerAttentionDrawer).getByText('过期 Worker');
    expect(staleWorkerLabel.nextElementSibling?.textContent).toBe('1');
    const latestHeartbeatLabel = within(workerAttentionDrawer).getByText('最新心跳');
    expect(latestHeartbeatLabel.nextElementSibling?.textContent).toBe('2026-05-24T07:40:00.000Z');
    await userEvent.click(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }));
    expect(within(workerAttentionDrawer).getByText('先检查 worker 进程和 Redis/Postgres 连接，再运行 Backend Cycle。')).toBeTruthy();
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '关闭 Worker 异常详情' }));
    expect(screen.queryByRole('dialog', { name: 'Worker 异常详情' })).toBeNull();
```

- [x] **Step 2: Extend the Connector worker operational-count test**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend `shows connector worker operational queue counts in operations` after the existing `Worker 异常队列` assertions:

```tsx
    await userEvent.click(within(workerAttentionQueue).getByRole('button', { name: '查看 Connector Worker 异常详情' }));
    const workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Connector Worker' })).toBeTruthy();
    const failedRunLabel = within(workerAttentionDrawer).getByText('异常批次');
    expect(failedRunLabel.nextElementSibling?.textContent).toBe('1');
    const queueDepthLabel = within(workerAttentionDrawer).getByText('队列深度');
    expect(queueDepthLabel.nextElementSibling?.textContent).toBe('0');
    await userEvent.click(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }));
    expect(within(workerAttentionDrawer).getByText('确认连接器配置、字段映射和目标系统权限，再从 Connector Jobs 面板重放。')).toBeTruthy();
```

- [x] **Step 3: Confirm RED**

Run:

```bash
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

Expected: FAIL because the worker attention rows do not yet expose `查看 ... 异常详情` buttons or the detail drawer.

## Task 2: Implementation

- [x] **Step 1: Add local drawer state and row detail data**

In `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`, update imports:

```tsx
import { useState } from 'react';
import { Gauge, RefreshCw, X } from 'lucide-react';

import { PanelHeader, StructuredList } from './commonUi';
```

Inside `WorkerOperationsOverviewPanel`, add state and richer row data:

```tsx
  const [selectedWorkerAttentionKind, setSelectedWorkerAttentionKind] = useState<'workflow' | 'connector' | null>(null);
  const [workerAttentionDetailTab, setWorkerAttentionDetailTab] = useState<'evidence' | 'remediation'>('evidence');
```

Extend each attention row with:

```tsx
      evidenceItems: [
        ['过期 Worker', String(operationsOverview.workflowWorkerDeployment.staleWorkerCount)],
        ['异常批次', String(operationsOverview.workflowWorkerDeployment.failedRunCount)],
        ['死信', String(operationsOverview.workflowWorkerDeployment.deadLetterCount)],
        ['到期重试', String(operationsOverview.workflowWorkerDeployment.retryCount)],
        ['最新心跳', operationsOverview.workflowWorkerDeployment.latestHeartbeatAt ?? '无'],
        ['活跃 Lease', String(operationsOverview.workflowWorkerDeployment.activeLeaseCount)],
        ['队列深度', String(operationsOverview.workflowWorkerDeployment.queueDepth)],
      ],
      kind: 'workflow' as const,
      remediationItems: [
        '先检查 worker 进程和 Redis/Postgres 连接，再运行 Backend Cycle。',
        '死信项先在 Outbox 面板重放或标记，避免重复外部写入。',
        '如果 lease 持续过期，检查 worker 心跳和部署实例数量。',
      ],
```

and:

```tsx
      evidenceItems: [
        ['过期 Worker', String(operationsOverview.connectorWorkerDeployment.staleWorkerCount)],
        ['异常批次', String(operationsOverview.connectorWorkerDeployment.failedRunCount)],
        ['死信', String(operationsOverview.connectorWorkerDeployment.deadLetterCount)],
        ['重试安排', String(operationsOverview.connectorWorkerDeployment.retryScheduledCount)],
        ['最新心跳', operationsOverview.connectorWorkerDeployment.latestHeartbeatAt ?? '无'],
        ['活跃 Lease', String(operationsOverview.connectorWorkerDeployment.activeLeaseCount)],
        ['队列深度', String(operationsOverview.connectorWorkerDeployment.queueDepth)],
      ],
      kind: 'connector' as const,
      remediationItems: [
        '确认连接器配置、字段映射和目标系统权限，再从 Connector Jobs 面板重放。',
        '先核对外部 receipt，避免重复创建项目或 issue。',
        '重试安排堆积时优先查看目标系统限流和认证配置。',
      ],
```

- [x] **Step 2: Add row detail buttons**

Inside each `.worker-attention-row`, add:

```tsx
                <button
                  className="secondary-action compact worker-attention-detail-action"
                  onClick={() => {
                    setSelectedWorkerAttentionKind(row.kind);
                    setWorkerAttentionDetailTab('evidence');
                  }}
                  type="button"
                  aria-label={`查看 ${row.label} 异常详情`}
                >
                  查看详情
                </button>
```

- [x] **Step 3: Render the right-side detail drawer**

After the existing content inside the panel, render:

```tsx
      {selectedWorkerAttention && (
        <aside className="ai-event-drawer worker-attention-detail-drawer" aria-label="Worker 异常详情" role="dialog">
          <div className="rail-header">
            <div className="rail-title">
              <Gauge size={20} aria-hidden="true" />
              <div>
                <strong>Worker 异常详情</strong>
                <span>{selectedWorkerAttention.label}</span>
              </div>
            </div>
            <button
              className="icon-button"
              onClick={() => setSelectedWorkerAttentionKind(null)}
              type="button"
              aria-label="关闭 Worker 异常详情"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <section className="rail-section">
            <h2>{selectedWorkerAttention.label}</h2>
            <p>{selectedWorkerAttention.detail}</p>
            <div className="worker-attention-detail-tabs" role="tablist" aria-label="Worker 异常详情视图">
              {[
                ['evidence', '证据'],
                ['remediation', '处置'],
              ].map(([tab, label]) => (
                <button
                  className={workerAttentionDetailTab === tab ? 'active' : undefined}
                  key={tab}
                  onClick={() => setWorkerAttentionDetailTab(tab as 'evidence' | 'remediation')}
                  role="tab"
                  type="button"
                  aria-selected={workerAttentionDetailTab === tab}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {workerAttentionDetailTab === 'evidence' ? (
            <section className="rail-section" role="tabpanel">
              <h2>运行证据</h2>
              <StructuredList items={selectedWorkerAttention.evidenceItems} />
            </section>
          ) : (
            <section className="rail-section" role="tabpanel">
              <h2>处置路径</h2>
              <ul className="worker-attention-remediation-list">
                {selectedWorkerAttention.remediationItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      )}
```

- [x] **Step 4: Add compact drawer styles**

In `apps/cognitive-os/src/App.css`, near the worker attention styles, add styles for `.worker-attention-detail-action`, `.worker-attention-detail-drawer`, `.worker-attention-detail-tabs`, and `.worker-attention-remediation-list`.

## Task 3: Verify and Ship

- [x] Run focused worker test:

```bash
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

- [x] Run full worker operations test file:

```bash
npm test -- src/App.workerOperations.test.tsx
```

- [x] Run whitespace validation:

```bash
git diff --check
```

- [x] Run feature-branch full verification:

```bash
npm test
npm run build
npm run lint
```

- [x] Run rendered Browser QA for:

```text
Operations -> Worker 异常队列 -> 查看 Outbox Worker 异常详情 -> switch 处置 tab -> close drawer
```

- [ ] Commit, merge to `main`, verify main, push `origin/main`.
