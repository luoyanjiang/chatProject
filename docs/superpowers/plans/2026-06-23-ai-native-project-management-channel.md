# AI-Native Project Management Channel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the current Project Management channel from a priority table into a scenario-first, AI-assisted project portfolio decision workbench.

**Architecture:** Keep the existing `ProjectPriorityWorkbench` entry point and domain module, but add focused view-model helpers in `projectPriority.ts` so the React component renders curated work scenarios instead of flat information. The UI should expose one primary management scenario at a time, use the existing table/matrix/inspector patterns, and embed AI guidance as contextual review, explanation, and handoff-readiness panels.

**Tech Stack:** Vite React, TypeScript, Vitest, Testing Library, existing SignalHub channel workspace components and CSS.

---

## File Structure

- Modify `apps/cognitive-os/src/domain/projectPriority.ts`
  - Add scenario keys, portfolio summary, AI portfolio insight derivation, intake queue, decision readiness, handoff readiness, and outcome learning view models.
  - Keep all scoring deterministic and testable.
- Modify `apps/cognitive-os/src/domain/projectPriority.test.ts`
  - Add tests for the new scenario view-model helpers before implementation.
- Modify `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
  - Add scenario navigation: `优先级评审`, `立项池`, `决策准备`, `交接回写`, `复盘学习`.
  - Render one scenario body at a time.
  - Preserve existing table, matrix, and right inspector behavior.
  - Add inspector section tabs so the right side does not become a long flat form.
- Modify `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
  - Add interaction tests for scenario navigation, AI guidance, and progressive inspector sections.
- Modify `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`
  - Assert the Project Management channel defaults into the scenario-first project priority workbench.
- Modify `apps/cognitive-os/src/App.css`
  - Add compact scenario navigation, summary strip, AI insight rail, intake/decision/handoff/learning panels, and inspector tabs.
  - Avoid nested cards and information sprawl.

## Task 1: Domain View Models For AI-Native Project Management

**Files:**
- Modify: `apps/cognitive-os/src/domain/projectPriority.ts`
- Test: `apps/cognitive-os/src/domain/projectPriority.test.ts`

- [ ] **Step 1: Write failing domain tests**

Add this test block to `projectPriority.test.ts`:

```ts
import {
  buildProjectManagementScenarioModel,
  createDemoProjectPriorityItems,
} from './projectPriority';

it('builds scenario-first project management summaries and AI recommendations', () => {
  const model = buildProjectManagementScenarioModel(createDemoProjectPriorityItems('channel-project-management'), 'rice');

  expect(model.summary.total).toBe(7);
  expect(model.summary.readyForReview).toBeGreaterThan(0);
  expect(model.summary.blockedOrNeedsRevision).toBeGreaterThan(0);
  expect(model.summary.resourcePressureLabel).toMatch(/投入|资源/);
  expect(model.aiInsights.map((insight) => insight.stage)).toEqual(
    expect.arrayContaining(['portfolio', 'intake', 'handoff', 'learning']),
  );
  expect(model.intakeQueue[0]).toEqual(
    expect.objectContaining({
      recommendedAction: expect.any(String),
    }),
  );
  expect(model.decisionQueue[0]).toEqual(
    expect.objectContaining({
      decisionBrief: expect.any(String),
      reviewerQuestion: expect.any(String),
    }),
  );
  expect(model.handoffReadiness[0]).toEqual(
    expect.objectContaining({
      packageStatus: expect.any(String),
      blockers: expect.any(Array),
    }),
  );
  expect(model.outcomeLearning[0]).toEqual(
    expect.objectContaining({
      expectedMetric: expect.any(String),
      aiRetrospectiveDraft: expect.any(String),
    }),
  );
});
```

- [ ] **Step 2: Run test and verify it fails**

Run:

```bash
npm test -- projectPriority.test.ts
```

Expected: FAIL because `buildProjectManagementScenarioModel` is not exported.

- [ ] **Step 3: Implement deterministic helpers**

Add these exports to `projectPriority.ts` after `ProjectPriorityMatrixPoint`:

