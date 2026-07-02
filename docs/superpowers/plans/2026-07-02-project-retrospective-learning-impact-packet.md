# Project Retrospective Learning Impact Packet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact 20-point organization learning impact packet to project retrospective detail so PMO can accept retrospectives, collect lessons, and judge downstream SignalHub/OntoCore/priority-model effects without flattening the whole review into a wall of text.

**Architecture:** Keep the packet as a derived read-only model inside `ProjectPriorityWorkbench`, using the selected retrospective item and existing next-action logic. Render it after `复盘学习闭环` so it acts as the management-side learning impact summary, while project-channel Canvas remains the place where the retrospective document is authored.

**Tech Stack:** React + TypeScript, Vitest + Testing Library, existing CSS in `App.css`.

---

## Current Progress Evaluation

- Project tracking now has a 20-point delivery execution packet for requirement truth, ownership, PRD readiness, workflow, launch risk, and retrospective readiness.
- Retrospective management already supports project-channel Canvas document generation, material packets, acceptance gates, learning-loop steps, knowledge proposal drafting, OntoCore return requests, and learning archive confirmation.
- The remaining gap is the management-side impact layer: after review material exists, PMO needs one compact panel that translates the retrospective into organization learning, reverse signals, opportunity/Idea impact, model calibration, and owner handoff status.

## Next Batch Scope

Build `组织学习影响包` inside selected retrospective detail with 5 groups and 20 points:

- 指标与假设: 指标口径, 达成偏差, 假设结论, 证据强度
- 经验与反例: 可复用模式, 失败模式, 适用边界, 反方审查
- 知识回流: 知识提案, OntoCore 状态, 学习归档, 相似案例
- 组织影响: 反向 Signal, Opportunity 影响, Idea 状态, 优先级模型
- 治理动作: Owner 确认, PMO 验收, 补证路径, 下一步入口

### Task 1: Failing Test

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`

- [ ] **Step 1: Add a failing test**

Add a test near the existing retrospective material/acceptance tests:

```ts
it('renders a learning impact packet for retrospective acceptance and organization feedback', async () => {
  const user = userEvent.setup();

  render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

  const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
  await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

  const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
  const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
  const impactPacket = within(detail).getByRole('region', { name: '组织学习影响包' });

  for (const group of ['指标与假设', '经验与反例', '知识回流', '组织影响', '治理动作']) {
    expect(within(impactPacket).getByRole('article', { name: group })).toBeTruthy();
  }

  for (const label of [
    '指标口径',
    '达成偏差',
    '假设结论',
    '证据强度',
    '可复用模式',
    '失败模式',
    '适用边界',
    '反方审查',
    '知识提案',
    'OntoCore 状态',
    '学习归档',
    '相似案例',
    '反向 Signal',
    'Opportunity 影响',
    'Idea 状态',
    '优先级模型',
    'Owner 确认',
    'PMO 验收',
    '补证路径',
    '下一步入口',
  ]) {
    expect(within(impactPacket).getAllByText(label).length).toBeGreaterThan(0);
  }

  expect(within(impactPacket).queryByRole('textbox')).toBeNull();

  await user.click(within(impactPacket).getByRole('button', { name: '处理：治理动作' }));
  expect(within(detail).getByRole('region', { name: '复盘下一步' }).textContent).toContain('生成知识提案');
});
```

- [ ] **Step 2: Verify red**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "learning impact packet"
```

Expected: FAIL because `组织学习影响包` does not exist.

### Task 2: Implementation

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Add a packet model type**

Add:

```ts
type ProjectRetrospectiveLearningImpactGroup = {
  items: Array<{
    detail: string;
    label: string;
    value: string;
  }>;
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};
```

- [ ] **Step 2: Add `buildProjectRetrospectiveLearningImpactPacket`**

Build a helper that accepts a selected retrospective item and recommended next-entry label, returning 5 groups with 20 items.

- [ ] **Step 3: Render the packet**

Render `<section aria-label="组织学习影响包">` in project retrospective detail after `复盘学习闭环` and before optional effect/confirmation sections.

- [ ] **Step 4: Add compact CSS**

Add `.project-retrospective-learning-impact-packet` styles using a compact five-column grid and clamped details.

### Task 3: Verification And Commit

**Files:**
- Verify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Verify: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`

- [ ] **Step 1: Run the new test**

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "learning impact packet"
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
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx docs/superpowers/plans/2026-07-02-project-retrospective-learning-impact-packet.md
git commit -m "feat: add retrospective learning impact packet"
```
