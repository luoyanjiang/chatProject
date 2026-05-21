# Handoff Operations Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make project handoff automation visible in the product UI from approval through outbox, connector job, and external receipt.

**Architecture:** Add a small domain selector that translates backend state into a UI-ready timeline. Render the timeline in the Idea handoff tab and the Project Handoff module using the existing panel, badge, and row styles.

**Tech Stack:** React 19, TypeScript, Vitest, Vite, Playwright smoke checks.

---

### Task 1: Domain Timeline

**Files:**
- Create: `apps/cognitive-os/src/domain/handoffOperations.ts`
- Test: `apps/cognitive-os/src/domain/handoffOperations.test.ts`

- [x] Write failing tests for a fully succeeded handoff chain and a blocked connector job.
- [x] Implement `buildProjectHandoffOperationTimeline` and status formatting.
- [x] Verify targeted timeline tests pass.

### Task 2: Product UI

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [x] Compute the timeline from project package, handoff payload, workflow outbox items, and connector job state.
- [x] Render a compact timeline in the Idea handoff tab.
- [x] Render a detailed timeline in the Project Handoff module.
- [x] Keep responsive layout usable on narrow screens.

### Task 3: Verification

**Commands:**
- `npm test`
- `npm run lint`
- `npm run build`

- [x] Run full test suite, lint, and production build.
- [x] Use Playwright fallback to verify the rendered project handoff page shows the automation timeline and no console errors.
