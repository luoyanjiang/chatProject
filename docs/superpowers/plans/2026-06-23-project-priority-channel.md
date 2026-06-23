# Project Priority Channel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SignalHub project management channel priority workbench with configurable local scoring models, local AI-style review, editable project details, a ranked priority table, and a labeled matrix.

**Architecture:** Add a deterministic domain module for models, scoring, sorting, matrix projection, review, and patching; then add a React workbench component that keeps editable local records and calls the domain helpers. Wire the workbench into channel navigation as a `priority` tab without changing DeliveryHub or external project-management truth.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, existing SignalHub channel workspace components, `lucide-react`, `apps/cognitive-os/src/App.css`.

---

## Files

- Create: `apps/cognitive-os/src/domain/projectPriority.ts`
- Create: `apps/cognitive-os/src/domain/projectPriority.test.ts`
- Create: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Create: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-23-project-priority-channel.md` as tasks are completed.

### Task 1: Domain Model, Scoring, Matrix, Review

**Files:**
- Create: `apps/cognitive-os/src/domain/projectPriority.test.ts`
- Create: `apps/cognitive-os/src/domain/projectPriority.ts`

- [ ] **Step 1: Write failing domain tests**

Add tests that import `createDemoProjectPriorityItems`, `rankProjectPriorityItems`, `reviewProjectPriorityItem`, `deriveProjectPriorityMatrixPoints`, and `updateProjectPriorityItem`.

The tests must assert:

```ts
expect(rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'))[0].item.title).toBe(
  'Enterprise onboarding signal loop',
);
expect(rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'))[0].score.score).toBeGreaterThan(800);
expect(reviewProjectPriorityItem(weakItem).findings.map((finding) => finding.field)).toContain('completionCriteria');
expect(deriveProjectPriorityMatrixPoints(createDemoProjectPriorityItems('channel-sales'))).toEqual(
  expect.arrayContaining([
    expect.objectContaining({ label: 'Enterprise onboarding signal loop' }),
  ]),
);
expect(
  rankProjectPriorityItems([
    updateProjectPriorityItem(createDemoProjectPriorityItems('channel-sales')[0], {
      inputs: { effort: 40 },
    }),
    createDemoProjectPriorityItems('channel-sales')[1],
  ])[0].item.id,
).toBe('project-priority-partner-api');
```

- [ ] **Step 2: Run domain tests and verify RED**

Run: `npm test -- projectPriority.test.ts`

Expected: fail because `projectPriority.ts` does not exist.

- [ ] **Step 3: Implement minimal domain module**

Create the module with:

```ts
export type ProjectPriorityModelId = 'rice' | 'wsjf' | 'cost_benefit';
export type ProjectPriorityReviewStatus = 'ready' | 'needs_review' | 'blocked';
export type ProjectPriorityFieldKey =
  | 'reach'
  | 'impact'
  | 'confidence'
  | 'effort'
  | 'businessValue'
  | 'timeCriticality'
  | 'riskReduction'
  | 'jobSize'
  | 'expectedBenefit'
  | 'implementationCost'
  | 'strategicAlignment';

export interface ProjectPriorityItem {
  id: string;
  channelId: string;
  title: string;
  owner: string;
  status: 'draft' | 'submitted' | 'approved' | 'deferred';
  modelId: ProjectPriorityModelId;
  problem: string;
  goal: string;
  targetUsers: string;
  expectedOutcome: string;
  assumptions: string[];
  implementationStrategy: string;
  completionCriteria: string;
  evidenceRefs: string[];
  inputs: Partial<Record<ProjectPriorityFieldKey, number>>;
}
```

Implement deterministic RICE, WSJF, and cost-benefit formulas; rank by score descending and confidence descending; derive matrix coordinates from relative value and effort; and return review findings for missing or vague charter fields.

- [ ] **Step 4: Run domain tests and verify GREEN**

Run: `npm test -- projectPriority.test.ts`

Expected: pass.

- [ ] **Step 5: Commit domain batch**

Run:

```bash
git add apps/cognitive-os/src/domain/projectPriority.ts apps/cognitive-os/src/domain/projectPriority.test.ts docs/superpowers/plans/2026-06-23-project-priority-channel.md
git commit -m "feat: add project priority scoring model"
```

### Task 2: Workbench Component

**Files:**
- Create: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Create: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write failing component tests**

Add tests that render `<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" />`.

The tests must assert:

```ts
expect(screen.getByRole('region', { name: '项目优先级工作台' })).toBeTruthy();
expect(screen.getByRole('table', { name: '项目优先级表' })).toBeTruthy();
expect(screen.getByRole('region', { name: '项目优先级矩阵' })).toBeTruthy();
expect(screen.getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();
expect(screen.getByText('Enterprise onboarding signal loop')).toBeTruthy();
```

Then select `Partner API billing bridge` from the table and assert the inspector title changes. Click the same project in the matrix and assert the inspector still shows it. Edit the `Job size` or `Effort` field and assert the displayed score changes.

- [ ] **Step 2: Run component tests and verify RED**

Run: `npm test -- ProjectPriorityWorkbench.test.tsx`

Expected: fail because the component does not exist.

- [ ] **Step 3: Implement the workbench**

Use `useState` for project items, enabled models, selected project id, and create counter. Use the domain helpers to compute ranked rows, review status, and matrix points after every edit. Render:

- Header with channel name, active model count, and `+ 新建立项`.
- Model configuration panel with checkboxes for RICE, WSJF, and cost-benefit.
- Priority table with select buttons in rows.
- Matrix with project-name buttons at their calculated coordinates.
- Right inspector with editable charter text fields, model selector, model-specific numeric inputs, score, and review findings.

- [ ] **Step 4: Add restrained enterprise CSS**

Add `.project-priority-*` classes in `App.css` with stable grid dimensions, compact table rows, labeled matrix points, right inspector layout, and responsive collapse for narrow screens.

- [ ] **Step 5: Run component tests and verify GREEN**

Run: `npm test -- ProjectPriorityWorkbench.test.tsx`

Expected: pass.

- [ ] **Step 6: Commit component batch**

Run:

```bash
git add apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx apps/cognitive-os/src/App.css docs/superpowers/plans/2026-06-23-project-priority-channel.md
git commit -m "feat: add project priority workbench"
```

### Task 3: Channel Navigation Integration

**Files:**
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Create: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`

- [ ] **Step 1: Write failing integration test**

Create an app test that initializes local storage with:

```ts
uiState: {
  activeView: 'channels',
  selectedChannelId: 'channel-sales',
  activeChannelTab: 'priority',
}
```

Assert that the `优先级` button is visible and the project priority workbench renders. Edit the selected project's effort input and assert the displayed rank or score changes.

- [ ] **Step 2: Run integration test and verify RED**

Run: `npm test -- App.projectPriorityChannel.test.tsx`

Expected: fail because `priority` is not a valid tab and `ChannelsView` has no workbench route.

- [ ] **Step 3: Wire navigation**

Update:

- `ChannelWorkspaceTabKey` to include `priority`.
- `channelWorkspaceTabs` with label `优先级`.
- `channelTabs` in `mockApi.ts` with `priority`.
- `channelTabIconByKey` with a suitable icon such as `ChartNoAxesCombined` or `BarChart3`.
- `ChannelWorkspaceTabs` to show `优先级` in the project stage group or a dedicated management group for project channels.
- `ChannelsView` to import and render `ProjectPriorityWorkbench` when `activeTab === 'priority'`.

- [ ] **Step 4: Run integration test and verify GREEN**

Run: `npm test -- App.projectPriorityChannel.test.tsx`

Expected: pass.

- [ ] **Step 5: Run focused regression tests**

Run:

```bash
npm test -- projectPriority.test.ts ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx
npm test -- App.slackCanvasListIntegration.test.tsx
```

Expected: pass.

- [ ] **Step 6: Commit integration batch**

Run:

```bash
git add apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/domain/mockApi.ts apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/App.projectPriorityChannel.test.tsx docs/superpowers/plans/2026-06-23-project-priority-channel.md
git commit -m "feat: wire project priority channel tab"
```

### Task 4: Final Verification

**Files:**
- No new files expected unless verification exposes failures.

- [ ] **Step 1: Run full verification**

Run:

```bash
npm test -- projectPriority.test.ts ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx
npm run build
npm run lint
git diff --check
```

Expected: all pass.

- [ ] **Step 2: Inspect git status**

Run: `git status --short --branch`

Expected: only `.superpowers/` is untracked from the brainstorming companion, or a clean tracked diff if final fixes are still pending.

- [ ] **Step 3: Commit final fixes if needed**

If verification required code fixes, commit them with:

```bash
git add <verified files>
git commit -m "fix: stabilize project priority channel"
```

Do not commit `.superpowers/`.

## Self-Review

- Spec coverage: covered models, charter editing, deterministic review, table sorting, labeled matrix, channel tab integration, SignalHub boundary, and tests.
- Placeholder scan: no TBD/TODO placeholders.
- Type consistency: tab key is `priority`; model ids are `rice`, `wsjf`, and `cost_benefit`; project fields match the component and tests.
