# Project Channel Portfolio Governance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first P0 vertical slice where project work happens in project channels and project management governs initiation, priority, overview, resources, and execution-mode coordination.

**Architecture:** Add a focused project-channel governance domain module first, then render a project-channel BRD/submission surface and replace the project management channel default workbench with a portfolio overview plus initiation pool. Keep BRD editing and requirements in project channels; project management only consumes immutable initiation snapshots and portfolio rollups. Keep external Jira/DeliveryHub writes as configured-but-blocked in P0 unless explicitly invoked later.

**Tech Stack:** Vite React, TypeScript, Vitest, Testing Library, existing SignalHub channel shell, existing `ChannelCanvas`/`ChannelList` resource shapes.

---

## File Structure

- Create `apps/cognitive-os/src/domain/projectChannelGovernance.ts`
  - Project channel stages, fixed BRD template, deterministic BRD readiness review, initiation snapshots, requirement template helpers, completion calculation, portfolio overview rollups.
- Create `apps/cognitive-os/src/domain/projectChannelGovernance.test.ts`
  - TDD coverage for fixed blocks, readiness review, submission snapshot immutability, vote aggregation, requirements completion, execution config.
- Create `apps/cognitive-os/src/components/ProjectChannelWorkspace.tsx`
  - Project-channel stage shell, BRD Canvas P0 surface, submission action, requirements list preview, review receipt preview.
- Create `apps/cognitive-os/src/components/ProjectChannelWorkspace.test.tsx`
  - UI tests for fixed BRD blocks, no delete action, submit modal, requirements list.
- Modify `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
  - Rename the operator mental model from priority-first to project governance workbench for project management channels.
  - Add Project Overview as the first/default scenario.
  - Keep existing priority table/matrix as the Priority Review scenario.
  - Remove BRD editing launch/window from project management surfaces.
- Modify `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
  - Update tests to expect Project Overview default, Initiation Pool consumption, no project BRD editing in project management.
- Modify `apps/cognitive-os/src/components/ChannelsView.tsx`
  - Route project channels to `ProjectChannelWorkspace` for project-specific BRD/requirements tabs.
  - Continue using `ProjectPriorityWorkbench` only for the top-level project management channel.
- Modify `apps/cognitive-os/src/domain/workspaceNavigation.ts`
  - Add `overview`, `brd`, `requirements`, `stories`, `receipts`, or map existing tabs to project-specific labels where possible without broad route churn.
  - Resolve project management channel default to `priority` only as the route key, but render Project Overview as the first governance scenario.
- Modify `apps/cognitive-os/src/domain/sampleData.ts`
  - Seed example project channels: 自营收车、品类动效、DCN.
  - Mark project management as the governance channel, not a normal project work channel.
- Modify `apps/cognitive-os/src/App.css`
  - Add restrained enterprise styles for project stage pills, BRD fixed-block list, readiness panel, project overview, initiation pool, and requirements list preview.

## Task 1: Project Channel Governance Domain

**Files:**
- Create: `apps/cognitive-os/src/domain/projectChannelGovernance.ts`
- Create: `apps/cognitive-os/src/domain/projectChannelGovernance.test.ts`

- [ ] **Step 1: Write failing domain tests**

