# Worker Remediation Entrypoints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add compact, condition-triggered remediation entrypoints inside the Worker anomaly detail drawer so operators can move from alert evidence to the existing remediation panels without scanning the whole jobs page.

**Architecture:** Keep canonical worker execution, connector retry, and outbox transition logic unchanged. `WorkerOperationsOverviewPanel` owns drawer state and emits semantic remediation-target callbacks; `ConnectorJobsView` owns page-level focus, status filtering, and panel anchoring because it composes the jobs surface.

**Tech Stack:** Vite, React, TypeScript, Testing Library/Vitest, existing SignalHub CSS primitives.

---

## Interaction Spec

- The Worker anomaly queue remains collapsed/expandable and only appears when anomaly counters are non-zero.
- The detail drawer keeps the existing `证据` / `处置` tabs.
- On the `处置` tab, show a compact action band only for the selected Worker kind:
  - Outbox Worker: primary action runs the existing Backend Cycle; secondary action locates the Workflow Outbox remediation surface.
  - Connector Worker: primary action locates the connector failure/dead-letter remediation surface and sets the connector job filter to `dead_letter`.
- The jobs page shows a small contextual focus notice near the target surface after a drawer action. This is conditional and dismisses naturally when another target is selected.
- No new backend APIs, domain ownership, project execution semantics, or connector retry semantics are introduced.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Add a narrow `onOpenRemediationTarget(kind)` prop.
  - Add action metadata to existing worker attention rows.
  - Render the action band only in the `处置` tab.
- Modify: `apps/cognitive-os/src/components/ConnectorJobsView.tsx`
  - Own `workerRemediationFocus` state.
  - Set `dead_letter` status filter for connector remediation focus.
  - Anchor and focus/scroll the target panels.
  - Render a compact contextual focus notice above the selected target.
- Modify: `apps/cognitive-os/src/App.css`
  - Add compact styles for the drawer action band and target focus notice.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend existing Worker operations tests to cover the new entrypoints.

### Task 1: RED Tests

- [x] **Step 1: Add Outbox Worker remediation entrypoint assertions**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend the existing `shows workflow worker deployment telemetry in operations` test after switching to the `处置` tab:

```tsx
await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '定位 Workflow Outbox 处置面板' }));
expect(await screen.findByRole('status', { name: 'Worker 处置定位' })).toHaveTextContent(
  '已定位 Workflow Outbox',
);

await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '从详情运行 Backend Cycle' }));
expect(screen.getByText('最近 Cycle')).toBeTruthy();
```

- [x] **Step 2: Add Connector Worker remediation entrypoint assertions**

In `apps/cognitive-os/src/App.workerOperations.test.tsx`, extend the existing `shows connector worker operational queue counts in operations` test after switching to the `处置` tab:

```tsx
await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '定位 Connector Dead-letter 处置面板' }));
expect(await screen.findByRole('status', { name: 'Worker 处置定位' })).toHaveTextContent(
  '已定位 Connector Dead-letter',
);
expect(screen.getByRole('button', { name: 'dead_letter' })).toHaveClass('active');
```

- [x] **Step 3: Run focused tests and confirm RED**

Run:

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

Expected: FAIL because the remediation entrypoint buttons and focus status do not exist yet.

### Task 2: UI Entrypoints

- [x] **Step 1: Add semantic action metadata to the Worker rows**

In `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`, add the callback prop and row metadata:

```tsx
type WorkerAttentionKind = 'workflow' | 'connector';

interface WorkerAttentionRow {
  actionLabel: string;
  detail: string;
  evidenceItems: Array<[string, string]>;
  kind: WorkerAttentionKind;
  label: string;
  meta: string;
  remediationItems: string[];
  visible: boolean;
}
```

The workflow row uses `actionLabel: '定位 Workflow Outbox 处置面板'`; the connector row uses `actionLabel: '定位 Connector Dead-letter 处置面板'`.

- [x] **Step 2: Render the drawer action band**

In the `处置` tab branch of `WorkerOperationsOverviewPanel.tsx`, render:

