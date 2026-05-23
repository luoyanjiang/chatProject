# P2 Resource-First Startup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the frontend startup path hydrate from normalized backend resources instead of depending mostly on full snapshot reads.

**Architecture:** Keep snapshot as a compatibility envelope, but load mutable and operational collections through resource APIs. The hydration layer turns resource arrays back into the current React state shape, preserving business keys such as `ideaId:targetSystem` for connector jobs and requests.

**Tech Stack:** TypeScript, Vitest, React/Vite, Cognitive OS backend resource API.

---

### Task 1: Hydration Model Coverage

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`

- [x] **Step 1: Write failing tests**

Verify resource hydration can merge channel members, actions, knowledge candidates, connector configs, connector requests, and connector jobs. Connector requests and jobs must be keyed by `ideaId:targetSystem` when their handoff traceability is available.

- [x] **Step 2: Implement hydration fields and connector key mapping**

Add the extra resource arrays to `BackendResourceHydrationInput` and build keyed connector maps from request handoff IDs.

- [x] **Step 3: Run hydration tests**

Run: `npm test -- src/domain/backendResourceHydration.test.ts`

### Task 2: Resource API Loader

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`

- [x] **Step 1: Write failing tests**

Verify the resource row type covers actions, knowledge candidates, connector configs, and connector requests. Verify the loader calls `listResources` for normalized resource tables and `listWorkerOperations` for operational read models.

- [x] **Step 2: Implement typed resource rows and loader**

Extend `CognitiveOsBackendResourceRow` and add `loadBackendResourceHydrationInput`.

- [x] **Step 3: Run affected tests**

Run: `npm test -- src/domain/backendApi.test.ts src/domain/backendResourceHydration.test.ts`

### Task 3: App Startup Integration

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Replace manual resource fetch fan-out**

Use `loadBackendResourceHydrationInput(cognitiveOsResourceApi)` during backend startup hydration.

- [x] **Step 2: Run targeted compile and tests**

Run: `npm test -- src/domain/backendResourceHydration.test.ts src/domain/backendApi.test.ts`

### Task 4: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
