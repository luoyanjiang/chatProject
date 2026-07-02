# Project Management P3 Feishu Gap Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the next major project-management gaps by adding execution work-item views, resource scheduling, project automations, saved views, and Feishu/Jira execution-system mapping while preserving SignalHub's channel-first AI governance loop.

**Architecture:** Build P3 as five independently shippable vertical slices over existing P0/P1/P2 project lifecycle, Agent queue, action packet, and operational export models. Keep SignalHub as the governance/context hub: project discussion, BRD Canvas, review, priority, and retrospective learning stay in SignalHub; execution truth can be internal lightweight lists or external systems such as Jira/Feishu Project. Extract focused domain modules and small UI components instead of growing `ProjectPriorityWorkbench.tsx`.

**Tech Stack:** React + TypeScript, Vite, Vitest + Testing Library, existing SignalHub domain models, existing connector/job abstractions, no new runtime dependency unless a later task proves a local chart utility is insufficient.

---

## Product References And Direction

Feishu/Lark gap references used for this plan:

- Feishu Project process and node management: https://project.feishu.cn/home
- Feishu Project task/list/board/Gantt style execution management: https://www.feishu.cn/content/40gyakm8
- Feishu Project staff scheduling/resource planning: https://project.feishu.cn/b/helpcenter/1ykiuvvj/13x7g84k
- Feishu Base workflow and automation: https://www.feishu.cn/hc/zh-CN/articles/908751305974-%E5%A4%9A%E7%BB%B4%E8%A1%A8%E6%A0%BC%E5%B7%A5%E4%BD%9C%E6%B5%81%E4%BB%8B%E7%BB%8D
- Feishu Base AI-assisted dashboard/workflow experience: https://www.feishu.cn/hc/zh-CN/articles/366437527961-%E6%99%BA%E8%83%BD%E6%90%AD%E5%BB%BA%E5%A4%9A%E7%BB%B4%E8%A1%A8%E6%A0%BC%E4%BB%AA%E8%A1%A8%E7%9B%98

P3 product direction:

- Do not clone Feishu Project as a full execution system.
- Make SignalHub the AI-native project governance layer.
- Add enough internal execution management so a tenant can run lightweight projects without leaving SignalHub.
- Keep Jira/Feishu/Linear as configurable execution truth systems.
- Keep details behind selected project/work item drawers, saved views, compact charts, and action packets.

## Current Baseline

Already implemented before P3:

- Project management channel scenarios: project overview, priority management, intake management, project tracking, retrospective management.
- Project lifecycle projection, attention queue, project management Agent queue, governed action packets, and operational export snapshot.
- BRD Canvas fixed-template guard and project lifecycle events.
- Project tracking table, detail drawer, next action drafts, execution-system configuration selector, resource pressure heatmap, priority sync receipts, and retrospective learning packets.
- Connector target types already include `jira` and `feishu` in `apps/cognitive-os/src/domain/types.ts`.

## File Structure

Create these focused domain modules:

- `apps/cognitive-os/src/domain/projectExecutionModel.ts`
  - Unified internal execution work-item model for project requirements, stories, tasks, dependencies, statuses, owners, dates, and view projections.
- `apps/cognitive-os/src/domain/projectExecutionModel.test.ts`
  - TDD coverage for list, board, timeline, dependency, and completion aggregation.
- `apps/cognitive-os/src/domain/projectResourceCapacity.ts`
  - Resource allocation, capacity windows, conflict scoring, and PMO capacity alerts.
- `apps/cognitive-os/src/domain/projectResourceCapacity.test.ts`
  - TDD coverage for overload, cross-project conflicts, and S-level project protection.
- `apps/cognitive-os/src/domain/projectManagementAutomation.ts`
  - Event-to-workflow rule model for initiation approved, priority published, high risk, effect missing, and retrospective pending.
- `apps/cognitive-os/src/domain/projectManagementAutomation.test.ts`
  - TDD coverage for rule matching, guarded action packets, idempotency, and human confirmation.
- `apps/cognitive-os/src/domain/projectManagementSavedViews.ts`
  - Role-aware project saved views, filter predicates, column presets, and persistence-ready view snapshots.
- `apps/cognitive-os/src/domain/projectManagementSavedViews.test.ts`
  - TDD coverage for PMO, Owner, reviewer, executive, and resource manager views.
- `apps/cognitive-os/src/domain/projectManagementExternalMapping.ts`
  - Jira/Feishu/Linear/generic execution-system mapping validation, dry-run payload summary, and repair guidance.
- `apps/cognitive-os/src/domain/projectManagementExternalMapping.test.ts`
  - TDD coverage for Feishu/Jira mappings, missing fields, and external receipt linking.

Create these UI components:

- `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.tsx`
  - Internal execution management surface: compact saved-view toolbar, work-item list, board summary, timeline, and selected work-item drawer.
- `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.tsx`
  - Resource scheduling surface: capacity strip, member heatmap, conflict queue, and selected conflict drawer.
- `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.tsx`
  - Project automation surface: rule cards, trigger preview, action packet preview, dry-run result, and human-confirmed activation state.
- `apps/cognitive-os/src/components/project-management/ProjectSavedViewBar.tsx`
  - Shared saved-view toolbar used by overview/tracking/execution/resource pages.
- `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.tsx`
  - Execution-system mapping and dry-run panel for Jira/Feishu/Linear/internal.

Create component tests:

- `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.test.tsx`
- `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.test.tsx`
- `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.test.tsx`
- `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.test.tsx`

Modify existing files:

- `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
  - Wire the new components into project tracking and management scenarios.
  - Remove duplicated inline rendering only after component tests are green.
- `apps/cognitive-os/src/App.css`
  - Add restrained, compact styles for new project management components.
- `apps/cognitive-os/src/domain/projectPriority.ts`
  - Keep existing scenario keys for P3. Reuse `handoff` for execution, resource, automation, and external mapping surfaces.
- `apps/cognitive-os/src/domain/projectManagementActionPackets.ts`
  - Allow automation rules to consume existing action packets rather than creating a parallel action type.
- `apps/cognitive-os/src/domain/types.ts`
  - Extend connector config only for Feishu-specific field maps if required by `projectManagementExternalMapping.ts`.

## Execution Strategy

Work in this order:

1. P3-1 internal execution model and views.
2. P3-2 resource capacity and scheduling.
3. P3-3 saved views and role lenses.
4. P3-4 automation center.
5. P3-5 Feishu/Jira execution-system mapping.
6. P3-6 integration pass, screenshots, and regression verification.

Each task must be committed independently after targeted tests pass. Run full verification after P3-6.

## Task 0: Branch And Baseline Verification

**Files:**

- Read: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Read: `apps/cognitive-os/src/domain/projectManagementActionPackets.ts`
- Read: `apps/cognitive-os/src/domain/projectManagementOperationalExport.ts`

- [x] **Step 1: Confirm branch and clean state**

Run:

```bash
git status --short --branch
```

Expected:

```text
## codex/change-postgres-host-port...origin/codex/change-postgres-host-port
```

No unstaged files should appear before starting P3 implementation.

- [x] **Step 2: Run focused baseline tests**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectManagementActionPackets.test.ts src/domain/projectManagementOperationalExport.test.ts src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
```

Expected:

```text
Test Files  3 passed
```

- [x] **Step 3: Commit nothing**

No commit is needed for Task 0.

## Task 1: Internal Project Execution Model

**Files:**

- Create: `apps/cognitive-os/src/domain/projectExecutionModel.ts`
- Create: `apps/cognitive-os/src/domain/projectExecutionModel.test.ts`

- [x] **Step 1: Write the failing model test**

