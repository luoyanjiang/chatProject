# P6 Backend Resource Mutation Batch Receipts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade normalized backend resource writes from opaque async calls into auditable mutation batches with step results, idempotency keys, and partial-failure receipts.

**Architecture:** Keep the current resource API calls. Add a batch runner inside `backendResourceMutations` that executes write steps sequentially, returns a receipt on success, and throws a typed error carrying the partial receipt on failure. Existing domain-specific persistence helpers will build declarative steps and run them through the batch runner.

**Tech Stack:** TypeScript, Vitest, React/Vite.

---

### Task 1: Batch Receipt Core

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResourceMutations.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutations.test.ts`

- [x] **Step 1: Write failing tests**

Cover successful channel creation receipt and partial failure receipt with skipped later steps.

- [x] **Step 2: Implement batch runner**

Add `runBackendResourceMutationBatch`, `BackendResourceMutationBatchError`, and receipt/step types.

- [x] **Step 3: Run mutation tests**

Run: `npm test -- src/domain/backendResourceMutations.test.ts`

### Task 2: Domain Mutation Helpers Use Batches

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResourceMutations.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutations.test.ts`

- [x] **Step 1: Convert helper functions**

Convert channel creation, lifecycle, inactive archive, external source, scanner job, connector config, and connector job writes to batch steps.

- [x] **Step 2: Preserve existing call order**

Existing call-order tests should remain green.

- [x] **Step 3: Run mutation tests**

Run: `npm test -- src/domain/backendResourceMutations.test.ts`

### Task 3: App Failure Event Uses Batch Receipt

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/domain/backendResourceMutationTelemetry.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutationTelemetry.test.ts`

- [x] **Step 1: Add receipt-aware telemetry test**

When a `BackendResourceMutationBatchError` is thrown, the audit event summary should include failed step count and first failed step.

- [x] **Step 2: Implement receipt-aware summary**

Teach telemetry to read typed batch errors without coupling UI code to receipt internals.

- [x] **Step 3: Run targeted tests and build**

Run: `npm test -- src/domain/backendResourceMutations.test.ts src/domain/backendResourceMutationTelemetry.test.ts && npm run build`

### Task 4: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
