# P0 Opportunity Lifecycle Spine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the P0 opportunity loop by making the channel insight, Idea detail, research, project package, project handoff, production execution, post-launch analysis, and review knowledge intake behave as one explicit workflow.

**Architecture:** Add a small domain view model for the lifecycle spine, then wire it into the existing React shell as an actionable progress strip. Reuse the existing selectors, workflow commands, connector jobs, work orders, and learning sync commands instead of adding a parallel workflow engine.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, localStorage-backed snapshot demo, existing mock backend contract.

---

### Task 1: Lifecycle Spine Domain

**Files:**
- Create: `apps/cognitive-os/src/domain/opportunityLifecycle.ts`
- Test: `apps/cognitive-os/src/domain/opportunityLifecycle.test.ts`

- [x] Write failing tests for a draft Idea, a researched Idea, an approved handoff, and a closed-loop review.
- [x] Implement `buildOpportunityLifecycleSpine` with ordered steps, current step, next action, blockers, and completion ratio.
- [x] Run `npm test -- src/domain/opportunityLifecycle.test.ts`.

### Task 2: Workflow Advancement Helpers

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.test.ts`

- [x] Add tests proving project submission and approval can update the Idea lifecycle status used by the spine.
- [x] Wire existing handlers so the next-action button assigns owner, confirms research, submits/approves project, queues/runs handoff, starts/completes work orders, and syncs review knowledge as appropriate.

### Task 3: UI Spine

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [x] Render a compact lifecycle strip above Idea-related modules: Idea 池、立项包、项目交接、生产工单、复盘学习。
- [x] Show current blocker and a single clear next action.
- [x] Keep module-specific pickers and detail panels unchanged, but make the workflow path visible from every P0 module.

### Task 4: Verification

**Files:**
- Modify: this plan as tasks complete.

- [x] Run `npm test`.
- [x] Run `npm run lint`.
- [x] Run `npm run build`.
- [x] Verify the local preview with Playwright.
- [x] Commit the completed P0 batch.
