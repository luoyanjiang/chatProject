# Agent Runtime Research Artifacts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Research Playbook task execution produce structured Agent Runtime research artifacts that can be reviewed from Idea research and operations surfaces.

**Architecture:** Keep the existing `agent_run` workflow outbox lane and backend worker cycle. Extend `AgentRuntimeRun` with optional structured research artifacts, have the worker materialize deterministic artifacts from the queued `ResearchPlaybookTask`, then render those artifacts in the Idea research tab and Agent Runtime operations rows.

**Tech Stack:** TypeScript, React, Vitest, Vite, workflow outbox worker, localStorage snapshot and normalized backend resource model.

---

### Task 1: Worker Research Artifact Materialization

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/server/backendWorker.ts`
- Test: `apps/cognitive-os/server/backendWorker.test.ts`

- [x] **Step 1: Write the failing worker artifact test**

Extend the existing Research Playbook backend worker test to assert that the generated `AgentRuntimeRun` contains:

```ts
expect(reloaded.agentRuntimeRuns[0]).toMatchObject({
  outputSummary: expect.stringContaining(task.title),
  researchArtifacts: [
    expect.objectContaining({
      confidence: expect.any(Number),
      evidenceRefs: expect.arrayContaining([`idea:${idea.id}`]),
      findings: expect.arrayContaining([expect.stringContaining(task.title)]),
      nextActions: expect.arrayContaining([expect.stringContaining('人工')]),
      playbookId: 'business-feasibility-deep-dive',
      skillId: task.skillId,
      taskId: task.id,
      title: task.title,
    }),
  ],
});
```

- [x] **Step 2: Run the focused worker test**

Run:

```bash
npm test -- server/backendWorker.test.ts
```

Expected: FAIL because `AgentRuntimeRun` currently only has refs/status and no `outputSummary` or `researchArtifacts`.

- [x] **Step 3: Add optional artifact types**

Add `AgentRuntimeResearchArtifact` in `apps/cognitive-os/src/domain/types.ts`:

```ts
export interface AgentRuntimeResearchArtifact {
  id: string;
  taskId?: string;
  playbookId?: string;
  skillId?: string;
  title: string;
  summary: string;
  findings: string[];
  evidenceRefs: string[];
  riskSignals: string[];
  nextActions: string[];
  confidence: number;
}
```

Extend `AgentRuntimeRun`:

```ts
outputSummary?: string;
researchArtifacts?: AgentRuntimeResearchArtifact[];
```

- [x] **Step 4: Materialize artifact in backend worker**

In `buildResearchPlaybookTaskAgentRuntimeRun`, derive one artifact from the outbox payload:

```ts
const artifact = buildResearchPlaybookTaskArtifact({ now, outboxItem, researchTaskId });
```

Set:

```ts
outputSummary: artifact.summary,
researchArtifacts: [artifact],
```

The artifact should include `taskId`, `playbookId`, `skillId`, `title`, source refs as `evidenceRefs`, risk/approval notes as `riskSignals`, and a human-review-oriented `nextActions` entry.

- [x] **Step 5: Re-run the focused worker test**

Run:

```bash
npm test -- server/backendWorker.test.ts
```

Expected: PASS.

### Task 2: Idea Research Artifact Review Surface

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write the failing Idea UI test**

Add a test that seeds an `AgentRuntimeRun` for the selected Idea with one `researchArtifacts` entry and opens `AI 调研`. Assert that the research tab shows:

```ts
expect(screen.getByText('Agent 调研产物')).toBeTruthy();
expect(screen.getByText('市场格局研究：行业化 ROI 证明材料')).toBeTruthy();
expect(screen.getByText('证据 idea:idea-roi')).toBeTruthy();
expect(screen.getByText(/建议 人工复核/)).toBeTruthy();
```

- [x] **Step 2: Run the focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because the Idea research tab does not render Agent Runtime artifacts yet.

- [x] **Step 3: Pass Agent Runtime runs into Idea workspace**

Thread `agentRuntimeRuns` from the app root into `IdeaCenterView`, then into `IdeaWorkspacePanel`.

- [x] **Step 4: Render research artifacts**

Inside the `research` tab, filter runs by `run.ideaId === idea.id`, flatten `run.researchArtifacts`, and render a compact section titled `Agent 调研产物` with artifact title, summary, evidence refs, risk signals and next actions.

- [x] **Step 5: Re-run the focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 3: Operations Artifact Visibility

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.workerOperations.test.tsx`

- [x] **Step 1: Write the failing operations UI test**

Extend the worker operations test with an `AgentRuntimeRun` containing `outputSummary` and one `researchArtifacts` entry. Assert that the Agent Runtime row shows:

```ts
expect(screen.getByText('产物 1')).toBeTruthy();
expect(screen.getByText('已完成市场格局研究')).toBeTruthy();
```

- [x] **Step 2: Run the focused operations UI test**

Run:

```bash
npm test -- src/App.workerOperations.test.tsx
```

Expected: FAIL because the operations row currently shows only counts and refs.

- [x] **Step 3: Render artifact summary in operations**

In the Agent Runtime list row, show `产物 ${run.researchArtifacts?.length ?? 0}` when artifacts exist, and show `run.outputSummary` as a short body line.

- [x] **Step 4: Re-run focused operations UI test**

Run:

```bash
npm test -- src/App.workerOperations.test.tsx
```

Expected: PASS.

### Task 4: Documentation, Verification And Commit

**Files:**
- Modify: `docs/cognitive-os-backend-service.md`
- Modify: `docs/cognitive-os-api-contract.md`
- Modify: `docs/product-modules/04-idea-incubation.md`
- Modify: `docs/product-modules/09-governance-observability.md`

- [x] **Step 1: Update docs**

Document that Research Playbook `agent_run` execution now writes structured `AgentRuntimeRun.researchArtifacts`, with evidence refs, risk signals and human next actions visible in Idea research and operations views.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 3: Browser smoke test**

Use Playwright against `http://127.0.0.1:4173/` to seed one research artifact, open `Idea 池 -> AI 调研`, and verify `Agent 调研产物` appears.

- [x] **Step 4: Commit**

Commit message:

```bash
git commit -m "Surface agent research artifacts"
```
