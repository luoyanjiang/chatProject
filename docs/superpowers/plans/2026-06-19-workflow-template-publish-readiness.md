# Workflow Template Publish Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface template-derived workflow assumptions in Workflow Builder publish readiness without blocking save, publish review, or external integration.

**Architecture:** Keep ownership inside `SlackWorkflowBuilderWorkspace` because template state, publish readiness, and publish review are already local builder concerns. Detect template-derived drafts from existing `workflow-template:*` source refs, add one conditional checklist item, and reuse the template library modal as the compact drill-down.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow Builder modal/tab CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
  - Detect selected template source refs.
  - Add a conditional publish-readiness checklist item.
  - Add a template source section in the publish review modal.
  - Let the checklist action reopen the template library on `影响`.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Add a focused UI test for template publish readiness and impact drill-down.

## Current Status

Status synchronized on current `main`: template publish readiness, impact drill-down, publish-modal template source, and focused `surfaces template assumptions` test are present and passing.

## Task 1: Test Template Publish Readiness

- [x] **Step 1: Add the failing test**

Add this test near the existing template-library test:

```tsx
it('surfaces template assumptions in publish readiness before saving', async () => {
  vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
  vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-template-readiness');
  const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-template-readiness');
  vi.stubGlobal('fetch', fetchMock);
  const { default: App } = await import('./App');

  render(<App />);

  await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
  const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '模板库' }));
  const templateDialog = await screen.findByRole('dialog', { name: '工作流模板库' });
  await userEvent.click(within(templateDialog).getByRole('button', { name: '应用模板' }));

  const readinessPanel = within(builderWorkspace).getByRole('region', { name: '工作流发布准备' });
  expect(within(readinessPanel).getByText('还需确认 1 个发布点')).toBeTruthy();
  expect(within(readinessPanel).getByText('模板发布确认')).toBeTruthy();
  expect(within(readinessPanel).getByText('每日频道摘要 · 按时间表 · 2 个步骤')).toBeTruthy();

  await userEvent.click(within(readinessPanel).getByRole('button', { name: '查看模板影响' }));
  const impactDialog = await screen.findByRole('dialog', { name: '工作流模板库' });
  expect(within(impactDialog).getByRole('tab', { name: '影响' }).getAttribute('aria-selected')).toBe('true');
  expect(within(impactDialog).getByText('不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。')).toBeTruthy();
  await userEvent.click(within(impactDialog).getByLabelText('关闭工作流模板库'));

  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
  const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
  expect(within(publishModal).getByText('模板来源')).toBeTruthy();
  expect(within(publishModal).getByText('每日频道摘要')).toBeTruthy();
  expect(within(publishModal).getByText('workflow-template:daily-channel-summary')).toBeTruthy();
  expect((within(publishModal).getByRole('button', { name: '提交发布审核' }) as HTMLButtonElement).disabled).toBe(
    false,
  );
  expect(requests.some((request) => request.method === 'POST' && request.url.endsWith('/workflow-drafts'))).toBe(
    false,
  );
}, 10000);
```

- [x] **Step 2: Run the focused test and confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "surfaces template assumptions"
```

Expected: FAIL because `模板发布确认` and the template-source publish section do not exist.

## Task 2: Implement Template Publish Readiness

- [x] **Step 1: Add template source helpers**

In `SlackWorkflowBuilderWorkspace.tsx`, derive the active template from `workflowBuilderSourceRefs`:

```ts
const workflowPublishTemplateSourceRef = workflowBuilderSourceRefs.find((sourceRef) =>
  sourceRef.startsWith('workflow-template:'),
);
const workflowPublishTemplate =
  workflowBuilderTemplatePresets.find((template) => workflowPublishTemplateSourceRef === `workflow-template:${template.id}`) ??
  undefined;
```

- [x] **Step 2: Add the checklist action**

Add:

```ts
const handleOpenWorkflowTemplateImpactReview = () => {
  if (workflowPublishTemplate) {
    setSelectedWorkflowTemplateId(workflowPublishTemplate.id);
  }
  setWorkflowTemplateTab('impact');
  setActiveWorkflowBuilderModal('template-library');
};
```

- [x] **Step 3: Add one conditional checklist item**

Add an attention checklist item when `workflowPublishTemplate` exists:

```ts
createWorkflowPublishChecklistItem({
  actionLabel: '查看模板影响',
  detail: `${workflowPublishTemplate.label} · ${workflowPublishTemplate.trigger} · ${workflowPublishTemplate.steps.length} 个步骤`,
  id: 'template-publish-assumptions',
  onAction: handleOpenWorkflowTemplateImpactReview,
  reviewer: `确认：${workflowPublishJumpRouteRiskApprovalLabel}`,
  severity: 'attention',
  status: '需要确认模板假设',
  title: '模板发布确认',
})
```

- [x] **Step 4: Add publish modal source section**

Render a compact `模板来源` card only when `workflowPublishTemplate` exists, showing label, impact, and source ref.

- [x] **Step 5: Run focused test and confirm GREEN**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "surfaces template assumptions"
```

Expected: PASS.

## Task 3: Verify and Commit

- [x] **Step 1: Run the full Workflow Builder integration test**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx
```

Expected: all tests in the file pass.

- [x] **Step 2: Run repo verification**

Run:

```bash
git diff --check
npm test
npm run build
npm run lint
```

Expected: all pass.

- [x] **Step 3: Commit, merge, verify main, and push**

Use:

```bash
git add apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx docs/superpowers/plans/2026-06-19-workflow-template-publish-readiness.md
git commit -m "Add Workflow Builder template publish readiness"
git switch main
git pull --ff-only origin main
git merge --no-ff codex/workflow-template-publish-readiness -m "Merge Workflow Builder template publish readiness"
npm test
npm run build
npm run lint
git push origin main
```