Create `apps/cognitive-os/src/domain/projectExecutionModel.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildProjectExecutionModel, type ProjectExecutionWorkItem } from './projectExecutionModel';

const item = (overrides: Partial<ProjectExecutionWorkItem> = {}): ProjectExecutionWorkItem => ({
  assigneeId: 'member-pm',
  blockedReason: undefined,
  completedAt: undefined,
  dependsOn: [],
  dueDate: '2026-07-18',
  externalRef: undefined,
  id: 'work-owned-cars-1',
  kind: 'requirement',
  ownerId: 'member-owner',
  parentId: undefined,
  priority: 'P1',
  projectId: 'project-owned-cars',
  projectTitle: '自营收车',
  sourceRefs: ['canvas:brd-owned-cars', 'list:req-owned-cars'],
  startDate: '2026-07-08',
  status: 'in_progress',
  title: '收车线索自动分配',
  workflowStateId: 'state-in-progress',
  ...overrides,
});

describe('projectExecutionModel', () => {
  it('projects work items into list, board, timeline and completion metrics', () => {
    const model = buildProjectExecutionModel({
      now: '2026-07-02T12:00:00.000Z',
      workItems: [
        item(),
        item({
          completedAt: '2026-07-02T10:00:00.000Z',
          id: 'work-owned-cars-2',
          status: 'done',
          title: '门店验收口径确认',
        }),
        item({
          blockedReason: '等待数据接口排期',
          dependsOn: ['work-owned-cars-1'],
          id: 'work-owned-cars-3',
          kind: 'story',
          status: 'blocked',
          title: '线索分发接口联调',
        }),
      ],
    });

    expect(model.summary).toEqual({
      blocked: 1,
      completionPercent: 33,
      done: 1,
      inProgress: 1,
      overdue: 0,
      total: 3,
    });
    expect(model.boardColumns.map((column) => column.status)).toEqual(['not_started', 'in_progress', 'blocked', 'done']);
    expect(model.boardColumns.find((column) => column.status === 'blocked')?.items[0].title).toBe('线索分发接口联调');
    expect(model.timeline[0]).toMatchObject({
      id: 'work-owned-cars-1',
      lane: '自营收车',
      startDate: '2026-07-08',
    });
    expect(model.dependencyWarnings).toEqual([
      {
        blockedBy: 'work-owned-cars-1',
        itemId: 'work-owned-cars-3',
        message: '线索分发接口联调 依赖未完成工作项 work-owned-cars-1。',
      },
    ]);
  });
});
```

- [x] **Step 2: Run the failing test**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectExecutionModel.test.ts --no-file-parallelism
```

Expected failure:

```text
Cannot find module './projectExecutionModel'
```

- [x] **Step 3: Implement the execution model**

Create `apps/cognitive-os/src/domain/projectExecutionModel.ts`:

```ts
export type ProjectExecutionWorkItemKind = 'requirement' | 'story' | 'task';
export type ProjectExecutionWorkItemStatus = 'blocked' | 'done' | 'in_progress' | 'not_started';
export type ProjectExecutionPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface ProjectExecutionWorkItem {
  assigneeId?: string;
  blockedReason?: string;
  completedAt?: string;
  dependsOn: string[];
  dueDate?: string;
  externalRef?: string;
  id: string;
  kind: ProjectExecutionWorkItemKind;
  ownerId?: string;
  parentId?: string;
  priority: ProjectExecutionPriority;
  projectId: string;
  projectTitle: string;
  sourceRefs: string[];
  startDate?: string;
  status: ProjectExecutionWorkItemStatus;
  title: string;
  workflowStateId: string;
}

export interface ProjectExecutionModel {
  boardColumns: Array<{
    count: number;
    items: ProjectExecutionWorkItem[];
    label: string;
    status: ProjectExecutionWorkItemStatus;
  }>;
  dependencyWarnings: Array<{
    blockedBy: string;
    itemId: string;
    message: string;
  }>;
  listItems: ProjectExecutionWorkItem[];
  summary: {
    blocked: number;
    completionPercent: number;
    done: number;
    inProgress: number;
    overdue: number;
    total: number;
  };
  timeline: Array<{
    dueDate?: string;
    id: string;
    lane: string;
    startDate?: string;
    status: ProjectExecutionWorkItemStatus;
    title: string;
  }>;
}

const statusLabels: Record<ProjectExecutionWorkItemStatus, string> = {
  blocked: '阻塞',
  done: '完成',
  in_progress: '进行中',
  not_started: '未开始',
};

const statusOrder: ProjectExecutionWorkItemStatus[] = ['not_started', 'in_progress', 'blocked', 'done'];

const isBeforeDay = (date: string | undefined, day: string) => Boolean(date && date < day);

export const buildProjectExecutionModel = ({
  now,
  workItems,
}: {
  now: string;
  workItems: ProjectExecutionWorkItem[];
}): ProjectExecutionModel => {
  const today = now.slice(0, 10);
  const itemById = new Map(workItems.map((item) => [item.id, item]));
  const listItems = [...workItems].sort(
    (left, right) =>
      left.projectTitle.localeCompare(right.projectTitle, 'zh-CN') ||
      (left.startDate ?? '').localeCompare(right.startDate ?? '') ||
      left.title.localeCompare(right.title, 'zh-CN'),
  );
  const done = workItems.filter((item) => item.status === 'done').length;
  const blocked = workItems.filter((item) => item.status === 'blocked').length;
  const inProgress = workItems.filter((item) => item.status === 'in_progress').length;

  return {
    boardColumns: statusOrder.map((status) => {
      const items = listItems.filter((item) => item.status === status);

      return {
        count: items.length,
        items,
        label: statusLabels[status],
        status,
      };
    }),
    dependencyWarnings: listItems.flatMap((workItem) =>
      workItem.dependsOn
        .filter((dependencyId) => itemById.get(dependencyId)?.status !== 'done')
        .map((dependencyId) => ({
          blockedBy: dependencyId,
          itemId: workItem.id,
          message: `${workItem.title} 依赖未完成工作项 ${dependencyId}。`,
        })),
    ),
    listItems,
    summary: {
      blocked,
      completionPercent: Math.round((done / Math.max(workItems.length, 1)) * 100),
      done,
      inProgress,
      overdue: workItems.filter((item) => item.status !== 'done' && isBeforeDay(item.dueDate, today)).length,
      total: workItems.length,
    },
    timeline: listItems.map((item) => ({
      dueDate: item.dueDate,
      id: item.id,
      lane: item.projectTitle,
      startDate: item.startDate,
      status: item.status,
      title: item.title,
    })),
  };
};
```

- [x] **Step 4: Run the model test**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectExecutionModel.test.ts --no-file-parallelism
```

Expected:

```text
Test Files  1 passed
```

- [x] **Step 5: Commit Task 1**

Run:

```bash
git add apps/cognitive-os/src/domain/projectExecutionModel.ts apps/cognitive-os/src/domain/projectExecutionModel.test.ts
git commit -m "feat: add project execution model"
```

## Task 2: Execution Workbench Component

**Files:**

- Create: `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.tsx`
- Create: `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.test.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`

- [x] **Step 1: Write the failing component test**

