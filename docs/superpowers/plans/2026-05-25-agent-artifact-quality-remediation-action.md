# Agent Artifact Quality Remediation Action Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let humans turn a blocked Agent research artifact quality gate into a traceable remediation action for补证 or反证 follow-up.

**Architecture:** Add a workflow command that converts a blocked `ResearchArtifactQualityScorecard` into an `ActionItem` with `origin.type = AgentArtifactQualityGate`. The Idea research UI will show a `生成补证行动` button on blocked artifact cards and queue the action into the existing action list/resource mutation path.

**Tech Stack:** TypeScript, React, Vitest, Testing Library.

---

### Task 1: Remediation Workflow Command

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`

- [x] **Step 1: Write failing command test**

Add a test that calls `applyAgentResearchArtifactRemediationActionQueue` for a thin artifact. Assert it creates a Suggested `ActionItem` with title `补齐调研质量`, `origin.type = AgentArtifactQualityGate`, `origin.artifactId`, `origin.runId`, `origin.qualityGate = needs_more_evidence`, and audit action `agent_research_artifact.remediation_queued`.

- [x] **Step 2: Run red command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: FAIL because the command does not exist.

- [x] **Step 3: Implement command**

Add the new action origin/audit action types and implement `applyAgentResearchArtifactRemediationActionQueue` using `buildResearchArtifactQualityScorecard`.

- [x] **Step 4: Run green command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: PASS.

### Task 2: Idea Research UI Action

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write failing UI test**

Extend the low-quality artifact UI test: click `生成补证行动`, then assert localStorage contains an action with `origin.type = AgentArtifactQualityGate` and `origin.artifactId = research-artifact-thin`.

- [x] **Step 2: Run red UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because no remediation button exists.

- [x] **Step 3: Wire UI handler**

Add `onQueueArtifactQualityRemediation` through `IdeaCenterView` and `IdeaWorkspacePanel`; render `生成补证行动` on blocked artifact cards; call the new command and persist the action/audit event.

- [x] **Step 4: Run green UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 3: Docs, Verification And Commit

**Files:**
- Modify: `docs/product-modules/04-idea-incubation.md`
- Modify: `docs/product-modules/05-validation-lab.md`
- Modify: `docs/superpowers/plans/2026-05-25-agent-artifact-quality-remediation-action.md`

- [x] **Step 1: Update docs**

Document that blocked artifact quality gates can generate traceable remediation actions.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
git diff --check
```

- [x] **Step 3: Commit**

Commit message:

```bash
git commit -m "Queue remediation actions for blocked artifacts"
```
