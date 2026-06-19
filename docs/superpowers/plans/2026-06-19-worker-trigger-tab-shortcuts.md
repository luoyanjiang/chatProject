# Worker Trigger Tab Shortcuts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the repo verified feature-slice workflow or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let operators click a Worker anomaly trigger reason and land directly on the most relevant detail tab.

**Architecture:** Keep this in `WorkerOperationsOverviewPanel`. The panel already owns Worker anomaly row construction, drawer selection, and detail tab state. This slice changes trigger reasons from strings to row-local semantic items with `targetTab`, then renders them as compact buttons. No backend contracts, worker execution logic, connector retry logic, remediation commands, or health probe output change.

**Interaction principles:**

- Scenario-triggered: shortcut buttons exist only inside the existing collapsed `触发原因` fold.
- Condition-triggered: each trigger shortcut appears only when the underlying count is non-zero.
- Progressive disclosure: the row remains compact until the operator expands `触发原因`.
- Semantic routing:
  - worker runtime evidence (`异常批次`, `过期 Worker`) opens the `证据` tab.
  - action/remediation items (`死信`, `到期重试`, `重试安排`, `未解决处置`, `重放排队`) open the `处置` tab.

## Files

- Modify: `apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx`
  - Introduce a row-local trigger item type with `label` and `targetTab`.
  - Render trigger items as buttons.
  - Clicking a trigger item opens that worker drawer and selects the target tab.
- Modify: `apps/cognitive-os/src/App.css`
  - Update trigger list styles from `span` chips to `button` chips.
- Modify: `apps/cognitive-os/src/App.workerOperations.test.tsx`
  - Extend the priority ordering test for `异常批次` -> `证据`.
  - Extend remediation-only test for `未解决处置` -> `处置`.

## Task 1: RED Tests

- [x] **Step 1: Extend the priority ordering test**

In `orders worker attention rows by criticality`:

- Expand Connector row `触发原因`.
- Click trigger button `异常批次 1`.
- Assert the Worker detail drawer opens for `Connector Worker`.
- Assert the `证据` tab is selected.
- Close the drawer.
- Expand Outbox row `触发原因`.
- Click trigger button `到期重试 1`.
- Assert the Worker detail drawer opens for `Outbox Worker`.
- Assert the `处置` tab is selected.

- [x] **Step 2: Extend the remediation-only test**

In `shows connector remediation attention badges without worker deployment anomalies`:

- Expand Connector row `触发原因`.
- Click trigger button `未解决处置 1`.
- Assert the Worker detail drawer opens for `Connector Worker`.
- Assert the `处置` tab is selected.

- [x] **Step 3: Run focused tests and confirm RED**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "orders worker attention rows"
npm test -- src/App.workerOperations.test.tsx -t "connector remediation attention"
```

Expected: FAIL because trigger reasons are not buttons and do not open target tabs yet.

## Task 2: Semantic Trigger Items

- [x] **Step 1: Add trigger item type**

In `WorkerOperationsOverviewPanel.tsx`:

```tsx
type WorkerAttentionDetailTab = 'evidence' | 'remediation';

interface WorkerAttentionTriggerItem {
  label: string;
  targetTab: WorkerAttentionDetailTab;
}
```

Use `WorkerAttentionDetailTab` for `workerAttentionDetailTab` state and tab casts.

- [x] **Step 2: Convert Outbox triggers**

Return `{ label, targetTab }` items:

- `死信`: `remediation`
- `异常批次`: `evidence`
- `过期 Worker`: `evidence`
- `到期重试`: `remediation`

- [x] **Step 3: Convert Connector triggers**

Return `{ label, targetTab }` items:

- `死信`: `remediation`
- `异常批次`: `evidence`
- `过期 Worker`: `evidence`
- `重试安排`: `remediation`
- `未解决处置`: `remediation`
- `重放排队`: `remediation`

- [x] **Step 4: Render buttons**

Render trigger items as buttons:

```tsx
<button
  key={item.label}
  onClick={() => {
    setSelectedWorkerAttentionKind(row.kind);
    setWorkerAttentionDetailTab(item.targetTab);
  }}
  type="button"
>
  {item.label}
</button>
```

Keep the disclosure itself native `<details>` and default closed.

## Task 3: Styling

- [x] **Step 1: Update trigger chip selector**

Change `.worker-attention-trigger-list span` styles to `.worker-attention-trigger-list button` and add:

```css
cursor: pointer;
font: inherit;
```

Add hover/focus styling consistent with compact secondary actions.

## Task 4: Verification, Commit, Merge

- [x] **Step 1: Focused verification**

```bash
cd apps/cognitive-os
npm test -- src/App.workerOperations.test.tsx -t "orders worker attention rows"
npm test -- src/App.workerOperations.test.tsx -t "connector remediation attention"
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

- `异常批次 1` opens Connector Worker `证据`.
- `到期重试 1` opens Outbox Worker `处置`.
- `未解决处置 1` opens Connector Worker `处置`.
- desktop/mobile trigger buttons remain compact with no overlap.
- console has no relevant errors.

- [x] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/App.workerOperations.test.tsx apps/cognitive-os/src/components/WorkerOperationsOverviewPanel.tsx docs/superpowers/plans/2026-06-19-worker-trigger-tab-shortcuts.md
git commit -m "feat: link worker triggers to detail tabs"
git checkout main
git pull --ff-only
git merge --no-ff codex/worker-trigger-tab-shortcuts -m "Merge Worker trigger tab shortcuts"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/worker-trigger-tab-shortcuts
```

Expected: `main...origin/main` clean after push.
