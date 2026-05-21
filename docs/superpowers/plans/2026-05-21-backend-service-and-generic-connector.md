# Backend Service and Generic Connector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add a runnable backend service skeleton and the first real project-management connector adapter for Cognitive OS.

**Architecture:** Keep frontend domain logic as the shared business layer. Add a `server/` folder with a fetch-style backend service, an in-memory workspace store, a Node HTTP entrypoint, and a Generic HTTP project-management adapter that performs real `POST` calls with idempotency headers.

**Tech Stack:** TypeScript, Vitest, Node HTTP server, native `fetch`, existing Cognitive OS domain modules.

---

### Task 1: Generic HTTP Connector Adapter

**Files:**
- Create: `apps/cognitive-os/server/connectors/genericProjectManagementAdapter.ts`
- Create: `apps/cognitive-os/server/connectors/genericProjectManagementAdapter.test.ts`

- [x] **Step 1: Write failing adapter tests**

Cover successful HTTP POST with `Idempotency-Key`, missing endpoint blocking, and non-2xx failure receipts.

- [x] **Step 2: Run targeted tests**

Run: `npm test -- server/connectors/genericProjectManagementAdapter.test.ts`
Expected: FAIL because the adapter module does not exist yet.

- [x] **Step 3: Implement the adapter**

Implement `runGenericProjectManagementAdapter(request, config)` using native `fetch`, returning `ProjectManagementConnectorReceipt`.

- [x] **Step 4: Re-run targeted tests**

Run: `npm test -- server/connectors/genericProjectManagementAdapter.test.ts`
Expected: PASS.

### Task 2: Backend Service Skeleton

**Files:**
- Create: `apps/cognitive-os/server/workspaceStore.ts`
- Create: `apps/cognitive-os/server/backendService.ts`
- Create: `apps/cognitive-os/server/backendService.test.ts`
- Create: `apps/cognitive-os/server/nodeServer.ts`
- Modify: `apps/cognitive-os/tsconfig.node.json`
- Modify: `apps/cognitive-os/package.json`

- [x] **Step 1: Write failing backend service tests**

Cover health, snapshot read/write, backend resource catalog, outbox worker batch persistence, and connector job execution through the Generic adapter.

- [x] **Step 2: Run targeted tests**

Run: `npm test -- server/backendService.test.ts`
Expected: FAIL because the service modules do not exist yet.

- [x] **Step 3: Implement store, fetch handler, and Node entrypoint**

Use `MemoryWorkspaceStore` for the skeleton, `createCognitiveOsBackendService()` for testable routing, and `startCognitiveOsServer()` for runtime.

- [x] **Step 4: Re-run targeted tests**

Run: `npm test -- server/backendService.test.ts`
Expected: PASS.

### Task 3: Documentation and Verification

**Files:**
- Create: `docs/cognitive-os-backend-service.md`
- Modify: `docs/cognitive-os-mock-api-contract.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `apps/cognitive-os/README.md`

- [x] **Step 1: Document backend run command and adapter contract**

Add endpoints, environment variables, request/receipt examples, and the migration path from mock API to backend.

- [x] **Step 2: Verify all checks**

Run: `npm test && npm run lint && npm run build`
Expected: PASS.

- [x] **Step 3: Smoke test backend health**

Run the backend service locally and request `/api/health`.
Expected: HTTP 200 with `{ "status": "ok" }`.
