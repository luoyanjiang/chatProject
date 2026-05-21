# Project Handoff Worker Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make approved project handoff outbox items automatically create and run project-management connector jobs during backend worker cycles.

**Architecture:** Keep the workflow command layer responsible for creating idempotent `project_handoff` outbox items. Add a backend-worker materialization step that converts succeeded project handoff outbox records into connector requests/jobs, then lets the existing connector execution loop process them in the same cycle.

**Tech Stack:** TypeScript, Vitest, Node HTTP backend worker, existing Generic/Plane connector adapters.

---

### Task 1: Worker Materializes Handoff Outbox

**Files:**
- Modify: `apps/cognitive-os/server/backendWorker.test.ts`
- Modify: `apps/cognitive-os/server/backendWorker.ts`

- [x] Add a failing test that starts with an approved `ProjectInitiationPackage` and a queued `project_handoff` outbox item.
- [x] Verify the current worker processes the outbox but does not create/run a connector job.
- [x] Add backend worker materialization from succeeded `project_handoff` items to `connectorRequests` and `connectorJobs`.
- [x] Run the same test and verify the worker now creates the connector job, executes the Generic connector, persists the receipt, and marks handoff sent.
- [x] Run full test/lint/build verification.
