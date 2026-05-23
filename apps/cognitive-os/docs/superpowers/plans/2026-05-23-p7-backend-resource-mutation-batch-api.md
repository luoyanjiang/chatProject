# P7 Backend Resource Mutation Batch API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move resource mutation batches from a frontend-only convention toward a real backend API boundary.

**Architecture:** Add a `POST /api/workspaces/:workspaceId/resource-mutations/run-batch` endpoint that accepts declarative resource write steps, executes them through the same batch receipt model, and returns the receipt. Add a typed client method and publish the endpoint in the API contract.

**Tech Stack:** TypeScript, Vitest, Node backend service, React/Vite client API.

---

### Task 1: Backend Batch Endpoint

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write failing backend service tests**

Cover successful batch writes and partial failure receipts when a generated read model is written.

- [x] **Step 2: Implement endpoint**

Add `POST /api/workspaces/:workspaceId/resource-mutations/run-batch`.

- [x] **Step 3: Run backend service tests**

Run: `npm test -- server/backendService.test.ts`

### Task 2: Client API Method

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [x] **Step 1: Write failing client API test**

Cover URL, method, body shape, and returned receipt.

- [x] **Step 2: Implement client method**

Add `runResourceMutationBatch` to `CognitiveOsBackendResourceApi`.

- [x] **Step 3: Run backend API tests**

Run: `npm test -- src/domain/backendApi.test.ts`

### Task 3: API Contract

**Files:**
- Modify: `apps/cognitive-os/server/apiContract.ts`
- Test: `apps/cognitive-os/server/apiContract.test.ts`

- [x] **Step 1: Write failing contract test**

Expect the new batch endpoint in the resources group.

- [x] **Step 2: Publish endpoint in contract**

Add the new endpoint summary.

- [x] **Step 3: Run contract tests**

Run: `npm test -- server/apiContract.test.ts`

### Task 4: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
