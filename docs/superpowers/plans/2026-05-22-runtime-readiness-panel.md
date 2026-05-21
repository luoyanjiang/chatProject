# Runtime Readiness Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the backend, API contract, and independent external scanner service visible and operable from Cognitive OS.

**Architecture:** Keep the backend resource API as the source of runtime state in backend mode. Add a focused scanner operations read model for UI consumption, extend frontend hydration to include external scanner resources, and surface backend health/API contract in Settings.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, fetch-style backend API client.

---

### Task 1: Backend Runtime Client Boundary

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [x] Add failing tests for backend health, API contract, external scanner resource lists, and post-launch review bundle fetches.
- [x] Implement the client methods against existing backend endpoints.
- [x] Verify the targeted backend API client tests pass.

### Task 2: External Scanner Resource Hydration

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add failing tests that backend resource hydration refreshes external sources, scanner jobs, and scan runs.
- [x] Implement hydration fields and call the new resource API methods during backend startup load.
- [x] Verify the targeted hydration tests pass.

### Task 3: External Scanner Operations Read Model

**Files:**
- Create: `apps/cognitive-os/src/domain/externalScannerOperations.ts`
- Test: `apps/cognitive-os/src/domain/externalScannerOperations.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add failing tests for scanner health, stale sources, failed runs, and recommended actions.
- [x] Implement the read model.
- [x] Render a scanner operations panel in the backend operations view.

### Task 4: Backend Health and API Contract Settings Panel

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`

- [x] Add backend health/API contract state in App startup.
- [x] Render health, endpoint group counts, and backend mode guidance in Settings.
- [x] Preserve local-mode fallback text.

### Task 5: Verification and Commit

**Files:**
- Modify this plan as tasks complete.

- [x] Run `npm test`.
- [x] Run `npm run lint`.
- [x] Run `npm run build`.
- [x] Run browser smoke validation for settings and operations.
- [x] Commit the completed batch.
