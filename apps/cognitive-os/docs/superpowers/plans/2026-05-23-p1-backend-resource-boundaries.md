# P1 Backend Resource Boundaries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the prototype snapshot backend into a clearer resource API plus command/event boundary for the opportunity lifecycle.

**Architecture:** Keep the current in-memory workspace store as the persistence seam, but force frontend and backend callers through normalized resource endpoints and workflow commands. Connector jobs and worker runs become first-class mutable runtime resources, while generated read models remain read-only.

**Tech Stack:** TypeScript, Vitest, Vite React, in-memory backend service.

---

### Task 1: Runtime Resource Writes

**Files:**
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Test: `apps/cognitive-os/server/resourceRepository.test.ts`

- [x] **Step 1: Write failing tests**

Cover `connector_configs`, `connector_requests`, and `connector_jobs` as native mutable resource tables. The tests must also prove generated read models still reject writes.

- [x] **Step 2: Implement mutable runtime accessors**

Add native collection accessors for connector runtime tables while preserving existing handoff keys when rows are already stored under `ideaId:targetSystem`.

- [x] **Step 3: Run repository tests**

Run: `npm test -- server/resourceRepository.test.ts`

### Task 2: Frontend Resource API Contract

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [x] **Step 1: Write failing tests**

Cover generic `listResources`, `getResource`, `upsertResource`, `patchResource`, plus channel detail and channel member reads.

- [x] **Step 2: Implement client methods**

Add generic resource read/write helpers on `CognitiveOsBackendResourceApi` without changing local snapshot fallback.

- [x] **Step 3: Run backend API client tests**

Run: `npm test -- src/domain/backendApi.test.ts`

### Task 3: Command-Owned Idea Lifecycle

**Files:**
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Modify: `apps/cognitive-os/server/backendConnectorJobs.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendWorker.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`
- Test: `apps/cognitive-os/server/backendWorker.test.ts`

- [x] **Step 1: Write failing tests**

Project submission should set idea status to `Project Draft Created`; project approval should set `Approved Project`; connector success should set `In Production`.

- [x] **Step 2: Implement lifecycle patches**

Return `ideaRows` patches from project workflow commands and apply connector success to the matching idea row in backend connector job side effects.

- [x] **Step 3: Run lifecycle tests**

Run: `npm test -- src/domain/workflowCommands.test.ts server/backendService.test.ts server/backendWorker.test.ts`

### Task 4: Verification And Commit

**Files:**
- Run all affected tests, lint, and build.
- Commit a focused P1 change set.

- [x] **Step 1: Verify targeted tests pass**
- [x] **Step 2: Run full test suite**
- [x] **Step 3: Run lint and build**
- [x] **Step 4: Commit**
