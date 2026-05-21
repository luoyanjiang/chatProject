# Operationalization 1-5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the five next-step hardening tasks: channel object lists, backend resource boundaries, Plane adapter, scanner webhook, and permission/approval enforcement.

**Architecture:** Add small domain modules around the existing selectors rather than rewriting the prototype. Backend service gains target-specific Plane and scanner webhook routes; workflow commands gain governance checks; the resource catalog exposes the new persistence boundaries.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Node HTTP backend service, Playwright smoke checks.

---

### Task 1: Channel Object Model

**Files:**
- Create: `apps/cognitive-os/src/domain/channelObjects.ts`
- Test: `apps/cognitive-os/src/domain/channelObjects.test.ts`

- [x] Build a channel-scoped index that lists ideas, project packages, handoff payloads, and post-launch review sessions by channel.
- [x] Verify package, handoff, and review records are materialized per idea instead of being a single hidden selected-idea derivation.

### Task 2: Backend Resource Boundaries

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Test: `apps/cognitive-os/src/domain/backendResources.test.ts`

- [x] Project `ideas`, `project_initiation_packages`, `project_handoff_payloads`, and `post_launch_review_sessions` as backend collections.
- [x] Add API contract entries for channel-local opportunity lifecycle resources.

### Task 3: Plane Adapter

**Files:**
- Create: `apps/cognitive-os/server/connectors/planeProjectManagementAdapter.ts`
- Test: `apps/cognitive-os/server/connectors/planeProjectManagementAdapter.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/nodeServer.ts`

- [x] Implement a Plane-specific adapter that creates a Plane project, work items, and pages through HTTP.
- [x] Route `plane` connector jobs through the Plane adapter when configured.

### Task 4: External Scanner Webhook

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`

- [x] Add `POST /api/external-scanner/webhooks/results`.
- [x] Validate source/channel consistency, append scan runs, update source last-scanned time, and preserve idempotency.

### Task 5: Permission And Approval Enforcement

**Files:**
- Create: `apps/cognitive-os/src/domain/governanceEnforcement.ts`
- Test: `apps/cognitive-os/src/domain/governanceEnforcement.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] Enforce channel admin permissions for knowledge packet and idea candidate review.
- [x] Enforce high-risk action approval actor roles at backend command boundaries.
- [x] Surface governance denial as a 403 command response without mutating protected state.
