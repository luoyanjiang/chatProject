# Agent Artifact Acceptance Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make accepted Agent research artifacts visibly accepted in the Idea research UI and verify backend duplicate acceptance is an auditable idempotent replay.

**Architecture:** Reuse the evidence id convention `ev-agent-artifact-${artifact.id}` as the single acceptance marker. The React research artifact card derives accepted state from the current Idea evidence/risks, disables repeat acceptance, and backend service tests verify duplicate command calls replay the existing resource mutation receipt instead of creating duplicate evidence or audit records.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, backend service resource repository.

---

### Task 1: Accepted Artifact UI State

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write failing UI test**

Add a test that seeds an Idea with `ev-agent-artifact-research-artifact-market`, opens `AI 调研`, and expects the artifact card to show a disabled `已采纳` button instead of an active `采纳为判断材料` button.

- [x] **Step 2: Run focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because the card always renders an active acceptance button.

- [x] **Step 3: Implement accepted state**

In the Agent artifact card, compute:

```ts
const isAccepted = idea.evidence.some((evidence) => evidence.id === `ev-agent-artifact-${artifact.id}`);
```

Render `已采纳` with `disabled={true}` when accepted; otherwise keep the existing click handler.

- [x] **Step 4: Re-run focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 2: Backend Duplicate Acceptance Replay

**Files:**
- Test: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write backend replay test**

Post the same `agent-research-artifact-acceptance` command twice against a resource-backed workspace and assert the second response has `idempotentReplay: true`, the receipt has `replayCount: 1`, and the Idea still has exactly one accepted evidence item.

- [x] **Step 2: Run focused backend test**

Run:

```bash
npm test -- server/backendService.test.ts
```

Expected: PASS if the existing backend replay branch is already correct; FAIL only if replay receipt or snapshot behavior is incomplete.

### Task 3: Verification And Commit

**Files:**
- Modify: `docs/superpowers/plans/2026-05-25-agent-artifact-acceptance-polish.md`

- [x] **Step 1: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 2: Browser smoke test**

Use Playwright to seed an already accepted artifact and verify the UI renders `已采纳`.

- [x] **Step 3: Commit**

Commit message:

```bash
git commit -m "Polish agent artifact acceptance state"
```