```ts
export type ProjectManagementScenarioKey = 'priority' | 'intake' | 'decision' | 'handoff' | 'learning';

export interface ProjectManagementSummary {
  total: number;
  readyForReview: number;
  blockedOrNeedsRevision: number;
  approved: number;
  resourcePressureLabel: string;
}

export interface ProjectManagementAiInsight {
  id: string;
  stage: 'portfolio' | 'intake' | 'scoring' | 'decision' | 'handoff' | 'learning';
  tone: 'info' | 'warning' | 'success';
  title: string;
  detail: string;
  evidenceRefs: string[];
}

export interface ProjectManagementIntakeQueueItem {
  id: string;
  title: string;
  owner: string;
  reviewStatus: ProjectPriorityReviewStatus;
  recommendedAction: string;
  missingFields: string[];
}

export interface ProjectManagementDecisionQueueItem {
  id: string;
  title: string;
  rank: number;
  score: number;
  decisionBrief: string;
  reviewerQuestion: string;
}

export interface ProjectManagementHandoffReadinessItem {
  id: string;
  title: string;
  packageStatus: 'ready_to_prepare' | 'needs_revision' | 'approved_draft';
  blockers: string[];
  nextAction: string;
}

export interface ProjectManagementOutcomeLearningItem {
  id: string;
  title: string;
  expectedMetric: string;
  currentProjection: string;
  aiRetrospectiveDraft: string;
}

export interface ProjectManagementScenarioModel {
  summary: ProjectManagementSummary;
  aiInsights: ProjectManagementAiInsight[];
  intakeQueue: ProjectManagementIntakeQueueItem[];
  decisionQueue: ProjectManagementDecisionQueueItem[];
  handoffReadiness: ProjectManagementHandoffReadinessItem[];
  outcomeLearning: ProjectManagementOutcomeLearningItem[];
}
```

Then add `buildProjectManagementScenarioModel(items, modelId)` near the other pure helpers. It should:

- Rank items with `rankProjectPriorityItems(items, modelId)`.
- Count total, ready, blocked/needs review, and approved.
- Use average effort axis to label resource pressure as `资源压力高`, `资源压力中`, or `投入可控`.
- Create AI insights for portfolio, intake, handoff, and learning.
- Build intake queue from draft or non-ready items.
- Build decision queue from top ready/submitted items.
- Build handoff readiness from approved or top ranked items.
- Build outcome learning from approved or top two ranked items.

- [ ] **Step 4: Run domain tests**

Run:

```bash
npm test -- projectPriority.test.ts
```

Expected: PASS.

## Task 2: Scenario-First Workbench Navigation

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Test: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Style: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write failing UI test for scenario navigation**

Add this test to `ProjectPriorityWorkbench.test.tsx`:

```ts
it('keeps project management scenario-first instead of flattening every surface', async () => {
  const user = userEvent.setup();

  render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

  const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
  expect(within(workbench).getByRole('tablist', { name: '项目管理场景' })).toBeTruthy();
  expect(within(workbench).getByRole('tab', { name: '优先级评审' }).getAttribute('aria-selected')).toBe('true');
  expect(within(workbench).getByRole('region', { name: 'AI 项目组合洞察' })).toBeTruthy();
  expect(within(workbench).getByRole('table', { name: '项目优先级表' })).toBeTruthy();

  await user.click(within(workbench).getByRole('tab', { name: '立项池' }));

  expect(within(workbench).getByRole('heading', { name: '立项池', level: 3 })).toBeTruthy();
  expect(within(workbench).queryByRole('table', { name: '项目优先级表' })).toBeNull();
  expect(within(workbench).getByRole('region', { name: 'AI 立项建议' })).toBeTruthy();

  await user.click(within(workbench).getByRole('tab', { name: '交接回写' }));

  expect(within(workbench).getByRole('heading', { name: '交接回写', level: 3 })).toBeTruthy();
  expect(within(workbench).getByText(/ProjectInitiationPackage/)).toBeTruthy();
});
```

- [ ] **Step 2: Run test and verify it fails**

Run:

```bash
npm test -- ProjectPriorityWorkbench.test.tsx
```

Expected: FAIL because there is no scenario tablist.

- [ ] **Step 3: Implement scenario navigation**

In `ProjectPriorityWorkbench.tsx`:

- Import `buildProjectManagementScenarioModel` and `type ProjectManagementScenarioKey`.
- Add `const [activeScenario, setActiveScenario] = useState<ProjectManagementScenarioKey>('priority');`.
- Build `const scenarioModel = useMemo(() => buildProjectManagementScenarioModel(items, selectedModelId), [items, selectedModelId]);`.
- Add a scenario tablist above the existing layout.
- Render the existing table and matrix only when `activeScenario === 'priority'`.
- Render focused panels for `intake`, `decision`, `handoff`, and `learning`.

Use these labels:

