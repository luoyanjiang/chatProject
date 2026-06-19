# Workflow Activity Source Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add source-type filtering and collapsible source refs to Workflow Builder Activity log.

**Architecture:** Keep the change local to `SlackWorkflowBuilderWorkspace` because Activity log already owns run selection, status filtering, source trace rendering, and operator details. Extend the existing derived source trace with a `kind`, filter runs in memory, and expose source refs behind an explicit operator action.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow Builder Activity log CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
  - Add `WorkflowActivitySourceFilter`.
  - Add `kind` to `getWorkflowDraftSourceTrace`.
  - Filter runs by both status and source kind.
  - Add a compact `工作流程来源筛选` button group.
  - Add a local source refs collapse toggle in the selected run detail.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Extend the Activity source trace test to cover filtering and refs expansion.

## Task 1: Red Test

- [x] **Step 1: Update the Activity source trace test**

In `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`, extend `shows Workflow Builder activity source traces for template AI and manual drafts`:

```tsx
const sourceFilter = within(activityLog).getByRole('group', { name: '工作流程来源筛选' });
expect(within(sourceFilter).getByRole('button', { name: '全部来源' })).toBeTruthy();
expect(within(sourceFilter).getByRole('button', { name: '模板' })).toBeTruthy();
expect(within(sourceFilter).getByRole('button', { name: 'AI 候选' })).toBeTruthy();
expect(within(sourceFilter).getByRole('button', { name: '手工' })).toBeTruthy();

await userEvent.click(within(sourceFilter).getByRole('button', { name: 'AI 候选' }));
expect(within(activityLog).getByText('AI 销售风险摘要')).toBeTruthy();
expect(within(activityLog).queryByText('每日频道摘要')).toBeNull();
expect(within(activityLog).queryByText('手工线索提醒')).toBeNull();

await userEvent.click(within(sourceFilter).getByRole('button', { name: '全部来源' }));
const operatorPanel = within(builderWorkspace).getByRole('complementary', { name: '运行详情' });
expect(within(operatorPanel).queryByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeNull();
await userEvent.click(within(operatorPanel).getByRole('button', { name: '显示 sourceRefs' }));
expect(within(operatorPanel).getByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeTruthy();
await userEvent.click(within(operatorPanel).getByRole('button', { name: '收起 sourceRefs' }));
expect(within(operatorPanel).queryByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeNull();
```

- [x] **Step 2: Confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "source traces"
```

Expected: FAIL because the source filter group and sourceRefs toggle do not exist.

## Task 2: Implementation

- [x] **Step 1: Add filter types and state**

Add:

```ts
type WorkflowActivitySourceFilter = 'all' | 'ai' | 'manual' | 'template';
```

State:

```ts
const [workflowActivitySourceFilter, setWorkflowActivitySourceFilter] =
  useState<WorkflowActivitySourceFilter>('all');
const [workflowActivitySourceRefsExpanded, setWorkflowActivitySourceRefsExpanded] = useState(false);
```

- [x] **Step 2: Extend source trace**

Return `kind: 'template'`, `kind: 'ai'`, or `kind: 'manual'` from `getWorkflowDraftSourceTrace`.

- [x] **Step 3: Filter runs**

Filter by source kind after the existing status filter:

```ts
const statusFilteredWorkflowRuns = workflowActivityFilter === 'all'
  ? workflowRuns
  : workflowRuns.filter((run) => run.status === workflowActivityFilter);
const filteredWorkflowRuns = workflowActivitySourceFilter === 'all'
  ? statusFilteredWorkflowRuns
  : statusFilteredWorkflowRuns.filter((run) =>
      getWorkflowDraftSourceTrace(getWorkflowDraftForRun(run)).kind === workflowActivitySourceFilter,
    );
```

- [x] **Step 4: Render compact source filter**

Render a second toolbar with `role="group"` and `aria-label="工作流程来源筛选"` below the status filter. Buttons: `全部来源`, `模板`, `AI 候选`, `手工`.

- [x] **Step 5: Render refs collapse**

In the selected run source card, keep the primary `sourceRef` visible, and move the full `refs ...` line behind a `显示 sourceRefs` / `收起 sourceRefs` button.

## Task 3: Verify and Ship

- [x] Run focused source trace test.
- [x] Run `npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx`.
- [x] Run `git diff --check`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.
- [ ] Commit, merge to `main`, verify main, push `origin/main`.
