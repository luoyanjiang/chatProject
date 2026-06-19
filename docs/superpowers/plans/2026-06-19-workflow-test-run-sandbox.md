# Workflow Test Run Sandbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact Workflow Builder test-run sandbox that lets users simulate trigger payloads and record a local workflow run without requiring AgentHub, OntoCore, Slack, Jira, or DeliveryHub live integration.

**Architecture:** SignalHub keeps test runs inside the existing `ChannelWorkflowRun` command boundary. The UI opens a modal only from the Activity context, gathers scenario-specific trigger variables, shows a compact conditional preview, and records the run through the existing `onRecordRun` callback with `inputVariables`. Test runs remain local SignalHub evidence and do not mutate external truth.

**Tech Stack:** Vite, React, TypeScript, Testing Library, Vitest, existing `SlackWorkflowBuilderWorkspace`, existing channel workflow run backend command, current compact Slack-like UI classes.

---

## Interaction Spec

### Entry And Trigger

- The primary entry is the existing Activity toolbar action `测试运行`.
- If no saved draft exists, the action keeps the current inline status: `请先保存工作流程草稿`.
- If a draft exists, the action opens a modal named `工作流测试运行` instead of immediately recording the run.
- The modal is intentionally scoped to the latest saved draft shown in the builder. It does not test unsaved edits, because unsaved state has no durable draft id.

### Modal Layout

- The modal uses the existing floating overlay pattern in `SlackWorkflowBuilderWorkspace`.
- Header: draft title, trigger label, and a concise status chip derived from `getWorkflowTestRunStatus(draft)`.
- Tabs:
  - `场景`: scenario choice and run status.
  - `变量`: trigger payload fields. This tab stays compact and can be skipped for simple link-trigger tests.
  - `影响`: collapsed preview of matching conditions, waiting external receipts, and expected Activity result.
- The modal avoids showing raw JSON. It uses short label/value inputs for common trigger variables.

### Scenario Variables

Default variables are derived from the draft trigger:

| Trigger | Default variables |
| --- | --- |
| `Webhook 传入` | `webhook.source=manual-test`, `trigger.priority=high` |
| `消息发布` | `event.message_text=测试消息`, `event.message_id=message-test-run` |
| `List 项更新` | `event.list_item_title=测试 List 项`, `event.list_item_status=updated` |
| `成员加入频道` | `event.member_name=测试成员` |
| `当有人使用表情回应` | `event.reaction_label=eyes` |
| `按时间表` | `scheduledAt=<draft schedule startAt or current ISO time>` |
| `从链接启动` | `workflow_link=test-run` |

Users can edit values in the modal before recording. Empty values are not sent.

### Result Behavior

- Confirm button label: `记录测试运行`.
- The button calls `onRecordRun(draft.id, getWorkflowTestRunStatus(draft), inputVariables)`.
- Success closes the modal and keeps a compact toast/status: `测试运行已记录`.
- Failure stays in the modal and shows `测试运行记录失败，请稍后重试`.
- Activity log remains the canonical place to inspect the resulting run, skipped branches, waiting external receipts, and generated local messages.

### Boundaries

- No live AgentHub/OntoCore/Jira/Slack call is introduced.
- External action steps keep using the existing outbox receipt behavior.
- High-risk generated workflows still depend on existing validation and human checkpoint rules.
- The test-run modal is not a scheduler, version history tool, or publish review substitute.

## File Structure

- Modify `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
  - Add `test-run` to `WorkflowBuilderModal`.
  - Add compact test-run form state and helper functions for trigger-specific variables.
  - Change the Activity toolbar action to open the modal when a saved draft exists.
  - Submit `inputVariables` through `onRecordRun`.
- Modify `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
  - Widen `handleRecordWorkflowRun` and `onRecordRun` callback usage to pass optional `inputVariables`.
- Modify `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Add a UI regression test that opens the test-run modal, edits trigger variables, records a run, and verifies the backend request includes `inputVariables`.

## Task 1: Test-Run Modal Regression

**Files:**
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`

- [x] **Step 1: Write the failing UI test**

Add a test near the other Workflow Builder dashboard/activity tests:

```tsx
it('opens a compact Workflow Builder test-run sandbox with trigger variables before recording a run', async () => {
  vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
  vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-test-run-sandbox');
  const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-test-run-sandbox');
  vi.stubGlobal('fetch', fetchMock);
  const { default: App } = await import('./App');

  render(<App />);

  await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
  const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
  await userEvent.click(within(builderWorkspace).getByRole('button', { name: '测试运行' }));

  const dialog = await screen.findByRole('dialog', { name: '工作流测试运行' });
  expect(within(dialog).getByText('每日销售摘要')).toBeTruthy();
  expect(within(dialog).getByText('触发器：按时间表')).toBeTruthy();
  expect(within(dialog).getByRole('tab', { name: '场景' })).toBeTruthy();
  expect(within(dialog).getByRole('tab', { name: '变量' })).toBeTruthy();
  expect(within(dialog).getByRole('tab', { name: '影响' })).toBeTruthy();

  await userEvent.click(within(dialog).getByRole('tab', { name: '变量' }));
  const scheduledAtInput = within(dialog).getByLabelText('scheduledAt');
  await userEvent.clear(scheduledAtInput);
  await userEvent.type(scheduledAtInput, '2026-06-19T09:00:00.000Z');

  await userEvent.click(within(dialog).getByRole('tab', { name: '影响' }));
  expect(within(dialog).getByText('将在 Activity log 中记录本地测试运行。')).toBeTruthy();
  expect(within(dialog).getByText('不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。')).toBeTruthy();

  await userEvent.click(within(dialog).getByRole('button', { name: '记录测试运行' }));

  await waitFor(() => {
    expect(
      requests.some(
        (request) =>
          request.method === 'POST' &&
          request.url.includes('/workflow-drafts/workflow-draft-channel-sales-daily-digest/runs') &&
          JSON.stringify(request.body).includes('"scheduledAt":"2026-06-19T09:00:00.000Z"'),
      ),
    ).toBe(true);
  });
  expect(within(builderWorkspace).getByText('测试运行已记录')).toBeTruthy();
});
```