Add `apps/cognitive-os/src/domain/projectChannelGovernance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  buildDefaultProjectBrdDocument,
  buildProjectOverview,
  calculateRequirementCompletion,
  createProjectInitiationSnapshot,
  defaultProjectRequirementFields,
  fixedProjectBrdSections,
  reviewProjectBrdReadiness,
  resolveTenantExecutionModeLabel,
} from './projectChannelGovernance';

describe('projectChannelGovernance', () => {
  it('creates a fixed BRD document whose required sections cannot be deleted', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });

    expect(fixedProjectBrdSections.map((section) => section.key)).toEqual([
      'marketOpportunity',
      'userProblem',
      'strategicSupport',
      'assumptionEvidence',
      'businessGoals',
      'processGoals',
      'scope',
      'solutionStrategy',
      'requirementOutline',
      'milestonePlan',
      'risksDependencies',
      'completionCriteria',
      'resourceCost',
    ]);
    expect(brd.sections).toHaveLength(fixedProjectBrdSections.length);
    expect(brd.sections.every((section) => section.required && !section.deletable)).toBe(true);
  });

  it('reviews BRD readiness and flags missing evidence, milestones, resource estimate, and measurable completion criteria', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-dcn',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: 'DCN',
    });

    const review = reviewProjectBrdReadiness(brd);

    expect(review.status).toBe('blocked');
    expect(review.findings.map((finding) => finding.sectionKey)).toEqual(
      expect.arrayContaining(['assumptionEvidence', 'milestonePlan', 'resourceCost', 'completionCriteria']),
    );
    expect(review.readyToSubmit).toBe(false);
  });

  it('creates an immutable initiation snapshot from a BRD version and keeps source refs', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审', 'M2 灰度上线'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    expect(snapshot.projectChannelId).toBe('channel-project-owned-cars');
    expect(snapshot.brdVersion).toBe(brd.version);
    expect(snapshot.status).toBe('submitted');
    expect(snapshot.evidenceRefs).toContain('canvas:project-brd-channel-project-owned-cars');
    expect(snapshot.auditId).toBe('audit-initiation-channel-project-owned-cars-2026-06-24T09-00-00-000Z');
  });

  it('calculates requirement completion from completed requirements over total requirements', () => {
    expect(
      calculateRequirementCompletion([
        { key: 'OWN-REQ-001', status: 'done' },
        { key: 'OWN-REQ-002', status: 'in_progress' },
        { key: 'OWN-REQ-003', status: 'done' },
      ]),
    ).toEqual({ completed: 2, percent: 67, total: 3 });
  });

  it('builds a project overview with S-level progress, risks, resource pressure, and execution mode labels', () => {
    const overview = buildProjectOverview([
      {
        executionMode: 'signalhub_basic',
        grade: 'S',
        progressPercent: 66,
        projectChannelId: 'channel-project-owned-cars',
        resourcePressure: 'high',
        riskLevel: 'warning',
        stage: 'executing',
        title: '自营收车',
      },
      {
        executionMode: 'external_managed',
        grade: 'A',
        progressPercent: 20,
        projectChannelId: 'channel-project-dcn',
        resourcePressure: 'medium',
        riskLevel: 'normal',
        stage: 'priority_review',
        title: 'DCN',
      },
    ]);

    expect(overview.statusDistribution.executing).toBe(1);
    expect(overview.sLevelProjects[0].title).toBe('自营收车');
    expect(overview.resourcePressure.high).toBe(1);
    expect(overview.riskCount).toBe(1);
    expect(resolveTenantExecutionModeLabel('external_managed')).toBe('外部项目系统');
  });

  it('defines tenant-level requirement fields for SignalHub Basic PM', () => {
    expect(defaultProjectRequirementFields.map((field) => field.id)).toEqual([
      'key',
      'title',
      'description',
      'brdLink',
      'productManager',
      'developmentLead',
      'testLead',
      'startDate',
      'completionDate',
      'status',
      'priority',
      'tags',
    ]);
  });
});
```

- [ ] **Step 2: Run the failing tests**

Run:

```bash
cd apps/cognitive-os
npm test -- projectChannelGovernance.test.ts
```

Expected: FAIL because `./projectChannelGovernance` does not exist.

- [ ] **Step 3: Implement the domain module**

Create `apps/cognitive-os/src/domain/projectChannelGovernance.ts` with:

