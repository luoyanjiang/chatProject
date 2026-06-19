# Workflow Remediation Checklist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Workflow dashboard remediation modal show a compact operator checklist instead of a single generic suggestion.

**Architecture:** Keep the change inside `SignalHubWorkflowDashboard`, where failed-run selection and remediation modal state already live. Derive checklist rows from `selectedFailedRun` only, keep the existing `打开活动日志` handoff as the execution path, and avoid adding backend contracts or duplicate retry controls.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing Workflow dashboard modal CSS.

---

## Files

- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
  - Add a local `workflowRemediationChecklist` array when `selectedFailedRun` is present.
  - Render `role="list"` with `aria-label="修复检查清单"`.
  - Render three compact checklist rows:
    - `失败原因已定位`
    - `检查外部回执与权限`
    - `从活动日志重试或继续人工处理`
  - Keep the existing footer buttons and `打开活动日志` handoff unchanged.
- Modify: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`
  - Extend the existing remediation test to assert the checklist region and row text.

## Task 1: Red Test

- [x] **Step 1: Extend the remediation test**

In `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`, extend `opens failed workflow remediation from the workflow dashboard` after the existing failed-run assertions:

```tsx
const remediationChecklist = within(remediationDialog).getByRole('list', { name: '修复检查清单' });
expect(within(remediationChecklist).getByText('失败原因已定位')).toBeTruthy();
expect(within(remediationChecklist).getByText('Webhook 返回 500，未能写入审批队列。')).toBeTruthy();
expect(within(remediationChecklist).getByText('检查外部回执与权限')).toBeTruthy();
expect(within(remediationChecklist).getByText('确认 connector 回执、目标系统权限和字段映射后再处理。')).toBeTruthy();
expect(within(remediationChecklist).getByText('从活动日志重试或继续人工处理')).toBeTruthy();
expect(within(remediationChecklist).getByText('活动日志保留 run id、步骤状态和可重试入口。')).toBeTruthy();
```

- [x] **Step 2: Confirm RED**

Run:

```bash
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "remediation"
```

Expected: FAIL because the remediation modal does not yet expose a `修复检查清单` list.

## Task 2: Implementation

- [x] **Step 1: Add checklist data**

Inside the `selectedFailedRun ? (...) : null` branch, derive:

```ts
const workflowRemediationChecklist = [
  {
    detail: selectedFailedRun.failureReason ?? '未记录失败原因',
    title: '失败原因已定位',
  },
  {
    detail: '确认 connector 回执、目标系统权限和字段映射后再处理。',
    title: '检查外部回执与权限',
  },
  {
    detail: '活动日志保留 run id、步骤状态和可重试入口。',
    title: '从活动日志重试或继续人工处理',
  },
];
```

- [x] **Step 2: Render compact list**

Replace the generic suggestion card body with:

```tsx
<section className="slack-workflow-detail-card">
  <span>修复检查清单</span>
  <div className="slack-workflow-remediation-list" role="list" aria-label="修复检查清单">
    {workflowRemediationChecklist.map((item) => (
      <div className="slack-workflow-remediation-item" key={item.title} role="listitem">
        <strong>{item.title}</strong>
        <p>{item.detail}</p>
      </div>
    ))}
  </div>
</section>
```

- [x] **Step 3: Add compact CSS**

Add CSS near `.slack-workflow-detail-card`:

```css
.slack-workflow-remediation-list {
  display: grid;
  gap: 8px;
}

.slack-workflow-remediation-item {
  display: grid;
  gap: 3px;
  padding: 8px 10px;
  border: 1px solid #d8dee4;
  border-radius: 7px;
  background: #ffffff;
}

.slack-workflow-remediation-item strong {
  color: var(--text-strong);
  font-size: 13px;
}

.slack-workflow-remediation-item p {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
}
```

## Task 3: Verify and Ship

- [x] Run focused remediation test.
- [x] Run `npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx`.
- [x] Run `git diff --check`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.
- [ ] Commit, merge to `main`, verify main, push `origin/main`.