```tsx
<div className="worker-attention-remediation-actions">
  {selectedWorkerAttention.kind === 'workflow' && (
    <button className="primary-action compact" onClick={onRunBackendWorkerCycle} type="button">
      从详情运行 Backend Cycle
      <RefreshCw size={15} aria-hidden="true" />
    </button>
  )}
  <button
    className="secondary-action compact"
    onClick={() => onOpenRemediationTarget(selectedWorkerAttention.kind)}
    type="button"
  >
    {selectedWorkerAttention.actionLabel}
    <ArrowDownToLine size={15} aria-hidden="true" />
  </button>
</div>
```

### Task 3: Page-Level Focus Routing

- [x] **Step 1: Add focus state and target refs**

In `apps/cognitive-os/src/components/ConnectorJobsView.tsx`, add:

```tsx
type WorkerRemediationFocus = 'workflow' | 'connector';
const [workerRemediationFocus, setWorkerRemediationFocus] = useState<WorkerRemediationFocus | undefined>();
const failureRemediationTargetRef = useRef<HTMLDivElement | null>(null);
const workflowOutboxTargetRef = useRef<HTMLDivElement | null>(null);
```

- [x] **Step 2: Route drawer actions to existing panels**

Add:

```tsx
const openWorkerRemediationTarget = (target: WorkerRemediationFocus) => {
  setWorkerRemediationFocus(target);
  if (target === 'connector') {
    onStatusFilterChange('dead_letter');
  }
};
```

Use an effect to focus and scroll the selected target:

```tsx
useEffect(() => {
  const element =
    workerRemediationFocus === 'connector' ? failureRemediationTargetRef.current : workflowOutboxTargetRef.current;
  element?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  element?.focus?.({ preventScroll: true });
}, [workerRemediationFocus]);
```

- [x] **Step 3: Render conditional focus notices**

Wrap `FailureRemediationPanel` and `WorkflowOutboxPanel` in focusable containers and render:

```tsx
{workerRemediationFocus === 'connector' && (
  <p className="worker-remediation-focus" role="status" aria-label="Worker 处置定位">
    已定位 Connector Dead-letter：先核对失败原因和外部回执，再使用下方处置或重放入口。
  </p>
)}
```

For workflow:

```tsx
{workerRemediationFocus === 'workflow' && (
  <p className="worker-remediation-focus" role="status" aria-label="Worker 处置定位">
    已定位 Workflow Outbox：先核对死信和重试项，再运行批次或重放单项。
  </p>
)}
```

### Task 4: Styling

- [x] **Step 1: Add compact action and focus styles**

In `apps/cognitive-os/src/App.css`, add:

```css
.worker-attention-remediation-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.worker-remediation-target {
  outline: none;
}

.worker-remediation-focus {
  margin: 0 0 10px;
  padding: 9px 10px;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  background: #eff6ff;
  color: #1e3a8a;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.45;
}
```

### Task 5: Verification, Commit, Merge

- [x] **Step 1: Run focused tests**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "worker"
```

Expected: PASS.

- [x] **Step 2: Run full feature-branch verification**

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
git diff --check
```

Expected: all pass.

- [x] **Step 3: Rendered QA**

Start the local frontend in local mode:

```bash
cd apps/cognitive-os
VITE_COGNITIVE_OS_API_BASE_URL= npm run dev -- --host 127.0.0.1
```

Validate desktop and mobile:

- jobs view loads without framework overlay.
- Worker anomaly drawer opens.
- `处置` tab shows compact action band.
- Connector action displays focus notice and narrows the status filter to `dead_letter`.
- Workflow action displays focus notice and does not create overlapping drawer/content.
- Console has no relevant app errors.

- [ ] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/ConnectorJobsView.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-remediation-entrypoints.md
git commit -m "feat: add worker remediation entrypoints"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-remediation-entrypoints -m "Merge Worker remediation entrypoints"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-remediation-entrypoints
```

Expected: `main...origin/main` clean after push.
