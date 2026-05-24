# Research Task Execution Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the loop for Research Playbook tasks after backend worker execution by marking source actions completed, recording audit evidence, and surfacing task status in operations.

**Architecture:** Keep `ResearchPlaybookTask` execution on the existing `agent_run` outbox lane. The backend worker consumes the outbox, materializes an `AgentRuntimeRun`, updates the source `ActionItem` to `Completed`, writes a completion audit event, and persists these resources through the existing worker resource mutation batch.

**Tech Stack:** TypeScript, React, Vitest, Vite, normalized resource repository, workflow outbox worker.

---

### Task 1: Worker Completion State

**Files:**
- Modify: `apps/cognitive-os/server/backendWorker.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/server/backendWorker.test.ts`

- [x] **Step 1: Write the failing worker test**

Add expectations to the existing Research Playbook worker test:

```ts
expect(reloaded.actions.find((item) => item.id === action.id)).toMatchObject({
  status: 'Completed',
});
expect(reloaded.auditEvents[0]).toMatchObject({
  action: 'research_playbook_task.action_completed',
  actor: 'agent-runtime-worker',
  targetId: action.id,
  targetType: 'ActionItem',
});
```

- [x] **Step 2: Run the focused tests**

Run:

```bash
npm test -- server/backendWorker.test.ts
```

Expected: FAIL because the worker currently creates `AgentRuntimeRun` but does not update `ActionItem` status or completion audit.

- [x] **Step 3: Implement completion side effect**

In `applyAgentRunOutboxSideEffects`, when an `agent_run` outbox item has `sourceType=ActionItem` and `payload.researchTaskId`, update the source action to `Completed`, append a `research_playbook_task.action_completed` audit event, and keep the existing `AgentRuntimeRun` materialization.

- [x] **Step 4: Persist worker-updated actions**

In `buildWorkerResourceMutationSteps`, add `actions` upserts so resource-backed worker cycles persist the completed source action.

### Task 2: Operations Summary

**Files:**
- Modify: `apps/cognitive-os/src/domain/workerOperations.ts`
- Modify: `apps/cognitive-os/src/domain/workerOperations.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.workerOperations.test.tsx`

- [x] **Step 1: Write failing summary tests**

Add a `ResearchPlaybookTask` action set and expect:

```ts
expect(overview.researchPlaybookTaskSummary).toEqual({
  blocked: 0,
  completed: 1,
  needsHuman: 0,
  running: 0,
  suggested: 1,
  total: 2,
});
```

- [x] **Step 2: Implement summary**

Add `researchPlaybookTaskSummary` to `WorkerOperationsOverview` using the same status buckets as validation experiment actions, filtered by `action.origin?.type === 'ResearchPlaybookTask'`.

- [x] **Step 3: Surface in UI**

In the backend operations overview panel, add a compact `Playbook 调研行动` summary row next to validation experiment action summary.

### Task 3: Verification And Commit

**Files:**
- Update docs if behavior changes need operator explanation.

- [x] **Step 1: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 2: Browser smoke test**

Use Playwright to click `Idea 池 -> AI 调研 -> 加入调研队列`, then run the local backend worker control if reachable or verify persisted outbox/action behavior through tests.

- [x] **Step 3: Commit**

Commit message:

```bash
git commit -m "Close research playbook task execution loop"
```
