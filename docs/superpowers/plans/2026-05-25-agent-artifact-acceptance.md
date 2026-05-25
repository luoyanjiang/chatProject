# Agent Artifact Acceptance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let humans accept Agent Runtime research artifacts into an Idea's structured evidence and risk model.

**Architecture:** Add a workflow command that converts one `AgentRuntimeResearchArtifact` into a deduplicated Idea evidence entry and selected risk signals, with an append-only audit event. The React Idea research surface will call that command from the `Agent 调研产物` card and update the current Idea without bypassing the command layer.

**Tech Stack:** TypeScript, React, Vitest, Vite, localStorage snapshot workflow command state.

---

### Task 1: Workflow Command

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`

- [x] **Step 1: Write the failing command test**

Add a test that calls `applyAgentResearchArtifactAcceptance` with a selected Idea and one artifact:

```ts
const result = applyAgentResearchArtifactAcceptance({
  actor: '产品负责人',
  artifact,
  idea,
  ideaRows: snapshot.ideas,
  runId: 'agent-run-research-playbook-task-market',
});

expect(result.patch.ideaRows.find((item) => item.id === idea.id)?.evidence).toEqual(
  expect.arrayContaining([
    expect.objectContaining({
      id: 'ev-agent-artifact-research-artifact-market',
      label: expect.stringContaining('市场格局研究'),
      strength: 0.82,
    }),
  ]),
);
expect(result.patch.ideaRows.find((item) => item.id === idea.id)?.risks).toEqual(
  expect.arrayContaining(['风险等级 L1']),
);
expect(result.auditEvent).toMatchObject({
  action: 'agent_research_artifact.accepted',
  targetId: idea.id,
  targetType: 'IdeaRecord',
});
```

- [x] **Step 2: Run the focused command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: FAIL because the command and audit action do not exist.

- [x] **Step 3: Add audit action type**

Add `'agent_research_artifact.accepted'` to `AuditEvent['action']`.

- [x] **Step 4: Implement command**

Create `applyAgentResearchArtifactAcceptance` in `workflowCommands.ts`. It should:

- build evidence id `ev-agent-artifact-${artifact.id}`
- append evidence only if that id is absent
- use `artifact.findings[0] ?? artifact.summary ?? artifact.title` as label
- use `artifact.confidence` as strength
- append risk signals except generic approval notes; dedupe exact risk strings
- write audit summary including artifact title and run id
- return effects `focus_idea` and `open_view: ideas`

- [x] **Step 5: Re-run focused command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: PASS.

### Task 2: Idea Research UI Acceptance

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write the failing UI test**

Extend the artifact UI test to click `采纳为判断材料`, then assert localStorage contains:

```ts
expect(saved.ideas?.find((item) => item.id === idea.id)?.evidence).toEqual(
  expect.arrayContaining([expect.objectContaining({ id: 'ev-agent-artifact-research-artifact-market' })]),
);
expect(saved.auditEvents).toEqual(
  expect.arrayContaining([expect.objectContaining({ action: 'agent_research_artifact.accepted' })]),
);
```

- [x] **Step 2: Run the focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because there is no acceptance button or handler.

- [x] **Step 3: Thread handler through Idea views**

Add `onAcceptResearchArtifact` to `IdeaCenterView` and `IdeaWorkspacePanel`, passing `(runId, artifact)`.

- [x] **Step 4: Add button to artifact cards**

In the `Agent 调研产物` card, add a compact secondary action button labeled `采纳为判断材料`. The button calls `onAcceptResearchArtifact(run.id, artifact)`.

- [x] **Step 5: Implement App handler**

In `App`, create `handleAcceptAgentResearchArtifact` using `applyAgentResearchArtifactAcceptance`, update `ideaRows`, apply workflow effects and add the audit event.

- [x] **Step 6: Re-run focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 3: Documentation, Verification And Commit

**Files:**
- Modify: `docs/product-modules/04-idea-incubation.md`
- Modify: `docs/cognitive-os-workflow-command-layer.md`

- [x] **Step 1: Update docs**

Document that accepted Agent research artifacts become Idea evidence/risk material and emit `agent_research_artifact.accepted`.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 3: Browser smoke test**

Use Playwright to seed one research artifact, open `Idea 池 -> AI 调研`, click `采纳为判断材料`, and verify localStorage contains the new evidence id and audit action.

- [x] **Step 4: Commit**

Commit message:

```bash
git commit -m "Accept agent research artifacts into ideas"
```
