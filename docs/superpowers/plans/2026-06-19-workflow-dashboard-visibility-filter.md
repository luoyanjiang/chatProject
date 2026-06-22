# Workflow Dashboard Visibility Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact visibility filter to the Workflow dashboard so operators can narrow saved workflows by private, channel, or workspace scope.

**Architecture:** Keep the change inside `SignalHubWorkflowDashboard`, which already owns saved workflow filters, local selection, and operator details. Derive visibility from `draft.scope?.visibility`, treating legacy drafts without scope as channel-visible, and add a single select control next to owner/trigger/status without changing backend contracts or run/candidate lists.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow dashboard CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
  - Add `WorkflowDashboardVisibilityFilter = 'all' | 'private' | 'channel' | 'workspace'`.
  - Add visibility labels/options.
  - Add `visibilityFilter` local state.
  - Add `getDraftVisibilityForDashboard(draft)`.
  - Include visibility in `filteredDrafts`.
  - Render a compact `可见范围` select beside existing dashboard filters.
  - Update empty state helper copy from `调整负责人、触发器或状态筛选。` to include `可见范围`.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Add a direct `SignalHubWorkflowDashboard` test to cover the visibility select with the personal private workflow already present in the fixture.

## Task 1: Red Test

- [x] **Step 1: Add the dashboard visibility filter test**

In `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`, add a direct component test near the dashboard filter tests:

```tsx
it('filters saved workflows by visibility from the workflow dashboard', async () => {
  const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-visibility-filter');
  const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');

  render(
    <SignalHubWorkflowDashboard
      channelMembers={snapshot.channelMembers}
      workflowDrafts={snapshot.channelWorkflowDrafts as ChannelWorkflowDraft[]}
    />,
  );

  const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
  const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

  expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
  expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
expect(within(dashboard).getByLabelText('可见范围')).toBeTruthy();

await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'private');
expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
expect(within(savedWorkflows).queryByText('每日销售摘要')).toBeNull();
expect(within(savedWorkflows).queryByText('Webhook 客户线索')).toBeNull();

await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'channel');
expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
expect(within(savedWorkflows).queryByText('我的 B2C 消息摘要')).toBeNull();

await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'all');
expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
}, 10000);
```

- [x] **Step 2: Confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "visibility"
```

Expected: FAIL because the dashboard does not yet expose a `可见范围` select.

## Task 2: Implementation

- [x] **Step 1: Add visibility filter types and labels**

Add near dashboard status filter types:

```ts
type WorkflowDashboardVisibilityFilter = 'all' | 'private' | 'channel' | 'workspace';
```

Add options:

```ts
const dashboardVisibilityFilters: Array<{ label: string; value: WorkflowDashboardVisibilityFilter }> = [
  { label: '全部可见范围', value: 'all' },
  { label: '个人私有', value: 'private' },
  { label: '频道内', value: 'channel' },
  { label: '工作区公开', value: 'workspace' },
];
```

Add helper:

```ts
const getDraftVisibilityForDashboard = (draft: ChannelWorkflowDraft): WorkflowDashboardVisibilityFilter =>
  draft.scope?.visibility ?? 'channel';
```

- [x] **Step 2: Add state and filtering**

Inside `SignalHubWorkflowDashboard`, add:

```ts
const [visibilityFilter, setVisibilityFilter] = useState<WorkflowDashboardVisibilityFilter>('all');
```

Inside `filteredDrafts`, add:

```ts
const matchesVisibility =
  visibilityFilter === 'all' || getDraftVisibilityForDashboard(draft) === visibilityFilter;
```

Return:

```ts
return matchesOwner && matchesTrigger && matchesStatus && matchesVisibility;
```

Add `visibilityFilter` to the `useMemo` dependency array.

- [x] **Step 3: Render compact select**

Render after status select:

```tsx
<label className="slack-workflow-form-field">
  <span>可见范围</span>
  <select
    aria-label="可见范围"
    onChange={(event) => setVisibilityFilter(event.target.value as WorkflowDashboardVisibilityFilter)}
    value={visibilityFilter}
  >
    {dashboardVisibilityFilters.map((filter) => (
      <option key={filter.value} value={filter.value}>
        {filter.label}
      </option>
    ))}
  </select>
</label>
```

Change empty state copy to:

```tsx
<span>调整负责人、触发器、状态或可见范围筛选。</span>
```

## Task 3: Verify and Ship

- [x] Run focused dashboard filter test.
- [x] Run `npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx`.
- [x] Run `git diff --check`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.
- [x] Commit, merge to `main`, verify main, push `origin/main`.
