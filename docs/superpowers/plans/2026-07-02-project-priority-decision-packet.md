# Project Priority Decision Packet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact 20-point priority decision packet to the project priority review meeting workspace.

**Architecture:** Keep the feature inside `ProjectPriorityWorkbench` as a derived, read-only meeting control surface. Reuse ranked project entries, committee calibration gaps, priority publish receipts, tracking items, and retrospective items instead of introducing new persistence.

**Tech Stack:** React + TypeScript, Vitest + Testing Library, existing CSS in `App.css`.

---

## Current Progress Evaluation

- Project lifecycle shell is in place: overview, initiation management, priority management, tracking, and retrospective management are reachable as project management child nodes.
- Recent completed checkpoints added a project tracking command board, retrospective acceptance workbench, retrospective material packet, and PMO overview action radar.
- The remaining priority-management gap is meeting usability: the priority tab has a table, matrix, calibration queue, and publish guide, but lacks one compact operator panel that summarizes what the committee must decide before publishing.

## Next Batch Scope

Build `项目优先级决策包` with 5 scenario groups and 20 decision points:

- 模型与证据: 评估模型, 可排序项目, 证据缺口, AI 就绪
- 委员会校准: 校准分歧, 最大分歧, 委员会均值, 需要复核
- 组合取舍: S级候选, 高价值低投入, 暂缓候选, 资源冲突
- 发布准备: 发布项目数, 待回执, 冲突回执, PMO 协调
- 会后跟进: 跟进项目, 待效果回收, 复盘候选, 模型回写

### Task 1: Failing Test

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`

- [ ] **Step 1: Add the failing test**

Add a test near the existing priority review tests:

```ts
it('renders a priority decision packet with twenty meeting decision points and calibration handoff', async () => {
  const user = userEvent.setup();

  render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

  const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
  await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

  const meetingWorkspace = within(workbench).getByRole('region', { name: '优先级评审会议工作台' });
  const decisionPacket = within(meetingWorkspace).getByRole('region', { name: '项目优先级决策包' });

  for (const group of ['模型与证据', '委员会校准', '组合取舍', '发布准备', '会后跟进']) {
    expect(within(decisionPacket).getByRole('article', { name: group })).toBeTruthy();
  }

  for (const label of [
    '评估模型',
    '可排序项目',
    '证据缺口',
    'AI 就绪',
    '校准分歧',
    '最大分歧',
    '委员会均值',
    '需要复核',
    'S级候选',
    '高价值低投入',
    '暂缓候选',
    '资源冲突',
    '发布项目数',
    '待回执',
    '冲突回执',
    'PMO 协调',
    '跟进项目',
    '待效果回收',
    '复盘候选',
    '模型回写',
  ]) {
    expect(within(decisionPacket).getByText(label)).toBeTruthy();
  }

  expect(within(decisionPacket).queryByRole('textbox')).toBeNull();

  await user.click(within(decisionPacket).getByRole('button', { name: '处理：委员会校准' }));
  expect(within(screen.getByRole('complementary', { name: '项目优先级详情' })).getByRole('heading', { name: '模型字段' })).toBeTruthy();
});
```

- [ ] **Step 2: Verify red**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "priority decision packet"
```

Expected: FAIL because `项目优先级决策包` does not exist.

### Task 2: Implementation

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Add a packet group type**

Add a local type near other project management UI model types:

```ts
type ProjectPriorityDecisionPacketGroup = {
  items: Array<{ detail: string; label: string; value: string }>;
  label: string;
  onAction: () => void;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};
```

- [ ] **Step 2: Derive five groups in the priority render branch**

Inside the `activeScenario === 'priority'` branch, derive `priorityDecisionPacketGroups` from existing local data.

- [ ] **Step 3: Render the packet before `委员会校准分歧`**

Render a `<section aria-label="项目优先级决策包">` with 5 `article` groups and 20 `<dt>` labels.

- [ ] **Step 4: Add CSS**

Add `.project-priority-decision-packet` styles in `App.css` using compact grid layout, no nested cards, and stable text truncation.

### Task 3: Verification And Commit

**Files:**
- Verify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Verify: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`

- [ ] **Step 1: Run the new test**

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "priority decision packet"
```

Expected: PASS.

- [ ] **Step 2: Run component and channel tests**

```bash
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
npx vitest run src/App.projectPriorityChannel.test.tsx --no-file-parallelism
```

Expected: PASS.

- [ ] **Step 3: Run build and lint**

```bash
npm run build
npm run lint
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx docs/superpowers/plans/2026-07-02-project-priority-decision-packet.md
git commit -m "feat: add priority decision packet"
```
