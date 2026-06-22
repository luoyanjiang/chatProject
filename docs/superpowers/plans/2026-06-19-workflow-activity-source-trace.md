# Workflow Activity Source Trace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show whether Workflow Builder activity came from a template, an AI-generated candidate, or a manually authored draft.

**Architecture:** Keep this as a read-only Activity log presentation slice inside `SlackWorkflowBuilderWorkspace`, where workflow runs, drafts, source refs, receipts, and operator detail already meet. Derive source type from existing draft `sourceRefs`; do not change backend contracts, run recording, saving, or external integrations.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow Builder Activity log components.

---

## Files

- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
  - Add a small local source-trace helper.
  - Add compact source text to each activity row governance summary.
  - Add a conditional operator-detail section for the selected run.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Add one focused UI test with template, AI, and manual draft activity records.

## Current Status

Status synchronized on current `main`: the source trace helper, row summary, operator source section, and focused `source traces` test are present and passing.

## Task 1: Test Activity Source Trace

- [x] **Step 1: Add the failing test**

Add a direct component test near existing Activity log tests:

```tsx
it('shows Workflow Builder activity source traces for template AI and manual drafts', async () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-06-19T09:00:00.000Z');
  const { SlackWorkflowBuilderWorkspace } = await import('./components/SlackWorkflowBuilderWorkspace');
  const templateDraft = {
    actorId: 'member-sales-owner',
    channelId: 'channel-sales',
    createdAt: '2026-06-19T08:00:00.000Z',
    id: 'workflow-draft-template-source',
    sourceRefs: ['channel:channel-sales', 'workflow-template:daily-channel-summary'],
    status: 'published',
    steps: ['筛选频道消息', '向频道发送消息'],
    title: '每日频道摘要',
    trigger: '按时间表',
    updatedAt: '2026-06-19T08:10:00.000Z',
  };
  const aiDraft = {
    ...templateDraft,
    id: 'workflow-draft-ai-source',
    sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-activity-001'],
    title: 'AI 销售风险摘要',
  };
  const manualDraft = {
    ...templateDraft,
    id: 'workflow-draft-manual-source',
    sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
    title: '手工线索提醒',
    trigger: 'Webhook 传入',
  };
  const workflowRuns = [
    {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-19T09:01:00.000Z',
      draftId: templateDraft.id,
      id: 'workflow-run-template-source',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${templateDraft.id}`],
      startedAt: '2026-06-19T09:00:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-19T09:01:00.000Z', status: 'complete', step: '向频道发送消息' }],
      title: templateDraft.title,
      trigger: templateDraft.trigger,
    },
    {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-19T09:03:00.000Z',
      draftId: aiDraft.id,
      id: 'workflow-run-ai-source',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${aiDraft.id}`],
      startedAt: '2026-06-19T09:02:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-19T09:03:00.000Z', status: 'complete', step: '向频道发送消息' }],
      title: aiDraft.title,
      trigger: aiDraft.trigger,
    },
    {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-19T09:05:00.000Z',
      draftId: manualDraft.id,
      id: 'workflow-run-manual-source',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${manualDraft.id}`],
      startedAt: '2026-06-19T09:04:00.000Z',
      status: 'complete',
      stepResults: [{ completedAt: '2026-06-19T09:05:00.000Z', status: 'complete', step: '写入审批队列' }],
      title: manualDraft.title,
      trigger: manualDraft.trigger,
    },
  ];

  render(
    <SlackWorkflowBuilderWorkspace
      activeCanvasCount={1}
      activeListCount={1}
      channelId="channel-sales"
      channelMembers={snapshot.channelMembers}
      channelName="B2C"
      currentActorId="member-sales-owner"
      workflowDrafts={[templateDraft, aiDraft, manualDraft]}
      workflowRuns={workflowRuns}
    />,
  );

  const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
  const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

  expect(within(activityLog).getByText('来源：模板 · 每日频道摘要')).toBeTruthy();
  expect(within(activityLog).getByText('来源：AI 候选 · model-run-activity-001')).toBeTruthy();
  expect(within(activityLog).getByText('来源：手工草稿 · channel-member:member-sales-owner')).toBeTruthy();

  const operatorPanel = within(builderWorkspace).getByRole('complementary', { name: '运行详情' });
  expect(within(operatorPanel).getByRole('region', { name: '每日频道摘要 草稿来源' })).toBeTruthy();
  expect(within(operatorPanel).getByText('workflow-template:daily-channel-summary')).toBeTruthy();
}, 10000);
```

- [x] **Step 2: Confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "source traces"
```

Expected: FAIL because source trace copy and operator source region do not exist.

## Task 2: Implement Source Trace UI

- [x] **Step 1: Add a local helper**

In `SlackWorkflowBuilderWorkspace.tsx`, add a helper that accepts a draft and returns source trace copy:

```ts
const getWorkflowDraftSourceTrace = (draft?: Pick<ChannelWorkflowDraft, 'sourceRefs'>) => {
  const sourceRefs = draft?.sourceRefs ?? [];
  const templateRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-template:'));
  const generationRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-generation:'));
  const manualRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('channel-member:'));

  if (templateRef) {
    const templateId = templateRef.replace('workflow-template:', '');
    const template = workflowBuilderTemplatePresets.find((preset) => preset.id === templateId);
    return {
      detail: template?.label ?? templateId,
      label: '模板',
      sourceRefs,
      sourceRef: templateRef,
    };
  }

  if (generationRef) {
    return {
      detail: generationRef.replace('workflow-generation:', ''),
      label: 'AI 候选',
      sourceRefs,
      sourceRef: generationRef,
    };
  }

  return {
    detail: manualRef ?? '本地构建器',
    label: '手工草稿',
    sourceRefs,
    sourceRef: manualRef,
  };
};
```

- [x] **Step 2: Add row summary**

In each Activity log row governance summary, render:

```tsx
<p>{draft ? `来源：${sourceTrace.label} · ${sourceTrace.detail}` : '来源：未知'}</p>
```

- [x] **Step 3: Add operator source section**

For the selected run, render a compact `草稿来源` section with label, detail, primary source ref, and remaining source refs.

- [x] **Step 4: Confirm GREEN**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "source traces"
```

Expected: PASS.

## Task 3: Verify and Ship

- [x] Run `npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx`.
- [x] Run `git diff --check`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.
- [x] Commit, merge into `main`, rerun main verification, push `origin/main`.