- [x] **Step 2: Run the test and verify RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "test-run sandbox"
```

Expected: FAIL because the `工作流测试运行` dialog and `inputVariables` pass-through do not exist yet.

## Task 2: Implement The Compact Test-Run Modal

**Files:**
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`

- [x] **Step 1: Extend callback signature**

Change `onRecordRun` in `SlackWorkflowBuilderWorkspace.tsx` from:

```ts
onRecordRun?: (draftId: string, status?: ChannelWorkflowRunStatus) => Promise<void> | void;
```

to:

```ts
onRecordRun?: (
  draftId: string,
  status?: ChannelWorkflowRunStatus,
  inputVariables?: Record<string, string>,
) => Promise<void> | void;
```

Change `handleRecordWorkflowRun` in `AppChannelsRoute.tsx` so it accepts the same optional `inputVariables` and sends them to `commandApi.recordChannelWorkflowRun`.

- [x] **Step 2: Add modal state and trigger defaults**

Add `test-run` to `WorkflowBuilderModal`. Add local state:

```ts
type WorkflowTestRunTab = 'scenario' | 'variables' | 'impact';
const [workflowTestRunTab, setWorkflowTestRunTab] = useState<WorkflowTestRunTab>('scenario');
const [workflowTestRunVariables, setWorkflowTestRunVariables] = useState<Record<string, string>>({});
```

Add helpers:

```ts
const buildWorkflowTestRunDefaultVariables = (draft: ChannelWorkflowDraft): Record<string, string> => {
  if (draft.trigger === '按时间表') {
    return { scheduledAt: draft.schedule?.startAt ?? new Date().toISOString() };
  }
  if (draft.trigger === 'Webhook 传入') {
    return { 'webhook.source': 'manual-test', 'trigger.priority': 'high' };
  }
  if (draft.trigger === '消息发布') {
    return { 'event.message_id': 'message-test-run', 'event.message_text': '测试消息' };
  }
  if (draft.trigger === 'List 项更新') {
    return { 'event.list_item_status': 'updated', 'event.list_item_title': '测试 List 项' };
  }
  if (draft.trigger === '成员加入频道') {
    return { 'event.member_name': '测试成员' };
  }
  if (draft.trigger === '当有人使用表情回应') {
    return { 'event.reaction_label': 'eyes' };
  }

  return { workflow_link: 'test-run' };
};
```

- [x] **Step 3: Open the modal from Activity**

Replace the direct Activity toolbar action with:

```ts
const handleOpenWorkflowTestRun = () => {
  if (!latestWorkflowDraft) {
    setWorkflowActivityStatus('请先保存工作流程草稿');
    return;
  }
  setWorkflowTestRunTab('scenario');
  setWorkflowTestRunVariables(buildWorkflowTestRunDefaultVariables(latestWorkflowDraft));
  setActiveWorkflowBuilderModal('test-run');
};
```

- [x] **Step 4: Submit with compact variables**

Update `handleRecordWorkflowRun` to read non-empty variables and call:

```ts
onRecordRun?.(latestWorkflowDraft.id, getWorkflowTestRunStatus(latestWorkflowDraft), normalizedVariables)
```

On success, close the modal and set `测试运行已记录`.

- [x] **Step 5: Render the modal**

Add a `test-run` modal using existing `.slack-workflow-modal-*` patterns. Use `role="tablist"` and `role="tab"` for the three tabs. Use simple labeled inputs in the `变量` tab. Keep the `影响` tab short:

- `将在 Activity log 中记录本地测试运行。`
- `不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。`

## Task 3: Verify And Commit

**Files:**
- Modified files from Tasks 1-2
- Plan file: `docs/superpowers/plans/2026-06-19-workflow-test-run-sandbox.md`

- [x] **Step 1: Run focused test**

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "test-run sandbox"
```

Expected: PASS.

- [x] **Step 2: Run focused Workflow Builder suite around adjacent behavior**

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "workflow dashboard|test-run sandbox|activity log"
```

Expected: PASS.

- [x] **Step 3: Run build and lint**

```bash
npm run build
npm run lint
git diff --check
```

Expected: all pass.

- [x] **Step 4: Commit**

```bash
git add docs/superpowers/plans/2026-06-19-workflow-test-run-sandbox.md \
  apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx \
  apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx \
  apps/cognitive-os/src/app/AppChannelsRoute.tsx
git commit -m "Add Workflow Builder test run sandbox"
```
