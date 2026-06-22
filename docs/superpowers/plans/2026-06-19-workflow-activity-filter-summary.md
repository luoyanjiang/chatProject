# Workflow Activity Filter Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact conditional filter summary and reset action to Workflow Builder Activity log so operators can see why records are hidden and return to all runs quickly.

**Architecture:** Keep the change local to `SlackWorkflowBuilderWorkspace` because Activity log already owns run filters, selected run state, empty state, and operator detail state. Derive the active filter labels from existing status/source filter state, render a summary only when a filter is active, and reuse one reset handler for the summary and filtered empty state.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow Builder Activity log components and CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
  - Add `isWorkflowActivityFilterActive`.
  - Add `workflowActivityFilterSummaryParts`.
  - Add `resetWorkflowActivityFilters`.
  - Render a compact `role="status"` summary with `aria-label="活动筛选摘要"` only when filters are active.
  - Render a `清空活动筛选` button in the summary.
  - Change the filtered empty state copy and add the same reset button when filters are active.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Extend the existing Activity source trace test to cover combined filters, filtered empty state, and reset.

## Task 1: Red Test

- [x] **Step 1: Extend the Activity source trace test**

In `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`, extend `shows Workflow Builder activity source traces for template AI and manual drafts` after the source filter button assertions:

```tsx
await userEvent.click(within(activityLog).getByRole('button', { name: '运行中' }));
await userEvent.click(within(sourceFilter).getByRole('button', { name: 'AI 候选' }));
const filterSummary = within(activityLog).getByRole('status', { name: '活动筛选摘要' });
expect(within(filterSummary).getByText('筛选中：运行中 · AI 候选，0/3 条')).toBeTruthy();
expect(within(activityLog).getByText('当前筛选没有匹配记录')).toBeTruthy();
expect(within(activityLog).getByText('清空筛选后可查看全部运行记录。')).toBeTruthy();
await userEvent.click(within(filterSummary).getByRole('button', { name: '清空活动筛选' }));
expect(within(activityLog).queryByRole('status', { name: '活动筛选摘要' })).toBeNull();
expect(within(activityLog).getByRole('button', { name: '查看详情 每日频道摘要' })).toBeTruthy();
expect(within(activityLog).getByRole('button', { name: '查看详情 AI 销售风险摘要' })).toBeTruthy();
expect(within(activityLog).getByRole('button', { name: '查看详情 手工线索提醒' })).toBeTruthy();
```

- [x] **Step 2: Confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "source traces"
```

Expected: FAIL because the Activity log has no `活动筛选摘要` status region and the empty state copy is still generic.

## Task 2: Implementation

- [x] **Step 1: Add derived labels and reset handler**

Add derived state near `filteredWorkflowRuns`:

```ts
const isWorkflowActivityFilterActive = workflowActivityFilter !== 'all' || workflowActivitySourceFilter !== 'all';
const selectedWorkflowActivitySourceFilterLabel =
  workflowActivitySourceFilters.find((filter) => filter.id === workflowActivitySourceFilter)?.label ?? '全部来源';
const workflowActivityFilterSummaryParts = [
  ...(workflowActivityFilter !== 'all' ? [workflowRunStatusLabels[workflowActivityFilter]] : []),
  ...(workflowActivitySourceFilter !== 'all' ? [selectedWorkflowActivitySourceFilterLabel] : []),
];
```

Add a local handler inside `SlackWorkflowBuilderWorkspace`:

```ts
const resetWorkflowActivityFilters = () => {
  setWorkflowActivityFilter('all');
  setWorkflowActivitySourceFilter('all');
  setSelectedWorkflowActivityRunId(null);
  setWorkflowActivitySourceRefsExpanded(false);
};
```

- [x] **Step 2: Render the conditional summary**

Render below the two filter toolbars:

```tsx
{isWorkflowActivityFilterActive ? (
  <div className="slack-workflow-activity-filter-summary" role="status" aria-label="活动筛选摘要">
    <span>
      筛选中：{workflowActivityFilterSummaryParts.join(' · ')}，{filteredWorkflowRuns.length}/{workflowRuns.length} 条
    </span>
    <button className="ghost-action compact-action" onClick={resetWorkflowActivityFilters} type="button">
      清空活动筛选
    </button>
  </div>
) : null}
```

- [x] **Step 3: Make the empty state explain active filters**

Change the Activity log empty state copy:

```tsx
<strong>{isWorkflowActivityFilterActive ? '当前筛选没有匹配记录' : '暂无匹配的活动记录'}</strong>
<span>
  {isWorkflowActivityFilterActive
    ? '清空筛选后可查看全部运行记录。'
    : '运行或重试工作流程后，会在这里看到状态、错误和审计线索。'}
</span>
{isWorkflowActivityFilterActive ? (
  <button className="ghost-action compact-action" onClick={resetWorkflowActivityFilters} type="button">
    清空活动筛选
  </button>
) : null}
```

## Task 3: Verify and Ship

- [x] Run focused source trace test.
- [x] Run `npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx`.
- [x] Run `git diff --check`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.
- [x] Commit, merge to `main`, verify main, push `origin/main`.
