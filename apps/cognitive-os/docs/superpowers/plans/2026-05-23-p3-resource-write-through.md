# P3 Resource Write-Through Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move governance and operations mutations from snapshot-only persistence toward explicit backend resource API writes.

**Architecture:** Keep existing local domain functions as the source of business behavior. Add a thin resource mutation adapter that persists their outputs to normalized backend resources, then call it from App handlers when backend mode is active.

**Tech Stack:** TypeScript, React/Vite, Vitest, Cognitive OS backend resource API.

---

### Task 1: Resource Mutation Adapter

**Files:**
- Create: `apps/cognitive-os/src/domain/backendResourceMutations.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutations.test.ts`

- [x] **Step 1: Write failing tests**

Cover channel creation, channel lifecycle mutation, inactive archive batch, external source creation, external scan job queue, connector config persistence, and connector job queue persistence.

- [x] **Step 2: Implement adapter functions**

Persist local domain results via `upsertResource` and `patchResource` against normalized resource tables.

- [x] **Step 3: Run mutation adapter tests**

Run: `npm test -- src/domain/backendResourceMutations.test.ts`

### Task 2: App Write-Through Integration

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Wire backend resource writes into handlers**

Call the adapter from channel creation/archive/restore/auto-archive, external source/job, connector config, and connector job queue handlers.

- [x] **Step 2: Preserve optimistic local behavior**

Keep local state updates first so the UI remains responsive; backend write failures should not break local demo mode.

- [x] **Step 3: Run targeted tests and build**

Run: `npm test -- src/domain/backendResourceMutations.test.ts && npm run build`

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