```ts
export type ProjectChannelStage =
  | 'discussion'
  | 'brd_drafting'
  | 'submitted_for_initiation'
  | 'under_committee_review'
  | 'revision_requested'
  | 'initiation_approved'
  | 'priority_review'
  | 'prioritized'
  | 'executing'
  | 'paused'
  | 'closed'
  | 'retrospective';

export type ProjectType =
  | 'scale_growth'
  | 'user_experience'
  | 'compliance'
  | 'infrastructure'
  | 'ai_automation'
  | 'operations'
  | 'data'
  | 'partner_customer';

export type TenantProjectExecutionMode = 'signalhub_basic' | 'external_managed' | 'hybrid';
export type ProjectPriorityGrade = 'S' | 'A' | 'B' | 'C';
export type ProjectRiskLevel = 'normal' | 'warning' | 'critical';
export type ProjectResourcePressure = 'low' | 'medium' | 'high';
export type ProjectRequirementStatus = 'open' | 'in_progress' | 'done' | 'archived';

export interface ProjectBrdSectionDefinition {
  key: ProjectBrdSectionKey;
  title: string;
  prompt: string;
}

export type ProjectBrdSectionKey =
  | 'marketOpportunity'
  | 'userProblem'
  | 'strategicSupport'
  | 'assumptionEvidence'
  | 'businessGoals'
  | 'processGoals'
  | 'scope'
  | 'solutionStrategy'
  | 'requirementOutline'
  | 'milestonePlan'
  | 'risksDependencies'
  | 'completionCriteria'
  | 'resourceCost';

export interface ProjectBrdSectionState extends ProjectBrdSectionDefinition {
  content: string;
  deletable: boolean;
  evidenceRefs: string[];
  quality: 'missing' | 'needs_evidence' | 'ambiguous' | 'risky' | 'strong';
  required: boolean;
}

export interface ProjectBusinessRequirementDocument {
  id: string;
  canvasId: string;
  projectChannelId: string;
  projectTitle: string;
  sections: ProjectBrdSectionState[];
  sourceRefs: string[];
  status: 'draft' | 'submitted' | 'revision_requested' | 'approved';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectBrdReadinessFinding {
  sectionKey: ProjectBrdSectionKey;
  severity: 'warning' | 'error';
  title: string;
  guidance: string;
}

export interface ProjectBrdReadinessReview {
  readyToSubmit: boolean;
  score: number;
  status: 'ready' | 'needs_revision' | 'blocked';
  findings: ProjectBrdReadinessFinding[];
}

export interface ProjectInitiationSnapshot {
  id: string;
  auditId: string;
  brdDocumentId: string;
  brdVersion: number;
  committeeReviewerIds: string[];
  evidenceRefs: string[];
  involvedDomainIds: string[];
  milestones: string[];
  ownerId: string;
  partnerIds: string[];
  projectChannelId: string;
  projectTitle: string;
  projectType: ProjectType;
  resourceEstimate: string;
  status: 'submitted' | 'approved_for_priority' | 'revision_requested' | 'rejected';
  submittedAt: string;
  submittedBy: string;
}

export interface ProjectRequirementLike {
  key: string;
  status: ProjectRequirementStatus;
}

export interface ProjectCompletionSummary {
  completed: number;
  percent: number;
  total: number;
}

export interface ProjectOverviewInput {
  executionMode: TenantProjectExecutionMode;
  grade: ProjectPriorityGrade;
  progressPercent: number;
  projectChannelId: string;
  resourcePressure: ProjectResourcePressure;
  riskLevel: ProjectRiskLevel;
  stage: ProjectChannelStage;
  title: string;
}
```

Also include the constants and functions used by the tests. Keep all logic deterministic and dependency-free.

- [ ] **Step 4: Run the tests again**

Run:

```bash
cd apps/cognitive-os
npm test -- projectChannelGovernance.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 1**

```bash
git add apps/cognitive-os/src/domain/projectChannelGovernance.ts apps/cognitive-os/src/domain/projectChannelGovernance.test.ts
git commit -m "feat: add project channel governance domain"
```

## Task 2: Project Channel Navigation And Seed Data

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/sampleData.ts`
- Modify: `apps/cognitive-os/src/domain/channelCreation.ts`
- Modify: `apps/cognitive-os/src/domain/channelCreation.test.ts`
- Test: `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests that assert:

```ts
expect(resolveChannelDefaultWorkspaceTab({ id: 'channel-project-management', type: '项目型' })).toBe('priority');
expect(resolveChannelDefaultWorkspaceTab({ id: 'channel-project-owned-cars', type: '项目型' })).toBe('discussion');
```

Add channel creation tests that call a new `createProjectChannelFromDomain()` helper and assert:

```ts
expect(result.channel.type).toBe('项目型');
expect(result.channel.defaultWorkspaceTab).toBe('discussion');
expect(result.channel.summary).toContain('项目频道');
expect(result.message.content).toContain('创建了项目频道');
```

- [ ] **Step 2: Run failing tests**

```bash
cd apps/cognitive-os
npm test -- workspaceNavigation.test.ts channelCreation.test.ts
```

Expected: FAIL because `createProjectChannelFromDomain()` does not exist and project channel metadata is not seeded.

- [ ] **Step 3: Implement navigation and seed data**

Add project channel creation helper in `channelCreation.ts` that mirrors `createChannelFromManagement()` but returns `type: '项目型'`, `templateKind: 'project_handoff'`, `defaultWorkspaceTab: 'discussion'`, and a project-channel creation message.

Seed `sampleData.ts` with project channels for:

- `channel-project-owned-cars` / `自营收车`
- `channel-project-category-motion` / `品类动效`
- `channel-project-dcn` / `DCN`

Keep `channel-project-management` as the governance channel.

- [ ] **Step 4: Run tests**

```bash
cd apps/cognitive-os
npm test -- workspaceNavigation.test.ts channelCreation.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

