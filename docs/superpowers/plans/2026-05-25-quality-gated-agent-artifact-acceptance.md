# Quality-Gated Agent Artifact Acceptance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent low-quality Agent research artifacts from being accepted into Idea evidence until their research quality gate is ready for human review.

**Architecture:** Reuse `buildResearchArtifactQualityScorecard` as the single quality gate for local UI, workflow command and backend command behavior. The acceptance command records a blocked audit event without mutating Idea evidence when the artifact needs more evidence or counter-evidence; the UI disables acceptance for blocked artifacts and shows the gate label.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, backend service tests.

---

### Task 1: Workflow Command Gate

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`

- [x] **Step 1: Write failing command test**

Add a test that calls `applyAgentResearchArtifactAcceptance` with a thin artifact that has no `evidenceRefs`, no `riskSignals`, no `nextActions`, and `confidence: 0.55`. Assert that the Idea does not receive `ev-agent-artifact-*`, the audit action is `agent_research_artifact.acceptance_blocked`, and the summary contains `需要补证`.

- [x] **Step 2: Run red command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: FAIL because low-quality artifacts are currently accepted.

- [x] **Step 3: Implement command gate**

Import `buildResearchArtifactQualityScorecard`. If `scorecard.gate !== 'ready_for_human_review'`, return unchanged `ideaRows`, a blocked audit event, normal focus effects, and no outbox items.

- [x] **Step 4: Run green command test**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts
```

Expected: PASS.

### Task 2: UI Gate

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write failing UI test**

Add an Idea research tab test with a thin artifact. Assert the artifact card shows `质量`, shows `需要补证`, renders a disabled button named `需要补证`, and does not render an active `采纳为判断材料` button.

- [x] **Step 2: Run red UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because the current UI still renders an active acceptance button for blocked artifacts.

- [x] **Step 3: Disable blocked acceptance**

Use the already computed scorecard on each artifact card. Disable the button when accepted or when `scorecard.gate !== 'ready_for_human_review'`; show `已采纳`, `采纳为判断材料`, or `scorecard.gateLabel`.

- [x] **Step 4: Run green UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 3: Backend Boundary And Docs

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `docs/cognitive-os-api-contract.md`
- Modify: `docs/product-modules/04-idea-incubation.md`
- Modify: `docs/product-modules/05-validation-lab.md`
- Modify: `docs/superpowers/plans/2026-05-25-quality-gated-agent-artifact-acceptance.md`

- [x] **Step 1: Write failing backend test**

Add a backend service test that posts the same thin artifact to `/commands/agent-research-artifact-acceptance`. Assert status 200, audit action `agent_research_artifact.acceptance_blocked`, and no accepted evidence id in the response snapshot.

- [x] **Step 2: Run red/green backend test**

Run:

```bash
npm test -- server/backendService.test.ts
```

Expected after Task 1 implementation: PASS, because the backend reuses the gated command.

- [x] **Step 3: Update docs**

Document that the acceptance endpoint can return `agent_research_artifact.acceptance_blocked` when the quality scorecard fails.

- [x] **Step 4: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
git diff --check
```

- [x] **Step 5: Commit**

Commit message:

```bash
git commit -m "Gate agent artifact acceptance by quality"
```
