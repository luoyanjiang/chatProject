# P10 Resource Batch Idempotency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent duplicate backend resource mutation batches from replaying writes when the same workspace receives the same `idempotencyKey`.

**Architecture:** Keep idempotency enforcement inside the backend service boundary. The batch endpoint checks existing `backend_resource_mutation_receipts` before parsing and executing steps; when a matching receipt exists, it returns that receipt with an idempotent replay marker and does not mutate resources or append duplicate receipts.

**Tech Stack:** TypeScript, Vitest, Node backend service, snapshot-backed resource repository.

---

### Task 1: Backend Idempotency Guard

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] **Step 1: Write failing backend service test**

Add a test proving that a repeated POST to `/api/workspaces/:workspaceId/resource-mutations/run-batch` with the same `idempotencyKey` returns the original receipt, does not apply the second payload, and does not append a second receipt.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: the new test fails because the second payload currently mutates the channel summary and appends/replaces the receipt incorrectly.

- [x] **Step 3: Implement duplicate receipt lookup**

Add a helper in `server/backendService.ts` that lists `backend_resource_mutation_receipts` for the workspace and finds a matching `idempotencyKey`. In the batch endpoint, return `{ receipt, idempotentReplay: true }` before executing steps when one exists.

- [x] **Step 4: Run backend service test to verify green**

Run: `npm test -- server/backendService.test.ts`

Expected: all backend service tests pass.

### Task 2: Client Contract Coverage

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`

- [x] **Step 1: Write failing client contract test**

Add coverage that `runResourceMutationBatch` preserves the optional `idempotentReplay` field returned by the backend.

- [x] **Step 2: Implement response type**

Update the backend API client response type so callers can observe an idempotent replay without changing existing receipt handling.

- [x] **Step 3: Run client API tests**

Run: `npm test -- src/domain/backendApi.test.ts`

Expected: all backend API tests pass.

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