```bash
git add apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/domain/sampleData.ts apps/cognitive-os/src/domain/channelCreation.ts apps/cognitive-os/src/domain/channelCreation.test.ts apps/cognitive-os/src/domain/workspaceNavigation.test.ts
git commit -m "feat: model project channels separately from project governance"
```

## Task 3: Project Channel BRD And Submission Surface

**Files:**
- Create: `apps/cognitive-os/src/components/ProjectChannelWorkspace.tsx`
- Create: `apps/cognitive-os/src/components/ProjectChannelWorkspace.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write failing UI tests**

Tests should render `ProjectChannelWorkspace` with `channelName="自营收车"` and assert:

```ts
expect(screen.getByRole('region', { name: '自营收车 项目频道' })).toBeTruthy();
expect(screen.getByText('BRD 编写')).toBeTruthy();
expect(screen.getByRole('region', { name: '业务需求文档 Canvas' })).toBeTruthy();
expect(screen.getByRole('button', { name: '申请立项' })).toBeTruthy();
expect(screen.getByRole('button', { name: '市场机会' })).toBeTruthy();
expect(screen.queryByRole('button', { name: '删除市场机会' })).toBeNull();
```

Then click `申请立项` and assert the dialog asks for Owner, partners, involved domains, milestones, and resource estimate.

- [ ] **Step 2: Run failing test**

```bash
cd apps/cognitive-os
npm test -- ProjectChannelWorkspace.test.tsx
```

Expected: FAIL because component does not exist.

- [ ] **Step 3: Implement component**

Implement a compact stage-first project channel surface:

- Header: project name, stage pill, owner, `申请立项`.
- Main left: fixed BRD section rail with active section.
- Main center: active section editor and AI quality guidance.
- Right: readiness checklist and requirement list summary.
- Bottom: requirements preview using `defaultProjectRequirementFields`.

The component owns local P0 state and calls an optional `onSubmitInitiation(snapshot)` callback.

- [ ] **Step 4: Run UI test**

```bash
cd apps/cognitive-os
npm test -- ProjectChannelWorkspace.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 3**

```bash
git add apps/cognitive-os/src/components/ProjectChannelWorkspace.tsx apps/cognitive-os/src/components/ProjectChannelWorkspace.test.tsx apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/App.css
git commit -m "feat: add project channel BRD workspace"
```

## Task 4: Project Management Overview And Initiation Pool

**Files:**
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx`
- Modify: `apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx`
- Modify: `apps/cognitive-os/src/App.projectPriorityChannel.test.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] **Step 1: Write failing tests**

Update tests so the project management channel expects:

```ts
expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');
expect(within(workbench).getByRole('region', { name: '项目组合总览' })).toBeTruthy();
expect(within(workbench).getByText('S级项目进展')).toBeTruthy();
expect(within(workbench).getByText('资源压力')).toBeTruthy();
expect(within(workbench).queryByRole('button', { name: '编辑业务方案' })).toBeNull();
```

Add Initiation Pool assertions:

```ts
await user.click(within(workbench).getByRole('tab', { name: '立项池' }));
expect(within(workbench).getByRole('region', { name: '立项审核池' })).toBeTruthy();
expect(within(workbench).getByRole('button', { name: '打开项目频道：自营收车' })).toBeTruthy();
expect(within(workbench).queryByRole('region', { name: '业务方案画布' })).toBeNull();
```

- [ ] **Step 2: Run failing tests**

```bash
cd apps/cognitive-os
npm test -- ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx
```

Expected: FAIL because current workbench still defaults to priority review and contains BRD editing paths.

- [ ] **Step 3: Implement project governance workbench behavior**

Change `ProjectManagementScenarioKey` usage so:

- First scenario is `overview` labeled `项目总览`.
- `priority` scenario is labeled `优先级排序`.
- `intake` scenario is labeled `立项审核`.
- Project management never opens BRD Canvas. It links back to project channels.
- Existing priority table and matrix remain under `priority`.