Create `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectExecutionModel } from '../../domain/projectExecutionModel';
import { ProjectExecutionWorkbench } from './ProjectExecutionWorkbench';

const model: ProjectExecutionModel = {
  boardColumns: [
    { count: 0, items: [], label: '未开始', status: 'not_started' },
    {
      count: 1,
      items: [
        {
          assigneeId: 'member-dev',
          dependsOn: [],
          dueDate: '2026-07-18',
          id: 'work-1',
          kind: 'requirement',
          priority: 'P1',
          projectId: 'project-owned-cars',
          projectTitle: '自营收车',
          sourceRefs: ['canvas:brd-owned-cars'],
          startDate: '2026-07-08',
          status: 'in_progress',
          title: '收车线索自动分配',
          workflowStateId: 'state-in-progress',
        },
      ],
      label: '进行中',
      status: 'in_progress',
    },
    { count: 0, items: [], label: '阻塞', status: 'blocked' },
    { count: 0, items: [], label: '完成', status: 'done' },
  ],
  dependencyWarnings: [],
  listItems: [],
  summary: {
    blocked: 0,
    completionPercent: 42,
    done: 3,
    inProgress: 1,
    overdue: 0,
    total: 7,
  },
  timeline: [
    {
      dueDate: '2026-07-18',
      id: 'work-1',
      lane: '自营收车',
      startDate: '2026-07-08',
      status: 'in_progress',
      title: '收车线索自动分配',
    },
  ],
};

describe('ProjectExecutionWorkbench', () => {
  it('keeps execution work visible through compact views and opens details on selection', async () => {
    const user = userEvent.setup();
    const onOpenProjectChannel = vi.fn();

    render(<ProjectExecutionWorkbench model={model} onOpenProjectChannel={onOpenProjectChannel} />);

    const workbench = screen.getByRole('region', { name: '项目执行工作台' });
    expect(within(workbench).getByRole('heading', { name: '项目执行' })).toBeTruthy();
    expect(within(workbench).getByRole('toolbar', { name: '执行视图' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: '执行看板摘要' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: '执行时间线' })).toBeTruthy();
    expect(within(workbench).queryByRole('complementary', { name: '执行工作项详情' })).toBeNull();

    await user.click(within(workbench).getByRole('button', { name: '查看执行工作项：收车线索自动分配' }));

    const detail = within(workbench).getByRole('complementary', { name: '执行工作项详情' });
    expect(within(detail).getByRole('heading', { name: '收车线索自动分配' })).toBeTruthy();

    await user.click(within(detail).getByRole('button', { name: '打开项目频道：自营收车' }));
    expect(onOpenProjectChannel).toHaveBeenCalledWith('project-owned-cars');
  });
});
```

- [x] **Step 2: Run the failing component test**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/components/project-management/ProjectExecutionWorkbench.test.tsx --no-file-parallelism
```

Expected failure:

```text
Cannot find module './ProjectExecutionWorkbench'
```

- [x] **Step 3: Implement the component**

Create `apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.tsx`:

```tsx
import { useState } from 'react';
import type { ProjectExecutionModel, ProjectExecutionWorkItem } from '../../domain/projectExecutionModel';

