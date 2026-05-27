# Research Artifact Quality Scorecard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an auditable quality scorecard for Agent Runtime research artifacts so humans can judge whether AI research outputs are ready to be accepted as Idea evidence.

**Architecture:** Keep scoring deterministic and local to the Research Playbook domain. The scorecard evaluates source coverage, method alignment, counter-evidence coverage and actionability from `AgentRuntimeResearchArtifact`; the Idea research UI renders the scorecard beside each artifact before acceptance.

**Tech Stack:** TypeScript, React, Vitest, Testing Library.

---

### Task 1: Domain Scorecard

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/researchPlaybooks.ts`
- Test: `apps/cognitive-os/src/domain/researchPlaybooks.test.ts`

- [x] **Step 1: Write failing domain tests**

Add tests that call `buildResearchArtifactQualityScorecard` for a well-formed artifact and a thin artifact. The good artifact should return `overall: 87`, `gate: 'ready_for_human_review'`, and no blockers. The thin artifact should return `gate: 'needs_more_evidence'` with source and counter-evidence blockers.

- [x] **Step 2: Run red test**

Run:

```bash
npm test -- src/domain/researchPlaybooks.test.ts
```

Expected: FAIL because `buildResearchArtifactQualityScorecard` does not exist.

- [x] **Step 3: Implement scorecard types and function**

Add `ResearchArtifactQualityScorecard` and `ResearchArtifactQualityDimension` types, then implement deterministic scoring in `researchPlaybooks.ts`.

- [x] **Step 4: Run green domain test**

Run:

```bash
npm test -- src/domain/researchPlaybooks.test.ts
```

Expected: PASS.

### Task 2: Idea Research UI

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write failing UI test**

Extend the Agent artifact test to assert that the artifact card renders `质量 87/100` and `可人工复核`.

- [x] **Step 2: Run red UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because the UI does not render scorecard data.

- [x] **Step 3: Render scorecard on artifact cards**

Import `buildResearchArtifactQualityScorecard`, compute the scorecard per artifact row, and render a compact score line plus dimension chips.

- [x] **Step 4: Run green UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 3: Docs, Verification And Commit

**Files:**
- Modify: `docs/product-modules/05-validation-lab.md`
- Modify: `docs/superpowers/plans/2026-05-25-research-artifact-quality-scorecard.md`

- [x] **Step 1: Update docs**

Document that Agent research artifacts are scored before acceptance and list the four dimensions.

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
git commit -m "Score agent research artifact quality"
```