Use `buildProjectOverview()` to render summary, S-level progress, resource pressure, and risk cards.

- [ ] **Step 4: Run tests**

```bash
cd apps/cognitive-os
npm test -- ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 4**

```bash
git add apps/cognitive-os/src/components/ProjectPriorityWorkbench.tsx apps/cognitive-os/src/components/ProjectPriorityWorkbench.test.tsx apps/cognitive-os/src/App.projectPriorityChannel.test.tsx apps/cognitive-os/src/App.css
git commit -m "feat: make project management a governance overview"
```

## Task 5: Tenant Execution Mode And Requirements List P0

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelGovernancePanel.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelManagementView.tsx`
- Modify: `apps/cognitive-os/src/components/ProjectChannelWorkspace.tsx`
- Modify: `apps/cognitive-os/src/domain/projectChannelGovernance.ts`
- Modify: related tests.

- [ ] **Step 1: Write failing tests**

Add tests that assert governance shows:

```ts
expect(screen.getByRole('combobox', { name: '租户项目执行模式' })).toBeTruthy();
expect(screen.getByRole('option', { name: 'SignalHub 基础项目管理' })).toBeTruthy();
expect(screen.getByRole('option', { name: '外部项目系统' })).toBeTruthy();
expect(screen.getByRole('option', { name: '混合模式' })).toBeTruthy();
expect(screen.getByText('Jira')).toBeTruthy();
expect(screen.getByText('DeliveryHub')).toBeTruthy();
```

Add project channel requirements assertions:

```ts
expect(screen.getByRole('table', { name: '项目需求 List' })).toBeTruthy();
expect(within(table).getByText('Key')).toBeTruthy();
expect(within(table).getByText('产品经理')).toBeTruthy();
expect(screen.getByText(/完成度/)).toBeTruthy();
```

- [ ] **Step 2: Run failing tests**

```bash
cd apps/cognitive-os
npm test -- ProjectChannelWorkspace.test.tsx App.projectPriorityChannel.test.tsx
```

Expected: FAIL because execution mode controls and project requirements table are not present.

- [ ] **Step 3: Implement P0 controls**

- Add a small execution mode panel to project management governance.
- Default to `signalhub_basic`.
- Show Jira and DeliveryHub as disabled/configuration-needed external targets in P0.
- Add requirements table preview to `ProjectChannelWorkspace`.
- Calculate completion with `calculateRequirementCompletion()`.

- [ ] **Step 4: Run focused tests**

```bash
cd apps/cognitive-os
npm test -- ProjectChannelWorkspace.test.tsx App.projectPriorityChannel.test.tsx projectChannelGovernance.test.ts
```

Expected: PASS.

- [ ] **Step 5: Run final verification**

```bash
cd apps/cognitive-os
npm test -- ProjectChannelWorkspace.test.tsx ProjectPriorityWorkbench.test.tsx App.projectPriorityChannel.test.tsx projectChannelGovernance.test.ts workspaceNavigation.test.ts channelCreation.test.ts
npm run build
npm run lint
```

Expected: all commands pass. Build may keep existing Vite chunk-size warning.

- [ ] **Step 6: Browser verification**

Open the local dev server and capture screenshots for:

- Project channel BRD Canvas.
- Project management Project Overview.
- Initiation Pool.
- Priority Review.

- [ ] **Step 7: Commit Task 5**

```bash
git add apps/cognitive-os/src/components/ChannelGovernancePanel.tsx apps/cognitive-os/src/components/ChannelManagementView.tsx apps/cognitive-os/src/components/ProjectChannelWorkspace.tsx apps/cognitive-os/src/domain/projectChannelGovernance.ts apps/cognitive-os/src/App.css
git commit -m "feat: add tenant basic project management controls"
```

## Self-Review

- Spec coverage: This plan covers project-channel BRD ownership, initiation submission, project management governance overview, initiation pool, priority review preservation, requirements list, and tenant execution mode. P1 items such as live AI, external sync, resource calendars, and committee meeting mode remain out of scope.
- Marker scan: Clean. Each task has concrete files, test commands, and expected results.
- Type consistency: Project channel stages, execution modes, BRD section keys, snapshots, and requirement statuses are defined in Task 1 and reused by later tasks.
