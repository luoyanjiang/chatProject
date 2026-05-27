# Production Integration Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the current production-facing boundaries into a secure, operable integration layer for AI model routes, Jira, worker runtime, external scanner callbacks, and knowledge platform sync.

**Architecture:** Keep Cognitive OS as the orchestration/control plane. External scanners, knowledge systems, and project tools stay independently deployed; Cognitive OS owns resource configuration, secret references, authorization, callbacks, audit, and operational receipts. Secrets are resolved only inside backend/server code and never returned to frontend snapshots.

**Tech Stack:** TypeScript, Vitest, Vite/React, local `Request`/`Response` backend service, snapshot/Postgres repositories, JSONB resources, Jira REST adapter.

---

### Task 1: Secret Resolver And Safe Runtime Materialization

**Files:**
- Create: `apps/cognitive-os/server/secretResolver.ts`
- Test: `apps/cognitive-os/server/secretResolver.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `docs/cognitive-os-backend-service.md`

- [x] Write tests for `secret://` to environment variable resolution, missing secrets, and no plaintext leakage.
- [x] Implement `SecretResolver`, `buildEnvSecretResolver`, `materializeAgentModelCredentials`, and `materializeJiraProjectManagementAdapterConfig`.
- [x] Wire agent model dry-run and Jira validate/run endpoints through the resolver.
- [x] Document supported env names and the rule that frontend resources only store refs.

### Task 2: Jira Production Configuration Surface

**Files:**
- Modify: `apps/cognitive-os/server/connectors/jiraProjectManagementAdapter.ts`
- Test: `apps/cognitive-os/server/connectors/jiraProjectManagementAdapter.test.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add config shape for Cloud/Data Center, auth mode, field map, issue type map, webhook secret ref, and last validation receipt.
- [x] Add Settings UI controls for Jira mode/project key/field refs without exposing token values.
- [x] Add validation result display for Jira, matching Plane.
- [x] Add tests for readiness and frontend validation state.

### Task 3: Enterprise Identity Boundary

**Files:**
- Create: `apps/cognitive-os/server/requestIdentity.ts`
- Test: `apps/cognitive-os/server/requestIdentity.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `docs/production-rbac-tenancy-audit-design.md`

- [x] Parse service account headers and verified JWT claims into one backend principal.
- [x] Reject malformed identity headers when enterprise access is enabled.
- [x] Persist authorization decisions for callbacks, connector validation, and resource writes.
- [x] Document the OIDC/JWT claim contract.

### Task 4: Worker Deployment And Monitoring Loop

**Files:**
- Modify: `apps/cognitive-os/server/postgresWorkflowOutboxWorker.ts`
- Modify: `apps/cognitive-os/server/postgresWorkflowOutboxWorker.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `docs/production-persistence-deployment-design.md`

- [x] Add heartbeat/lease metadata for worker CLI runs.
- [x] Expose latest worker run, queue depth, retry count, and dead-letter count through backend operations.
- [x] Show worker deployment health in the Settings/Operations panel.
- [x] Add tests for stale worker heartbeat and dead-letter visibility.

### Task 5: External Scanner And Knowledge Platform Live Handoff

**Files:**
- Modify: `docs/production-contracts-external-scanner.md`
- Modify: `docs/production-contracts-knowledge-platform.md`
- Modify: `apps/cognitive-os/server/externalScannerService.ts`
- Modify: `apps/cognitive-os/server/knowledgePlatformCallbackService.ts`
- Test: existing scanner and knowledge callback tests

- [x] Add contract examples for source preflight, blocked source audit, and scanner result v2 callback.
- [x] Add callback replay/idempotency tests.
- [x] Add knowledge intake sync example records with permission scope and interaction record references.
- [x] Keep scanner and knowledge ontology computation outside Cognitive OS.

### Execution Order

1. Task 1 first, because every live integration depends on safe secret resolution.
2. Task 2 next, because Jira is the highest-priority project management adapter.
3. Task 3 after the first live connector surfaces are stable.
4. Task 4 before any long-running production deployment.
5. Task 5 in parallel with the external scanner and knowledge platform teams once their service contracts are ready.
