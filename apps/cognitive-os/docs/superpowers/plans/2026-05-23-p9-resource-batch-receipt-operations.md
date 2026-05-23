# P9 Resource Batch Receipt Operations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist backend resource mutation batch receipts and expose them in backend resource and worker operations views.

**Architecture:** Add `backendResourceMutationReceipts` to the workspace snapshot and normalized resource tables. The backend batch endpoint persists every success or partial-failure receipt, worker operations summarizes recent/failed batches, and the operations UI shows the latest batch receipts.

**Tech Stack:** TypeScript, Vitest, React/Vite, Node backend service.

---

### Task 1: Snapshot And Resource Model

**Files:**
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Test: `apps/cognitive-os/src/domain/backendResources.test.ts`

- [x] **Step 1: Write failing resource projection test**

The backend resource projection and catalog should include `backend_resource_mutation_receipts`.

- [x] **Step 2: Add snapshot and resource table support**

Add the receipt array to snapshot initialization/normalization, backend API table types, resource projection, catalog, and native repository accessors.

- [x] **Step 3: Run resource tests**

Run: `npm test -- src/domain/backendResources.test.ts`

### Task 2: Backend Endpoint Persistence

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write failing backend service tests**

Successful and partial resource mutation batches should persist receipts and expose them through resources and worker operations.

- [x] **Step 2: Persist receipts from endpoint**

Persist receipts after successful runs and before returning partial-failure responses.

- [x] **Step 3: Run backend service tests**

Run: `npm test -- server/backendService.test.ts`

### Task 3: Worker Operations Summary And UI

**Files:**
- Modify: `apps/cognitive-os/src/domain/workerOperations.ts`
- Test: `apps/cognitive-os/src/domain/workerOperations.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Write failing worker operations test**

Worker operations should count batch receipts, failed batches, and include failed receipts as backend-resource failure signals.

- [x] **Step 2: Add summary model**

Add `resourceMutationSummary` and `recentResourceMutationReceipts` to operations overview.

- [x] **Step 3: Hydrate and render receipts**

Load receipts from backend worker operations/startup resources, add App state, persist into snapshots, and render recent receipts in 后台运营.

- [x] **Step 4: Run targeted tests and build**

Run: `npm test -- src/domain/workerOperations.test.ts src/domain/backendResourceHydration.test.ts && npm run build`

### Task 4: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
