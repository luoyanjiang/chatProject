# P8 Frontend Resource Batch Endpoint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make frontend resource persistence helpers use the backend resource mutation batch endpoint when available.

**Architecture:** Keep existing domain helper functions as the single call surface. Extend their internal batch step model with serializable row/patch payloads, then teach `runBackendResourceMutationBatch` to prefer `api.runResourceMutationBatch` and fall back to local sequential execution for tests and legacy APIs.

**Tech Stack:** TypeScript, Vitest, React/Vite.

---

### Task 1: Endpoint Preference In Resource Mutations

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResourceMutations.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutations.test.ts`

- [x] **Step 1: Write failing test**

`persistChannelCreationResources` should call `runResourceMutationBatch` once when the API supports it, and should not call per-resource `upsertResource`.

- [x] **Step 2: Implement serializable steps**

Add row/patch payloads to mutation steps and serialize them into the backend batch request shape.

- [x] **Step 3: Prefer backend batch endpoint**

Update `runBackendResourceMutationBatch` to call `api.runResourceMutationBatch` when present, otherwise keep the local sequential fallback.

- [x] **Step 4: Run mutation tests**

Run: `npm test -- src/domain/backendResourceMutations.test.ts`

### Task 2: App Integration Type Check

**Files:**
- Modify only if needed: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Run targeted build**

Run: `npm run build`

- [x] **Step 2: Adjust call-site types only if build requires it**

The existing `cognitiveOsResourceApi` should already expose `runResourceMutationBatch`; only fix types if TypeScript reports a mismatch.

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