```ts
const projectManagementScenarios: Array<{ key: ProjectManagementScenarioKey; label: string; description: string }> = [
  { key: 'priority', label: '优先级评审', description: '排序、矩阵和组合判断' },
  { key: 'intake', label: '立项池', description: '补齐材料并去重' },
  { key: 'decision', label: '决策准备', description: '生成评审摘要' },
  { key: 'handoff', label: '交接回写', description: '准备交接包和回执' },
  { key: 'learning', label: '复盘学习', description: '沉淀结果和假设' },
];
```

- [ ] **Step 4: Add scenario CSS**

In `App.css`, add compact styles for:

- `.project-management-scenario-shell`
- `.project-management-scenario-tabs`
- `.project-management-summary-strip`
- `.project-management-ai-insights`
- `.project-management-scenario-panel`

Keep surfaces un-nested and compact. Use rows, strips, and inspectors rather than decorative cards.

- [ ] **Step 5: Run UI tests**

Run:

```bash
npm test -- ProjectPriorityWorkbench.test.tsx
```

Expected: PASS.

## Task 3: Progressive Inspector Sections

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Test: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Style: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write failing inspector test**

Add this test:

```ts
it('uses inspector sections for progressive disclosure', async () => {
  const user = userEvent.setup();

  render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

  const inspector = screen.getByRole('complementary', { name: '项目优先级详情' });
  expect(within(inspector).getByRole('tablist', { name: '项目详情分区' })).toBeTruthy();
  expect(within(inspector).getByRole('tab', { name: '概览' }).getAttribute('aria-selected')).toBe('true');
  expect(within(inspector).queryByRole('heading', { name: '立项书模板' })).toBeNull();

  await user.click(within(inspector).getByRole('tab', { name: '立项书' }));

  expect(within(inspector).getByRole('heading', { name: '立项书模板' })).toBeTruthy();
  expect(within(inspector).getByLabelText('问题定义')).toBeTruthy();

  await user.click(within(inspector).getByRole('tab', { name: 'AI评审' }));

  expect(within(inspector).getByRole('heading', { name: '本地 AI 评审' })).toBeTruthy();
});
```

- [ ] **Step 2: Run test and verify it fails**

Run:

```bash
npm test -- ProjectPriorityWorkbench.test.tsx
```

Expected: FAIL because the inspector currently displays all sections.

- [ ] **Step 3: Implement inspector tabs**

In `ProjectPriorityWorkbench.tsx`:

- Add `type ProjectInspectorSectionKey = 'overview' | 'ai' | 'score' | 'charter' | 'decision' | 'handoff';`.
- Add state `activeInspectorSection`.
- Render the section tablist in the inspector.
- Move existing score/name fields to `overview` and `score`.
- Move local AI review to `ai`.
- Move charter fields to `charter`.
- Add compact decision and handoff sections using selected item and scenario model.

- [ ] **Step 4: Add inspector CSS**

In `App.css`, add compact styles for:

- `.project-priority-inspector-tabs`
- `.project-priority-inspector-tab`
- `.project-priority-inspector-tab[aria-selected='true']`
- `.project-priority-guided-list`

- [ ] **Step 5: Run UI tests**

Run:

```bash
npm test -- ProjectPriorityWorkbench.test.tsx
```

Expected: PASS.

## Task 4: Channel Integration Regression

**Files:**
- Modify: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`

- [ ] **Step 1: Add integration assertions**

In the existing default-page integration test, after opening the Project Management channel, assert:

```ts
expect(within(projectWorkspace).getByRole('tablist', { name: '项目管理场景' })).toBeTruthy();
expect(within(projectWorkspace).getByRole('tab', { name: '优先级评审' })).toBeTruthy();
expect(within(projectWorkspace).getByRole('region', { name: 'AI 项目组合洞察' })).toBeTruthy();
```

- [ ] **Step 2: Run the integration test**

Run:

```bash
npm test -- App.projectPriorityChannel.test.tsx
```

Expected: PASS after Tasks 1-3.

## Task 5: Full Verification

**Files:**
- No source changes unless tests expose a real issue.

- [ ] **Step 1: Run targeted tests**

Run:

```bash
npm test -- projectPriority.test.ts ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx
```

Expected: all targeted tests pass.

- [ ] **Step 2: Run full test suite**

Run:

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 3: Run build and lint**

Run:

```bash
npm run build
npm run lint
git diff --check
```

Expected: build, lint, and whitespace checks pass.

- [ ] **Step 4: Browser verification**

Open `http://127.0.0.1:5173/`, select Project Management, and verify:

- Default scenario is `优先级评审`.
- AI portfolio insights are visible.
- Switching to `立项池` hides the priority table and shows intake guidance.
- Inspector starts on `概览`; `立项书` and `AI评审` reveal deeper details only after selection.

