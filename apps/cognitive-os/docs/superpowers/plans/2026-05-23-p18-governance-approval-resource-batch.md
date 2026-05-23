# P18 Governance Approval Resource Batch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move governance approval decisions onto normalized resource reads and resource mutation batch writes.

**Architecture:** Hydrate the approval decision snapshot from resource tables for channels, members, messages, audit events, and workflow outbox items. Reuse the existing domain decision function, then persist the changed approval outbox item, participant mutation resources, messages, and audit events through `runBackendResourceMutationBatch`, storing the resulting receipt in `backend_resource_mutation_receipts`.

**Tech Stack:** TypeScript, Vitest, Node backend service, governance approval domain logic, normalized resource repository.

---

### Task 1: Governance Approval Resource Batch

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p18-governance-approval-resource-batch.md`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] **Step 1: Write failing backend service test**

Add a test to `apps/cognitive-os/server/backendService.test.ts` that stores a governance approval outbox item only in `MemoryResourceDatabaseAdapter`, calls the approval decision endpoint, and asserts the invited member, action message, closed outbox item, audit events, and mutation receipt are persisted in resource tables while the legacy snapshot is unchanged.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because the endpoint currently reads and writes `WorkspaceStore` directly.

- [x] **Step 3: Implement resource-backed decision persistence**

In `apps/cognitive-os/server/backendService.ts`, hydrate the decision snapshot from resource tables, run `applyGovernanceApprovalDecision`, persist changed resources through `runBackendResourceMutationBatch`, upsert the receipt, and return the existing response shape plus `receipt`.

- [x] **Step 4: Run focused tests**

Run: `npm test -- server/backendService.test.ts server/backendWorker.test.ts`

Expected: PASS.

- [x] **Step 5: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 6: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p18-governance-approval-resource-batch.md apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/backendService.ts
git commit -m "Persist governance approvals through resources"
```
