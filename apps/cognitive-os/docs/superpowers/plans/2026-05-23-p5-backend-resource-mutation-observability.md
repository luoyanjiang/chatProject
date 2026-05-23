# P5 Backend Resource Mutation Observability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop backend resource write failures from being silent. Failed resource mutations should create visible audit traces and operations failure signals.

**Architecture:** Keep resource writes in `backendResourceMutations`. Add a small telemetry helper that converts failed client-side resource writes into typed audit events. The app catches failures, surfaces the event locally, and tries to append it to backend audit history. Worker operations then treats those audit events as backend-resource failure signals.

**Tech Stack:** TypeScript, Vitest, React/Vite.

---

### Task 1: Mutation Failure Telemetry

**Files:**
- Create: `apps/cognitive-os/src/domain/backendResourceMutationTelemetry.ts`
- Test: `apps/cognitive-os/src/domain/backendResourceMutationTelemetry.test.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`

- [x] **Step 1: Write failing telemetry tests**

Cover audit event shape, message extraction from `Error`, fallback for unknown thrown values, and deterministic IDs.

- [x] **Step 2: Implement telemetry helper**

Add `createBackendResourceMutationFailureAuditEvent(input)`.

- [x] **Step 3: Run telemetry tests**

Run: `npm test -- src/domain/backendResourceMutationTelemetry.test.ts`

### Task 2: Operations Failure Signals

**Files:**
- Modify: `apps/cognitive-os/src/domain/workerOperations.ts`
- Test: `apps/cognitive-os/src/domain/workerOperations.test.ts`

- [x] **Step 1: Write failing operations tests**

Backend resource mutation failure audit events should appear as failure signals and affect operations health.

- [x] **Step 2: Implement operations summary support**

Include backend resource mutation failures in `failureSignals`, governance risk, and health calculation.

- [x] **Step 3: Run operations tests**

Run: `npm test -- src/domain/workerOperations.test.ts`

### Task 3: App Failure Handling

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Replace silent catches**

Update `persistBackendResourceMutation` to create and show audit events on failure, then attempt `appendAuditEvent`.

- [x] **Step 2: Add mutation labels at call sites**

Pass resource operation names so failure events are actionable.

- [x] **Step 3: Run targeted build**

Run: `npm test -- src/domain/backendResourceMutationTelemetry.test.ts src/domain/workerOperations.test.ts && npm run build`

### Task 4: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**
