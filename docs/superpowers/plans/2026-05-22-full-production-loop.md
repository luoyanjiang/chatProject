# Full Production Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the next production loop so Cognitive OS can use resource APIs, validate connectors, run an external scanner, execute agent runtime work, enforce approvals, expose persistence/contract boundaries, and generate post-launch review packages.

**Architecture:** Keep the existing snapshot API as a compatibility layer, but add resource-level hydration, repository adapters, service endpoints, and UI controls around the production path. Backend side effects stay behind workflow commands, outbox, worker cycles, and approval gates.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Node `Request`/`Response`, in-memory/file store adapters.

---

### Task 1: Resource API Frontend Hydration

**Files:**
- Create: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add tests for merging backend resource responses into an existing snapshot.
- [x] Implement resource hydration helpers and resource API methods.
- [x] Wire App initial load to refresh channels, messages, ideas, and worker operations from resource endpoints when backend mode is enabled.

### Task 2: Idea Detail Workspace

**Files:**
- Create: `apps/cognitive-os/src/domain/ideaDetailView.ts`
- Test: `apps/cognitive-os/src/domain/ideaDetailView.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add tests for an Idea detail view model covering owner, discussion, evidence, research, handoff, analysis, and review readiness.
- [x] Implement the view model.
- [x] Add owner assignment and AI research action affordances to the Idea details panel.

### Task 3: Plane Connector Admin Flow

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add a backend client method for Plane validation.
- [x] Add UI state and buttons to test Plane connection and show validation errors.
- [x] Update connector config timestamps from validation results.

### Task 4: Independent External Scanner Service

**Files:**
- Modify: `apps/cognitive-os/server/externalScannerService.ts`
- Test: `apps/cognitive-os/server/externalScannerService.test.ts`
- Create: `apps/cognitive-os/server/externalScannerNodeService.ts`
- Modify: `apps/cognitive-os/package.json`

- [x] Add tests for scanning all enabled backend sources through resource API and webhook callback.
- [x] Implement cycle runner and standalone Node entrypoint.
- [x] Add npm script for scanner execution.

### Task 5: Agent Runtime Workflow Integration

**Files:**
- Modify: `apps/cognitive-os/server/backendWorker.ts`
- Test: `apps/cognitive-os/server/backendWorker.test.ts`
- Modify: `apps/cognitive-os/server/agentRuntime.ts`

- [x] Add tests that agent_run outbox items complete production work orders during worker cycles.
- [x] Apply agent runtime effects after successful outbox processing.
- [x] Persist audit events and completed work orders.

### Task 6: Command Approval Enforcement

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`

- [x] Add tests for project approval denial without channel admin approval and success with admin token.
- [x] Add approval token to command payloads.
- [x] Enforce token or privileged actor for project approval.

### Task 7: Database Adapter and Migration Boundary

**Files:**
- Create: `apps/cognitive-os/server/resourceDatabaseAdapter.ts`
- Test: `apps/cognitive-os/server/resourceDatabaseAdapter.test.ts`

- [x] Add tests for migration metadata, seed from snapshot, and collection reads.
- [x] Implement memory resource database adapter.

### Task 8: API Contract Automation

**Files:**
- Create: `apps/cognitive-os/server/apiContract.ts`
- Test: `apps/cognitive-os/server/apiContract.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `docs/cognitive-os-api-contract.md`

- [x] Add tests for generated resource, command, scanner, identity, agent, and review endpoints.
- [x] Add backend contract endpoint.
- [x] Update docs with the generated contract boundary.

### Task 9: Post-launch Review Service

**Files:**
- Create: `apps/cognitive-os/server/learningLoopService.ts`
- Test: `apps/cognitive-os/server/learningLoopService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] Add tests for generating analysis model, SQL metrics, review session, and knowledge intake package.
- [x] Add backend endpoint for post-launch review bundle.

### Task 10: Verification and Commit

**Files:**
- Modify this plan as tasks complete.

- [x] Run `npm test`.
- [x] Run `npm run lint`.
- [x] Run `npm run build`.
- [x] Run browser smoke validation for the local app.
- [x] Commit the completed batch.