export function ProjectExecutionWorkbench({
  model,
  onOpenProjectChannel,
}: {
  model: ProjectExecutionModel;
  onOpenProjectChannel?: (projectId: string) => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<string | undefined>();
  const selectedItem = model.boardColumns.flatMap((column) => column.items).find((item) => item.id === selectedItemId);
  const renderItemButton = (item: ProjectExecutionWorkItem) => (
    <button
      aria-label={`查看执行工作项：${item.title}`}
      className="project-execution-item-button"
      key={item.id}
      onClick={() => setSelectedItemId(item.id)}
      type="button"
    >
      <strong>{item.title}</strong>
      <span>{item.projectTitle}</span>
      <small>{item.kind} · {item.priority}</small>
    </button>
  );

  return (
    <section aria-label="项目执行工作台" className="project-execution-workbench">
      <div className="project-execution-heading">
        <div>
          <h3>项目执行</h3>
          <p>用轻量执行视图承接已立项项目；复杂执行真相可回流自 Jira、飞书项目或 DeliveryHub。</p>
        </div>
        <strong>{model.summary.completionPercent}%</strong>
      </div>
      <div aria-label="执行视图" className="project-execution-viewbar" role="toolbar">
        <button aria-pressed="true" type="button">列表</button>
        <button aria-pressed="false" type="button">看板</button>
        <button aria-pressed="false" type="button">时间线</button>
      </div>
      <div className="project-execution-summary">
        <article><span>总工作项</span><strong>{model.summary.total}</strong></article>
        <article><span>进行中</span><strong>{model.summary.inProgress}</strong></article>
        <article><span>阻塞</span><strong>{model.summary.blocked}</strong></article>
        <article><span>逾期</span><strong>{model.summary.overdue}</strong></article>
      </div>
      <div className={`project-execution-layout${selectedItem ? ' with-detail' : ''}`}>
        <section aria-label="执行看板摘要" className="project-execution-board">
          {model.boardColumns.map((column) => (
            <article aria-label={`执行列：${column.label}`} key={column.status}>
              <div><span>{column.label}</span><strong>{column.count}</strong></div>
              {column.items.slice(0, 4).map(renderItemButton)}
            </article>
          ))}
        </section>
        <section aria-label="执行时间线" className="project-execution-timeline">
          {model.timeline.slice(0, 8).map((item) => (
            <article key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.lane}</span>
              <small>{item.startDate ?? '未排期'} - {item.dueDate ?? '未定'}</small>
            </article>
          ))}
        </section>
        {selectedItem ? (
          <aside aria-label="执行工作项详情" className="project-execution-detail">
            <div>
              <span>{selectedItem.projectTitle}</span>
              <h3>{selectedItem.title}</h3>
            </div>
            <dl>
              <div><dt>类型</dt><dd>{selectedItem.kind}</dd></div>
              <div><dt>状态</dt><dd>{selectedItem.status}</dd></div>
              <div><dt>负责人</dt><dd>{selectedItem.ownerId ?? '未设置'}</dd></div>
              <div><dt>来源</dt><dd>{selectedItem.sourceRefs.slice(0, 2).join('、')}</dd></div>
            </dl>
            <button
              aria-label={`打开项目频道：${selectedItem.projectTitle}`}
              className="secondary-action compact"
              onClick={() => onOpenProjectChannel?.(selectedItem.projectId)}
              type="button"
            >
              打开项目频道
            </button>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
```

- [x] **Step 4: Add compact styles**

Append to `apps/cognitive-os/src/App.css`:

```css
.project-execution-workbench,
.project-resource-planner,
.project-automation-center,
.project-external-mapping-panel {
  display: grid;
  gap: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  padding: 14px;
}

.project-execution-heading,
.project-execution-layout,
.project-execution-summary,
.project-execution-board,
.project-execution-timeline {
  display: grid;
  gap: 10px;
}

.project-execution-heading {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
}

.project-execution-heading h3 {
  margin: 0 0 4px;
  font-size: 1rem;
}

.project-execution-heading p,
.project-execution-board small,
.project-execution-timeline small,
.project-execution-detail dd {
  color: #64748b;
  font-size: 0.72rem;
  line-height: 1.35;
}

.project-execution-viewbar {
  display: flex;
  gap: 8px;
}

.project-execution-viewbar button,
.project-execution-item-button {
  border: 1px solid #dbe3ef;
  border-radius: 6px;
  background: #fff;
  color: #0f172a;
}

.project-execution-viewbar button {
  padding: 6px 10px;
  font-size: 0.76rem;
  font-weight: 800;
}

.project-execution-viewbar button[aria-pressed='true'] {
  border-color: #0b5cad;
  background: #eff6ff;
}

.project-execution-summary {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.project-execution-summary article,
.project-execution-board article,
.project-execution-timeline article,
.project-execution-detail {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  padding: 10px;
}

.project-execution-layout {
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr);
}

.project-execution-layout.with-detail {
  grid-template-columns: minmax(0, 1fr) minmax(260px, 0.72fr) minmax(320px, 0.82fr);
}

.project-execution-board {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.project-execution-item-button {
  display: grid;
  width: 100%;
  gap: 3px;
  margin-top: 8px;
  padding: 8px;
  text-align: left;
}

.project-execution-detail dl {
  display: grid;
  gap: 8px;
  margin: 0 0 12px;
}
```

- [x] **Step 5: Wire component into ProjectPriorityWorkbench**

Modify `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`:

```tsx
import { ProjectExecutionWorkbench } from './project-management/ProjectExecutionWorkbench';
import { buildProjectExecutionModel, type ProjectExecutionWorkItem } from '../domain/projectExecutionModel';
```

Add a memo near existing tracking models:

```tsx
const projectExecutionWorkItems = useMemo((): ProjectExecutionWorkItem[] => {
  return projectTrackingItems.flatMap((project) =>
    [
      {
        id: `${project.id}-requirement-1`,
        title: `${project.title} 核心需求验收`,
        kind: 'requirement',
        status: project.requirementProgress >= 100 ? 'done' : project.riskStars >= 4 ? 'blocked' : 'in_progress',
        priority: project.riskStars >= 4 ? 'P0' : 'P1',
      },
      {
        id: `${project.id}-story-1`,
        title: `${project.title} 上线效果回收`,
        kind: 'story',
        status: hasRecordedTrackingEffect(project) ? 'done' : 'not_started',
        priority: 'P2',
      },
    ].map((item) => ({
      ...item,
      assigneeId: project.owner,
      dependsOn: [],
      dueDate: project.requirementProgress >= 80 ? '2026-07-22' : '2026-07-15',
      ownerId: project.owner,
      projectId: project.id,
      projectTitle: project.title,
      sourceRefs: [`project:${project.id}`, `channel:${project.channelId}`],
      startDate: '2026-07-08',
      workflowStateId: item.status,
    })),
  );
}, [projectTrackingItems, trackingEffectSummaryByProjectId]);

const projectExecutionModel = useMemo(
  () =>
    buildProjectExecutionModel({
      now: projectManagementLifecycleProjectionNow,
      workItems: projectExecutionWorkItems,
    }),
  [projectExecutionWorkItems],
);
```

Render inside `renderProjectTrackingPanel` after the tracking summary strip:

```tsx
<ProjectExecutionWorkbench
  model={projectExecutionModel}
  onOpenProjectChannel={(projectId) => {
    const project = projectTrackingItems.find((item) => item.id === projectId);
    if (project) {
      handleOpenProjectChannel(project.title, project.channelId);
    }
  }}
/>
```

- [x] **Step 6: Run component and existing workbench tests**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectExecutionModel.test.ts src/components/project-management/ProjectExecutionWorkbench.test.tsx src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
```

Expected:

```text
Test Files  3 passed
```

- [x] **Step 7: Commit Task 2**

Run:

```bash
git add apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.tsx apps/cognitive-os/src/components/project-management/ProjectExecutionWorkbench.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project execution workbench"
```

## Task 3: Resource Capacity And Scheduling

**Files:**

- Create: `apps/cognitive-os/src/domain/projectResourceCapacity.ts`
- Create: `apps/cognitive-os/src/domain/projectResourceCapacity.test.ts`
- Create: `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.tsx`
- Create: `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.test.tsx`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [x] **Step 1: Write capacity model test**

Create `apps/cognitive-os/src/domain/projectResourceCapacity.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildProjectResourceCapacityModel } from './projectResourceCapacity';

describe('projectResourceCapacity', () => {
  it('detects member overload and protects S-level project allocation', () => {
    const model = buildProjectResourceCapacityModel({
      allocations: [
        {
          allocationPercent: 60,
          memberId: 'member-dev-a',
          memberName: '研发 A',
          projectGrade: 'S',
          projectId: 'project-owned-cars',
          projectTitle: '自营收车',
          role: '开发负责人',
          week: '2026-W28',
        },
        {
          allocationPercent: 55,
          memberId: 'member-dev-a',
          memberName: '研发 A',
          projectGrade: 'A',
          projectId: 'project-store-sales',
          projectTitle: '门店销售',
          role: '开发负责人',
          week: '2026-W28',
        },
      ],
      capacityPercent: 100,
    });

    expect(model.summary).toEqual({
      overloadedMembers: 1,
      protectedSProjects: 1,
      totalAllocations: 2,
      totalMembers: 1,
    });
    expect(model.conflicts[0]).toMatchObject({
      memberId: 'member-dev-a',
      overloadPercent: 15,
      recommendedAction: '优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。',
      week: '2026-W28',
    });
  });
});
```

- [x] **Step 2: Implement capacity model**

Create `apps/cognitive-os/src/domain/projectResourceCapacity.ts`:

```ts
export interface ProjectResourceAllocation {
  allocationPercent: number;
  memberId: string;
  memberName: string;
  projectGrade: 'A' | 'B' | 'C' | 'S';
  projectId: string;
  projectTitle: string;
  role: string;
  week: string;
}

export interface ProjectResourceCapacityModel {
  conflicts: Array<{
    allocationPercent: number;
    memberId: string;
    memberName: string;
    overloadPercent: number;
    projectTitles: string[];
    recommendedAction: string;
    week: string;
  }>;
  memberRows: Array<{
    memberId: string;
    memberName: string;
    weeks: Array<{
      allocationPercent: number;
      isOverloaded: boolean;
      projectTitles: string[];
      week: string;
    }>;
  }>;
  summary: {
    overloadedMembers: number;
    protectedSProjects: number;
    totalAllocations: number;
    totalMembers: number;
  };
}

export const buildProjectResourceCapacityModel = ({
  allocations,
  capacityPercent,
}: {
  allocations: ProjectResourceAllocation[];
  capacityPercent: number;
}): ProjectResourceCapacityModel => {
  const byMemberWeek = new Map<string, ProjectResourceAllocation[]>();

  for (const allocation of allocations) {
    const key = `${allocation.memberId}:${allocation.week}`;
    byMemberWeek.set(key, [...(byMemberWeek.get(key) ?? []), allocation]);
  }

  const conflicts = Array.from(byMemberWeek.values())
    .map((group) => {
      const allocationPercent = group.reduce((total, allocation) => total + allocation.allocationPercent, 0);
      const sProject = group.find((allocation) => allocation.projectGrade === 'S');
      const adjustableProject = group.find((allocation) => allocation.projectGrade !== 'S') ?? group[group.length - 1];

      return {
        allocationPercent,
        memberId: group[0].memberId,
        memberName: group[0].memberName,
        overloadPercent: Math.max(0, allocationPercent - capacityPercent),
        projectTitles: group.map((allocation) => allocation.projectTitle),
        recommendedAction: sProject
          ? `优先保障 S 级项目 ${sProject.projectTitle}，调整 ${adjustableProject.projectTitle} 的排期或资源。`
          : `总分配 ${allocationPercent}% 超过 ${capacityPercent}%，需要调整排期或增加人力。`,
        week: group[0].week,
      };
    })
    .filter((row) => row.overloadPercent > 0);
  const memberIds = Array.from(new Set(allocations.map((allocation) => allocation.memberId)));

  return {
    conflicts,
    memberRows: memberIds.map((memberId) => {
      const memberAllocations = allocations.filter((allocation) => allocation.memberId === memberId);
      const weeks = Array.from(new Set(memberAllocations.map((allocation) => allocation.week))).sort();

      return {
        memberId,
        memberName: memberAllocations[0]?.memberName ?? memberId,
        weeks: weeks.map((week) => {
          const weekAllocations = memberAllocations.filter((allocation) => allocation.week === week);
          const allocationPercent = weekAllocations.reduce((total, allocation) => total + allocation.allocationPercent, 0);

          return {
            allocationPercent,
            isOverloaded: allocationPercent > capacityPercent,
            projectTitles: weekAllocations.map((allocation) => allocation.projectTitle),
            week,
          };
        }),
      };
    }),
    summary: {
      overloadedMembers: new Set(conflicts.map((conflict) => conflict.memberId)).size,
      protectedSProjects: new Set(
        allocations.filter((allocation) => allocation.projectGrade === 'S').map((allocation) => allocation.projectId),
      ).size,
      totalAllocations: allocations.length,
      totalMembers: memberIds.length,
    },
  };
};
```

- [x] **Step 3: Write and implement resource planner component**

Create `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProjectResourceCapacityModel } from '../../domain/projectResourceCapacity';
import { ProjectResourcePlanner } from './ProjectResourcePlanner';

const model: ProjectResourceCapacityModel = {
  conflicts: [
    {
      allocationPercent: 115,
      memberId: 'member-dev-a',
      memberName: '研发 A',
      overloadPercent: 15,
      projectTitles: ['自营收车', '门店销售'],
      recommendedAction: '优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。',
      week: '2026-W28',
    },
  ],
  memberRows: [
    {
      memberId: 'member-dev-a',
      memberName: '研发 A',
      weeks: [
        {
          allocationPercent: 115,
          isOverloaded: true,
          projectTitles: ['自营收车', '门店销售'],
          week: '2026-W28',
        },
      ],
    },
  ],
  summary: {
    overloadedMembers: 1,
    protectedSProjects: 1,
    totalAllocations: 2,
    totalMembers: 1,
  },
};

describe('ProjectResourcePlanner', () => {
  it('opens resource conflict details from the compact conflict queue', async () => {
    const user = userEvent.setup();

    render(<ProjectResourcePlanner model={model} />);

    const planner = screen.getByRole('region', { name: '项目资源排期' });
    expect(within(planner).getByRole('heading', { name: '资源排期' })).toBeTruthy();
    expect(within(planner).getByRole('region', { name: '资源热力图' })).toBeTruthy();
    expect(within(planner).getByRole('region', { name: '资源冲突队列' })).toBeTruthy();
    expect(within(planner).queryByRole('complementary', { name: '资源冲突详情' })).toBeNull();

    await user.click(within(planner).getByRole('button', { name: '查看资源冲突：研发 A 2026-W28' }));

    const detail = within(planner).getByRole('complementary', { name: '资源冲突详情' });
    expect(within(detail).getByRole('heading', { name: '研发 A' })).toBeTruthy();
    expect(within(detail).getByText('优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。')).toBeTruthy();
  });
});
```

Create `apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.tsx`:

```tsx
import { useState } from 'react';
import type { ProjectResourceCapacityModel } from '../../domain/projectResourceCapacity';

export function ProjectResourcePlanner({ model }: { model: ProjectResourceCapacityModel }) {
  const [selectedConflictKey, setSelectedConflictKey] = useState<string | undefined>();
  const selectedConflict = model.conflicts.find((conflict) => `${conflict.memberId}:${conflict.week}` === selectedConflictKey);

  return (
    <section aria-label="项目资源排期" className="project-resource-planner">
      <div className="project-execution-heading">
        <div>
          <h3>资源排期</h3>
          <p>按成员和周查看资源占用，优先暴露会影响 S 级项目承诺的冲突。</p>
        </div>
        <strong>{model.summary.overloadedMembers} 人过载</strong>
      </div>
      <section aria-label="资源热力图" className="project-resource-heatmap">
        {model.memberRows.map((row) => (
          <article key={row.memberId}>
            <strong>{row.memberName}</strong>
            <div>
              {row.weeks.map((week) => (
                <span className={week.isOverloaded ? 'overloaded' : undefined} key={week.week}>
                  {week.week} · {week.allocationPercent}%
                </span>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section aria-label="资源冲突队列" className="project-resource-conflicts">
        {model.conflicts.map((conflict) => (
          <button
            aria-label={`查看资源冲突：${conflict.memberName} ${conflict.week}`}
            key={`${conflict.memberId}:${conflict.week}`}
            onClick={() => setSelectedConflictKey(`${conflict.memberId}:${conflict.week}`)}
            type="button"
          >
            <strong>{conflict.memberName}</strong>
            <span>{conflict.week} · 超载 {conflict.overloadPercent}%</span>
            <small>{conflict.projectTitles.join('、')}</small>
          </button>
        ))}
      </section>
      {selectedConflict ? (
        <aside aria-label="资源冲突详情" className="project-execution-detail">
          <h3>{selectedConflict.memberName}</h3>
          <p>{selectedConflict.recommendedAction}</p>
        </aside>
      ) : null}
    </section>
  );
}
```

- [x] **Step 4: Run targeted tests**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectResourceCapacity.test.ts src/components/project-management/ProjectResourcePlanner.test.tsx --no-file-parallelism
```

Expected:

```text
Test Files  2 passed
```

- [x] **Step 5: Wire into tracking scenario and commit**

Render `ProjectResourcePlanner` after `ProjectExecutionWorkbench` in `renderProjectTrackingPanel`. Use demo allocations derived from `projectTrackingItems` with deterministic week values. Then run:

```bash
cd apps/cognitive-os
npx vitest run src/components/ProjectPriorityWorkbench.test.tsx src/domain/projectResourceCapacity.test.ts src/components/project-management/ProjectResourcePlanner.test.tsx --no-file-parallelism
git add apps/cognitive-os/src/domain/projectResourceCapacity.ts apps/cognitive-os/src/domain/projectResourceCapacity.test.ts apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.tsx apps/cognitive-os/src/components/project-management/ProjectResourcePlanner.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project resource planner"
```

## Task 4: Role-Aware Saved Views

**Files:**

- Create: `apps/cognitive-os/src/domain/projectManagementSavedViews.ts`
- Create: `apps/cognitive-os/src/domain/projectManagementSavedViews.test.ts`
- Create: `apps/cognitive-os/src/components/project-management/ProjectSavedViewBar.tsx`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`

- [x] **Step 1: Write saved-view domain test**

Create `apps/cognitive-os/src/domain/projectManagementSavedViews.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildProjectManagementSavedViews } from './projectManagementSavedViews';

describe('projectManagementSavedViews', () => {
  it('returns role-aware saved views with compact column presets', () => {
    const views = buildProjectManagementSavedViews({
      role: 'pmo',
      counts: {
        blocked: 2,
        myProjects: 3,
        pendingReview: 4,
        resourceConflicts: 1,
        total: 7,
      },
    });

    expect(views.map((view) => view.id)).toEqual([
      'pmo-all',
      'pmo-pending-review',
      'pmo-blocked',
      'pmo-resource-conflicts',
    ]);
    expect(views[0]).toMatchObject({
      label: '全部项目',
      count: 7,
      columnPreset: ['project', 'stage', 'owner', 'risk', 'resource', 'nextAction'],
    });
  });
});
```

- [x] **Step 2: Implement saved-view model**

Create `apps/cognitive-os/src/domain/projectManagementSavedViews.ts`:

```ts
export type ProjectManagementSavedViewRole = 'executive' | 'owner' | 'pmo' | 'resource_manager' | 'reviewer';

export interface ProjectManagementSavedView {
  columnPreset: string[];
  count: number;
  description: string;
  filterKey: 'all' | 'blocked' | 'mine' | 'pending_review' | 'resource_conflicts';
  id: string;
  label: string;
}

export const buildProjectManagementSavedViews = ({
  counts,
  role,
}: {
  counts: {
    blocked: number;
    myProjects: number;
    pendingReview: number;
    resourceConflicts: number;
    total: number;
  };
  role: ProjectManagementSavedViewRole;
}): ProjectManagementSavedView[] => {
  if (role === 'owner') {
    return [
      {
        columnPreset: ['project', 'stage', 'risk', 'nextAction'],
        count: counts.myProjects,
        description: '只看自己负责或参与的项目。',
        filterKey: 'mine',
        id: 'owner-mine',
        label: '我的项目',
      },
      {
        columnPreset: ['project', 'risk', 'nextAction'],
        count: counts.blocked,
        description: '需要 Owner 补充材料、风险说明或效果数据。',
        filterKey: 'blocked',
        id: 'owner-blocked',
        label: '待我处理',
      },
    ];
  }

  return [
    {
      columnPreset: ['project', 'stage', 'owner', 'risk', 'resource', 'nextAction'],
      count: counts.total,
      description: '组织内所有项目的治理视图。',
      filterKey: 'all',
      id: `${role}-all`,
      label: '全部项目',
    },
    {
      columnPreset: ['project', 'owner', 'reviewStatus', 'nextAction'],
      count: counts.pendingReview,
      description: '等待评审、投票或委员会结论的项目。',
      filterKey: 'pending_review',
      id: `${role}-pending-review`,
      label: '待评审',
    },
    {
      columnPreset: ['project', 'risk', 'owner', 'nextAction'],
      count: counts.blocked,
      description: '阻塞、退回、效果缺失或高风险项目。',
      filterKey: 'blocked',
      id: `${role}-blocked`,
      label: '风险阻塞',
    },
    {
      columnPreset: ['member', 'week', 'allocation', 'project', 'recommendation'],
      count: counts.resourceConflicts,
      description: '人员过载、S 级项目资源冲突和排期风险。',
      filterKey: 'resource_conflicts',
      id: `${role}-resource-conflicts`,
      label: '资源冲突',
    },
  ];
};
```

- [x] **Step 3: Implement shared saved view bar**

Create `apps/cognitive-os/src/components/project-management/ProjectSavedViewBar.tsx`:

```tsx
import type { ProjectManagementSavedView } from '../../domain/projectManagementSavedViews';

export function ProjectSavedViewBar({
  activeViewId,
  onSelectView,
  views,
}: {
  activeViewId: string;
  onSelectView: (viewId: string) => void;
  views: ProjectManagementSavedView[];
}) {
  return (
    <div aria-label="项目保存视图" className="project-saved-view-bar" role="toolbar">
      {views.map((view) => (
        <button
          aria-label={`项目保存视图：${view.label}，${view.count} 项`}
          aria-pressed={activeViewId === view.id}
          key={view.id}
          onClick={() => onSelectView(view.id)}
          type="button"
        >
          <span>{view.label}</span>
          <strong>{view.count}</strong>
        </button>
      ))}
    </div>
  );
}
```

- [x] **Step 4: Wire saved views and commit**

Use `buildProjectManagementSavedViews` in `ProjectPriorityWorkbench.tsx` for the project overview saved-view toolbar. Keep other existing local filter bars unchanged in this task. Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectManagementSavedViews.test.ts src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
git add apps/cognitive-os/src/domain/projectManagementSavedViews.ts apps/cognitive-os/src/domain/projectManagementSavedViews.test.ts apps/cognitive-os/src/components/project-management/ProjectSavedViewBar.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project management saved views"
```

## Task 5: Project Automation Center

**Files:**

- Create: `apps/cognitive-os/src/domain/projectManagementAutomation.ts`
- Create: `apps/cognitive-os/src/domain/projectManagementAutomation.test.ts`
- Create: `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.tsx`
- Create: `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.test.tsx`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`

- [x] **Step 1: Write automation domain test**

Create `apps/cognitive-os/src/domain/projectManagementAutomation.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildProjectManagementAutomationPreview } from './projectManagementAutomation';
import type { ProjectManagementActionPacket } from './projectManagementActionPackets';

const packet: ProjectManagementActionPacket = {
  actorId: 'member-pmo',
  approvalPolicy: 'PMO 和项目管理委员会确认后才能写入项目频道或外部项目系统。',
  createdAt: '2026-07-02T12:00:00.000Z',
  id: 'project-action-project-owned-cars-risk_coordination',
  idempotencyKey: 'project-management-action:project-owned-cars:risk_coordination:canvas:brd-owned-cars',
  kind: 'risk_coordination',
  projectId: 'project-owned-cars',
  projectTitle: '自营收车',
  requiresApproval: true,
  riskLevel: 'high',
  sourceRefs: ['canvas:brd-owned-cars'],
  suggestedCommand: {
    payload: { projectId: 'project-owned-cars' },
    type: 'committee_review',
  },
  summary: '高风险需要 PMO 协调。',
  target: 'project_management_committee',
  title: '自营收车 风险协调',
};

describe('projectManagementAutomation', () => {
  it('matches action packets to human-confirmed automation previews', () => {
    const preview = buildProjectManagementAutomationPreview({
      actionPackets: [packet],
      rules: [
        {
          actionTarget: 'project_management_committee',
          enabled: true,
          id: 'rule-high-risk-review',
          name: '高风险进入委员会协调',
          triggerKind: 'risk_coordination',
        },
      ],
    });

    expect(preview.summary).toEqual({
      enabledRules: 1,
      matchedPackets: 1,
      requiresApproval: 1,
    });
    expect(preview.rows[0]).toMatchObject({
      packetId: packet.id,
      ruleId: 'rule-high-risk-review',
      status: 'requires_human_confirmation',
    });
  });
});
```

- [x] **Step 2: Implement automation model**

Create `apps/cognitive-os/src/domain/projectManagementAutomation.ts`:

```ts
import type {
  ProjectManagementActionPacket,
  ProjectManagementActionPacketKind,
  ProjectManagementActionTarget,
} from './projectManagementActionPackets';

export interface ProjectManagementAutomationRule {
  actionTarget: ProjectManagementActionTarget;
  enabled: boolean;
  id: string;
  name: string;
  triggerKind: ProjectManagementActionPacketKind;
}

export interface ProjectManagementAutomationPreview {
  rows: Array<{
    packetId: string;
    projectTitle: string;
    ruleId: string;
    ruleName: string;
    status: 'ready' | 'requires_human_confirmation';
    target: ProjectManagementActionTarget;
  }>;
  summary: {
    enabledRules: number;
    matchedPackets: number;
    requiresApproval: number;
  };
}

export const buildProjectManagementAutomationPreview = ({
  actionPackets,
  rules,
}: {
  actionPackets: ProjectManagementActionPacket[];
  rules: ProjectManagementAutomationRule[];
}): ProjectManagementAutomationPreview => {
  const enabledRules = rules.filter((rule) => rule.enabled);
  const rows = enabledRules.flatMap((rule) =>
    actionPackets
      .filter((packet) => packet.kind === rule.triggerKind && packet.target === rule.actionTarget)
      .map((packet) => ({
        packetId: packet.id,
        projectTitle: packet.projectTitle,
        ruleId: rule.id,
        ruleName: rule.name,
        status: packet.requiresApproval ? 'requires_human_confirmation' : 'ready',
        target: packet.target,
      })),
  );

  return {
    rows,
    summary: {
      enabledRules: enabledRules.length,
      matchedPackets: rows.length,
      requiresApproval: rows.filter((row) => row.status === 'requires_human_confirmation').length,
    },
  };
};
```

- [x] **Step 3: Implement automation center component**

Create `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProjectManagementAutomationPreview, ProjectManagementAutomationRule } from '../../domain/projectManagementAutomation';
import { ProjectAutomationCenter } from './ProjectAutomationCenter';

const rules: ProjectManagementAutomationRule[] = [
  {
    actionTarget: 'project_management_committee',
    enabled: true,
    id: 'rule-high-risk-review',
    name: '高风险进入委员会协调',
    triggerKind: 'risk_coordination',
  },
];

const preview: ProjectManagementAutomationPreview = {
  rows: [
    {
      packetId: 'project-action-project-owned-cars-risk_coordination',
      projectTitle: '自营收车',
      ruleId: 'rule-high-risk-review',
      ruleName: '高风险进入委员会协调',
      status: 'requires_human_confirmation',
      target: 'project_management_committee',
    },
  ],
  summary: {
    enabledRules: 1,
    matchedPackets: 1,
    requiresApproval: 1,
  },
};

describe('ProjectAutomationCenter', () => {
  it('shows enabled rules and dry-run action packets without executing approval-required writes', () => {
    render(<ProjectAutomationCenter preview={preview} rules={rules} />);

    const center = screen.getByRole('region', { name: '项目自动化中心' });
    expect(within(center).getByRole('heading', { name: '项目自动化' })).toBeTruthy();
    expect(within(center).getByRole('region', { name: '自动化规则' })).toBeTruthy();
    expect(within(center).getByRole('region', { name: '自动化试运行' })).toBeTruthy();
    expect(within(center).getByText('高风险进入委员会协调')).toBeTruthy();
    expect(within(center).getByText('等待人工确认')).toBeTruthy();
    expect(within(center).queryByRole('button', { name: '直接执行：自营收车' })).toBeNull();
  });
});
```

Create `apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.tsx`:

```tsx
import type {
  ProjectManagementAutomationPreview,
  ProjectManagementAutomationRule,
} from '../../domain/projectManagementAutomation';

const targetLabelByTarget: Record<ProjectManagementAutomationRule['actionTarget'], string> = {
  external_delivery_system: '外部执行系统',
  ontocore_learning: 'OntoCore 知识回流',
  project_channel: '项目频道',
  project_management_committee: '项目管理委员会',
};

export function ProjectAutomationCenter({
  preview,
  rules,
}: {
  preview: ProjectManagementAutomationPreview;
  rules: ProjectManagementAutomationRule[];
}) {
  return (
    <section aria-label="项目自动化中心" className="project-automation-center">
      <div className="project-execution-heading">
        <div>
          <h3>项目自动化</h3>
          <p>把项目生命周期事件和受控动作包转成可试运行、可审批、可审计的自动化规则。</p>
        </div>
        <strong>{preview.summary.requiresApproval} 个需确认</strong>
      </div>
      <section aria-label="自动化规则" className="project-automation-rules">
        {rules.map((rule) => (
          <article key={rule.id}>
            <span>{rule.enabled ? '已启用' : '已停用'}</span>
            <strong>{rule.name}</strong>
            <small>{rule.triggerKind} -> {targetLabelByTarget[rule.actionTarget]}</small>
          </article>
        ))}
      </section>
      <section aria-label="自动化试运行" className="project-automation-preview">
        {preview.rows.map((row) => (
          <article key={`${row.ruleId}:${row.packetId}`}>
            <div>
              <strong>{row.projectTitle}</strong>
              <span>{row.ruleName}</span>
            </div>
            <small>{targetLabelByTarget[row.target]}</small>
            <em>{row.status === 'requires_human_confirmation' ? '等待人工确认' : '可执行'}</em>
            {row.status === 'ready' ? (
              <button aria-label={`直接执行：${row.projectTitle}`} className="secondary-action compact" type="button">
                执行
              </button>
            ) : null}
          </article>
        ))}
      </section>
    </section>
  );
}
```

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectManagementAutomation.test.ts src/components/project-management/ProjectAutomationCenter.test.tsx --no-file-parallelism
```

Expected:

```text
Test Files  2 passed
```

- [x] **Step 4: Wire into overview or management scenario and commit**

Render the automation center below the P2 handoff section in project overview, collapsed to a compact dry-run summary by default. Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectManagementAutomation.test.ts src/components/project-management/ProjectAutomationCenter.test.tsx src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
git add apps/cognitive-os/src/domain/projectManagementAutomation.ts apps/cognitive-os/src/domain/projectManagementAutomation.test.ts apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.tsx apps/cognitive-os/src/components/project-management/ProjectAutomationCenter.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project automation center"
```

## Task 6: Feishu/Jira Execution-System Mapping

**Files:**

- Create: `apps/cognitive-os/src/domain/projectManagementExternalMapping.ts`
- Create: `apps/cognitive-os/src/domain/projectManagementExternalMapping.test.ts`
- Create: `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.tsx`
- Create: `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.test.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`

- [x] **Step 1: Write external mapping test**

Create `apps/cognitive-os/src/domain/projectManagementExternalMapping.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { validateProjectManagementExternalMapping } from './projectManagementExternalMapping';

describe('projectManagementExternalMapping', () => {
  it('validates Feishu mapping and gives repair guidance for missing required fields', () => {
    const result = validateProjectManagementExternalMapping({
      mapping: {
        dateField: 'due_date',
        documentField: 'wiki_url',
        ownerField: '',
        statusField: 'status',
        titleField: 'name',
      },
      targetSystem: 'feishu',
    });

    expect(result.status).toBe('blocked');
    expect(result.missingFields).toEqual(['ownerField']);
    expect(result.repairGuidance).toEqual(['为飞书项目或多维表格映射负责人字段，建议使用 owner 或 assignee。']);
  });

  it('accepts Jira mapping with project key and issue type fields', () => {
    const result = validateProjectManagementExternalMapping({
      mapping: {
        issueTypeField: 'issuetype',
        ownerField: 'assignee',
        projectKeyField: 'project',
        statusField: 'status',
        titleField: 'summary',
      },
      targetSystem: 'jira',
    });

    expect(result.status).toBe('ready');
    expect(result.missingFields).toEqual([]);
  });
});
```

- [x] **Step 2: Implement external mapping validator**

Create `apps/cognitive-os/src/domain/projectManagementExternalMapping.ts`:

```ts
import type { ProjectManagementTargetSystem } from './types';

export interface ProjectManagementExternalMappingInput {
  mapping: Record<string, string | undefined>;
  targetSystem: ProjectManagementTargetSystem;
}

export interface ProjectManagementExternalMappingValidation {
  missingFields: string[];
  repairGuidance: string[];
  status: 'blocked' | 'ready';
}

const requiredFieldsByTarget: Record<ProjectManagementTargetSystem, string[]> = {
  feishu: ['titleField', 'ownerField', 'statusField'],
  generic: ['titleField', 'statusField'],
  jira: ['projectKeyField', 'issueTypeField', 'titleField', 'ownerField', 'statusField'],
  linear: ['teamField', 'titleField', 'ownerField', 'statusField'],
  plane: ['projectField', 'titleField', 'ownerField', 'statusField'],
};

const repairGuidanceByField: Record<string, string> = {
  issueTypeField: '为 Jira 映射 Issue Type 字段，建议使用 issuetype。',
  ownerField: '为飞书项目或多维表格映射负责人字段，建议使用 owner 或 assignee。',
  projectKeyField: '为 Jira 映射项目 Key 字段，建议使用 project。',
  statusField: '映射状态字段，确保外部状态可回流到 SignalHub 生命周期。',
  titleField: '映射标题字段，确保项目和需求可被人识别。',
};

export const validateProjectManagementExternalMapping = ({
  mapping,
  targetSystem,
}: ProjectManagementExternalMappingInput): ProjectManagementExternalMappingValidation => {
  const missingFields = requiredFieldsByTarget[targetSystem].filter((field) => !mapping[field]?.trim());

  return {
    missingFields,
    repairGuidance: missingFields.map((field) => repairGuidanceByField[field] ?? `补齐字段 ${field}。`),
    status: missingFields.length > 0 ? 'blocked' : 'ready',
  };
};
```

- [x] **Step 3: Implement mapping panel component**

Create `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProjectManagementExternalMappingValidation } from '../../domain/projectManagementExternalMapping';
import { ProjectExternalMappingPanel } from './ProjectExternalMappingPanel';

const blockedValidation: ProjectManagementExternalMappingValidation = {
  missingFields: ['ownerField'],
  repairGuidance: ['为飞书项目或多维表格映射负责人字段，建议使用 owner 或 assignee。'],
  status: 'blocked',
};

describe('ProjectExternalMappingPanel', () => {
  it('shows Feishu mapping health, repair guidance and a secret-free dry-run summary', () => {
    render(
      <ProjectExternalMappingPanel
        dryRunSummary={{
          documentCount: 2,
          itemCount: 6,
          projectName: '自营收车',
          sourceRefs: ['canvas:brd-owned-cars', 'channel:project-owned-cars'],
        }}
        targetSystem="feishu"
        validation={blockedValidation}
      />,
    );

    const panel = screen.getByRole('region', { name: '执行系统映射' });
    expect(within(panel).getByRole('heading', { name: '执行系统映射' })).toBeTruthy();
    expect(within(panel).getByText('feishu')).toBeTruthy();
    expect(within(panel).getByText('blocked')).toBeTruthy();
    expect(within(panel).getByText('为飞书项目或多维表格映射负责人字段，建议使用 owner 或 assignee。')).toBeTruthy();
    expect(within(panel).getByText('自营收车')).toBeTruthy();
    expect(JSON.stringify(panel.textContent)).not.toContain('secret://');
  });
});
```

Create `apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.tsx`:

```tsx
import type {
  ProjectManagementExternalMappingValidation,
} from '../../domain/projectManagementExternalMapping';
import type { ProjectManagementTargetSystem } from '../../domain/types';

export function ProjectExternalMappingPanel({
  dryRunSummary,
  targetSystem,
  validation,
}: {
  dryRunSummary: {
    documentCount: number;
    itemCount: number;
    projectName: string;
    sourceRefs: string[];
  };
  targetSystem: ProjectManagementTargetSystem;
  validation: ProjectManagementExternalMappingValidation;
}) {
  return (
    <section aria-label="执行系统映射" className="project-external-mapping-panel">
      <div className="project-execution-heading">
        <div>
          <h3>执行系统映射</h3>
          <p>把 SignalHub 的项目、需求、文档和来源引用映射到租户选择的执行系统。</p>
        </div>
        <strong>{validation.status}</strong>
      </div>
      <section aria-label="映射健康" className="project-external-mapping-health">
        <article>
          <span>目标系统</span>
          <strong>{targetSystem}</strong>
          <small>{validation.missingFields.length > 0 ? `缺失 ${validation.missingFields.join('、')}` : '字段完整'}</small>
        </article>
      </section>
      {validation.repairGuidance.length > 0 ? (
        <section aria-label="映射修复建议" className="project-external-mapping-repairs">
          {validation.repairGuidance.map((guidance) => (
            <article key={guidance}>{guidance}</article>
          ))}
        </section>
      ) : null}
      <section aria-label="映射试运行摘要" className="project-external-mapping-dry-run">
        <article>
          <span>项目</span>
          <strong>{dryRunSummary.projectName}</strong>
          <small>工作项 {dryRunSummary.itemCount} · 文档 {dryRunSummary.documentCount}</small>
        </article>
        <article>
          <span>来源引用</span>
          <strong>{dryRunSummary.sourceRefs.length}</strong>
          <small>{dryRunSummary.sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://')).slice(0, 3).join('、')}</small>
        </article>
      </section>
    </section>
  );
}
```

- [x] **Step 4: Run mapping tests and commit**

Run:

```bash
cd apps/cognitive-os
npx vitest run src/domain/projectManagementExternalMapping.test.ts src/components/project-management/ProjectExternalMappingPanel.test.tsx src/components/ProjectPriorityWorkbench.test.tsx --no-file-parallelism
git add apps/cognitive-os/src/domain/projectManagementExternalMapping.ts apps/cognitive-os/src/domain/projectManagementExternalMapping.test.ts apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.tsx apps/cognitive-os/src/components/project-management/ProjectExternalMappingPanel.test.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project execution system mapping"
```

## Task 7: Integration, Visual QA, And Final Verification

**Files:**

- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Create: `docs/superpowers/handoffs/2026-07-02-project-management-p3-handoff.md`

- [ ] **Step 1: Run all targeted P3 tests**

Run:

```bash
cd apps/cognitive-os
npx vitest run \
  src/domain/projectExecutionModel.test.ts \
  src/domain/projectResourceCapacity.test.ts \
  src/domain/projectManagementSavedViews.test.ts \
  src/domain/projectManagementAutomation.test.ts \
  src/domain/projectManagementExternalMapping.test.ts \
  src/components/project-management/ProjectExecutionWorkbench.test.tsx \
  src/components/project-management/ProjectResourcePlanner.test.tsx \
  src/components/project-management/ProjectAutomationCenter.test.tsx \
  src/components/project-management/ProjectExternalMappingPanel.test.tsx \
  src/components/ProjectPriorityWorkbench.test.tsx \
  --no-file-parallelism
```

Expected:

```text
Test Files  10 passed
```

- [ ] **Step 2: Start local service on a free port**

Run:

```bash
cd apps/cognitive-os
npm run dev -- --host 0.0.0.0 --port 5175
```

Expected:

```text
Local:   http://localhost:5175/
Network: http://<lan-ip>:5175/
```

If `5175` is occupied, use `5176`, then `5177`.

- [ ] **Step 3: Browser QA**

Use the in-app browser or Playwright to verify:

- Project management channel opens project overview by default.
- P2 handoff remains visible and compact.
- Project tracking shows execution workbench, resource planner, automation center, and external mapping without crushing the main work area.
- Selecting a work item opens a right-side detail drawer.
- Selecting a resource conflict opens a detail drawer and can be closed.
- Saved-view buttons do not shift layout.
- No new top navigation clutter appears.

- [ ] **Step 4: Full verification**

Run:

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
```

Expected:

```text
npm test exits 0
npm run build exits 0
npm run lint exits 0
```

- [ ] **Step 5: Final commit**

Create `docs/superpowers/handoffs/2026-07-02-project-management-p3-handoff.md` with this content:

```markdown
# Project Management P3 Handoff

## Completed

- Internal execution model and execution workbench.
- Resource capacity model and resource planner.
- Role-aware saved views.
- Project automation dry-run center.
- Feishu/Jira external mapping validation panel.

## Verification

- Targeted P3 tests passed.
- Full `npm test`, `npm run build`, and `npm run lint` passed.

## Follow-Up

- Persist saved views through backend APIs.
- Connect live Feishu/Jira adapter calls after tenant credentials are configured.
- Add Playwright screenshot coverage for project management pages.
```

Commit the integration handoff:

```bash
git add apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/App.css docs/superpowers/handoffs/2026-07-02-project-management-p3-handoff.md
git commit -m "feat: integrate project management p3 surfaces"
```

## Acceptance Criteria

P3 is complete when:

- Internal lightweight execution management supports list, board, timeline, selected work-item detail, dependencies, completion, and blocked states.
- Resource planning supports member/week allocation, overload detection, S-level protection, conflict details, and PMO recommended action.
- Saved views support at least PMO and Owner role lenses with stable counts and column presets.
- Project automation dry-run converts existing action packets into human-confirmed automation previews.
- Feishu/Jira mapping validation shows missing fields and repair guidance before live sync.
- Project management pages remain scenario-first, compact, and do not flatten all project data into cards.
- `npm test`, `npm run build`, and `npm run lint` pass.

## Self-Review

Spec coverage:

- P3-1 execution model and views are covered by Tasks 1 and 2.
- P3-2 resource scheduling is covered by Task 3.
- P3-3 saved views are covered by Task 4.
- P3-4 automation is covered by Task 5.
- P3-5 Feishu/Jira mapping is covered by Task 6.
- Integration and visual QA are covered by Task 7.

Placeholder scan:

- This plan contains no unfinished placeholder markers.
- Each code-bearing task includes concrete file paths, commands, and expected results.

Type consistency:

- `ProjectExecutionWorkItem`, `ProjectResourceAllocation`, `ProjectManagementAutomationRule`, and `ProjectManagementExternalMappingInput` are defined before use.
- UI component props consume the exact domain model names introduced in earlier tasks.
