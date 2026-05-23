# P12 Resource Repository Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Decouple backend resource routes from the snapshot-backed repository so a real database adapter can replace it later.

**Architecture:** Introduce a `CognitiveOsResourceRepository` port that covers normalized resource list/get/upsert/database-load operations. `SnapshotResourceRepository` remains the default implementation, while `createCognitiveOsBackendService` accepts an injected repository implementation for resource routes and mutation batches.

**Tech Stack:** TypeScript, Vitest, Node backend service, snapshot-backed repository.

---

### Task 1: Backend Repository Injection

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`

- [x] **Step 1: Write failing backend service test**

Add a test that passes a recording resource repository into `createCognitiveOsBackendService`, calls a normalized resource list endpoint and a resource mutation endpoint, and asserts the injected repository observed `list:channels` and `upsert:channels`.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because backend service currently constructs `SnapshotResourceRepository` directly and ignores the injected repository.

- [x] **Step 3: Add repository port**

Export `CognitiveOsResourceRepository` from `resourceRepository.ts`, make `SnapshotResourceRepository` implement it, and change backend service helper signatures to depend on the port instead of the concrete class.

- [x] **Step 4: Inject repository into backend service**

Add `resourceRepository?: CognitiveOsResourceRepository` to backend service options and use `options.resourceRepository ?? new SnapshotResourceRepository(store, { now })`.

- [x] **Step 5: Run backend service test to verify green**

Run: `npm test -- server/backendService.test.ts`

Expected: all backend service tests pass.

### Task 2: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
