# Project Tracking Delivery Execution Packet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact 20-point delivery execution packet to project tracking details so PMO can review requirement execution, ownership, PRD readiness, risk, launch, and retrospective readiness without scanning every section.

**Architecture:** Keep the feature inside `ProjectPriorityWorkbench` as a derived read-only model based on existing `ProjectTrackingItem`, effect fields, risk notes, and review context. Render it in the selected project tracking detail before the existing health grid and command board details.

**Tech Stack:** React + TypeScript, Vitest + Testing Library, existing CSS in `App.css`.

---

## Current Progress Evaluation

- The project management lifecycle now has overview action radar, initiation review, priority decision packet, project tracking command board, retrospective material packet, and retrospective acceptance.
- The remaining execution gap is daily project tracking: requirement progress is visible, but PMO lacks a compact 20-point execution checklist that groups requirement truth, ownership gaps, PRD readiness, workflow state, launch/effect, and retrospective readiness.
- This batch must not replace List/Jira/DeliveryHub. It should expose execution state and route the user to existing tracking actions.

## Next Batch Scope

Build `项目交付执行包` inside selected project tracking detail with 5 groups and 20 points:

- 需求台账: 需求总数, 已完成, 剩余需求, 逾期需求
- 责任与文档: Owner 缺口, PRD 缺口, 需求 List, BRD Canvas
- 流程与协同: 执行源, 工作流状态, 评审来源, 同步状态
- 上线与风险: 上线内容, 风险星级, Owner 风险, 沟通问题
- 效果与复盘: 效果回收, 分析链接, 复盘准备, 下一步动作

### Task 1: Failing Test

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`

- [ ] **Step 1: Add the failing test**

Add a test near the existing project tracking command board test:

```ts
it('renders a delivery execution packet with twenty requirement and launch checkpoints', async () => {
  const user = userEvent.setup();

  render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

  const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
  await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

  const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
  await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

  const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
  const packet = within(detail).getByRole('region', { name: '项目交付执行包' });

  for (const group of ['需求台账', '责任与文档', '流程与协同', '上线与风险', '效果与复盘']) {
    expect(within(packet).getByRole('article', { name: group })).toBeTruthy();
  }

  for (const label of [
    '需求总数',
    '已完成',
    '剩余需求',
    '逾期需求',
    'Owner 缺口',
    'PRD 缺口',
    '需求 List',
    'BRD Canvas',
    '执行源',
    '工作流状态',
    '评审来源',
    '同步状态',
    '上线内容',
    '风险星级',
    'Owner 风险',
    '沟通问题',
    '效果回收',
    '分析链接',
    '复盘准备',
    '下一步动作',
  ]) {
    expect(within(packet).getAllByText(label).length).toBeGreaterThan(0);
  }

  expect(within(packet).queryByRole('textbox')).toBeNull();

  await user.click(within(packet).getByRole('button', { name: '处理：效果与复盘' }));
  expect(within(detail).getByRole('region', { name: '项目跟进下一步' }).textContent).toContain('生成效果回收同步');
});
```

- [ ] **Step 2: Verify red**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "delivery execution packet"
```

Expected: FAIL because `项目交付执行包` does not exist.

### Task 2: Implementation

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Add a packet model type**

Add:

```ts
type ProjectTrackingDeliveryExecutionGroup = {
  items: Array<{ detail: string; label: string; value: string }>;
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};
```

- [ ] **Step 2: Add `buildProjectTrackingDeliveryExecutionPacket`**

Build a helper that accepts selected tracking item, effect summary/link, next action, review context, and saved risk note, returning 5 groups with 20 items.

- [ ] **Step 3: Render the packet**

Render `<section aria-label="项目交付执行包">` in project tracking detail after `项目跟进控制台` and before `项目健康摘要`.

- [ ] **Step 4: Add compact CSS**

Add `.project-tracking-delivery-packet` styles using a compact five-column grid and clamped details.

### Task 3: Verification And Commit

**Files:**
- Verify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Verify: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`

- [ ] **Step 1: Run the new test**

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism -t "delivery execution packet"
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
git add apps/cognitive-os/src/App.css apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx docs/superpowers/plans/2026-07-02-project-tracking-delivery-execution-packet.md
git commit -m "feat: add project delivery execution packet"
```
