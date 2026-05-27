# Project Package Agent Artifact UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show accepted Agent research artifact provenance in the ProjectInitiationPackage UI so humans can see which AI research outputs shaped a project draft.

**Architecture:** Reuse `projectPackage.traceability.agentResearchArtifactIds`, already derived by the domain layer. The package source traceability panel will render a dedicated `Agent 调研产物` row beside Signal, Opportunity, Idea, Evidence and Hypotheses.

**Tech Stack:** React, TypeScript, Vitest, Testing Library.

---

### Task 1: Package Source Traceability UI

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.projectPackageTraceability.test.tsx`

- [x] **Step 1: Write failing UI test**

Create an App test that seeds an Idea with `ev-agent-artifact-research-artifact-market`, opens the `package` view, and asserts the package source traceability panel contains `Agent 调研产物` and `research-artifact-market`.

- [x] **Step 2: Run focused UI test**

Run:

```bash
npm test -- src/App.projectPackageTraceability.test.tsx
```

Expected: FAIL because the package UI does not render the new traceability field.

- [x] **Step 3: Render Agent artifact refs**

Add a `StructuredList` row in `PackageView`:

```ts
['Agent 调研产物', projectPackage.traceability.agentResearchArtifactIds?.join('、') || '无']
```

- [x] **Step 4: Re-run focused UI test**

Run:

```bash
npm test -- src/App.projectPackageTraceability.test.tsx
```

Expected: PASS.

### Task 2: Verification And Commit

**Files:**
- Modify: `docs/superpowers/plans/2026-05-25-project-package-agent-artifact-ui.md`

- [x] **Step 1: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 2: Commit**

Commit message:

```bash
git commit -m "Show agent artifact provenance in project package"
```
