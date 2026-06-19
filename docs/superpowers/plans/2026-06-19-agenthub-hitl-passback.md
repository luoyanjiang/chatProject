# AgentHub HITL Passback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the repo verified feature-slice workflow or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let SignalHub accept a human decision for an AgentHub `paused_for_human` execution, forward that decision to AgentHub, and persist only SignalHub-local receipt/audit evidence.

**Architecture:** Keep AgentHub runtime truth in AgentHub. SignalHub resolves the blocked `AgentRuntimeRun`, verifies the actor can act in the linked channel, calls `POST {AGENTHUB_URL}/api/executions/:executionId/human-input`, then stores a local audit event and backend mutation receipt. The local run stays `blocked` until a later AgentHub webhook reports continuation, completion, or failure.

**Interaction and operations principles:**

- Scenario-triggered: the endpoint is only useful for `paused_for_human` runs surfaced by the HITL card.
- Condition-triggered: only channel members, or enterprise actors with `approval.decide`, can submit the decision.
- Progressive disclosure: the response returns a compact receipt; detailed evidence lives in audit metadata and backend mutation receipt history.
- Boundary clarity: SignalHub records passback and receipt, but does not mark the AgentHub execution completed.

## Files

- Add: `apps/cognitive-os/server/agentHubHitlPassback.ts`
  - Validate HITL decision body.
  - Build AgentHub human-input request.
  - Build local audit/run update without changing runtime ownership.
- Modify: `apps/cognitive-os/server/backendService.ts`
  - Add `POST /api/executions/:executionId/approve`.
  - Add workspace-scoped alias `POST /api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input`.
  - Enforce channel membership/RBAC.
  - Forward to AgentHub and persist receipt/audit.
- Modify: `apps/cognitive-os/server/backendService.test.ts`
  - Cover successful passback, duplicate replay, and non-member rejection.
- Modify: `apps/cognitive-os/server/apiContract.ts`
  - Add the contract endpoint and workspace-scoped command endpoint to generated catalog.
- Modify: `apps/cognitive-os/src/domain/types.ts`
  - Add `agent.human_input_submitted` audit event action.
- Modify: `docs/CONTRACT-SIGNALHUB.md`
  - Move HITL passback from TODO to implemented status.
- Modify: `docs/nexaos-integration-productionization-plan.md`
  - Update HITL Passback progress and remaining sandbox proof gap.

## Task 1: RED Tests

- [x] **Step 1: Add successful passback test**

In `backendService.test.ts`:

- Seed a blocked AgentHub run with `agenthub-execution:{executionId}` so passback behavior is isolated from webhook intake.
- POST `decision: "approve"` with a channel member actor to `/api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input`.
- Assert SignalHub calls `{AGENTHUB_URL}/api/executions/:executionId/human-input`.
- Assert Authorization and Idempotency-Key headers are set.
- Assert local run remains `blocked` and `approvalStatus` becomes `approved`.
- Assert an audit event records `agent.human_input_submitted`.

- [x] **Step 2: Add duplicate replay assertion**

- Repeat the same POST.
- Assert AgentHub is not called a second time.
- Assert response has `idempotentReplay: true` and returns the stored receipt.

- [x] **Step 3: Add non-member rejection test**

- POST with an actor not in the run channel.
- Assert `403`.
- Assert AgentHub is not called.

- [x] **Step 4: Run focused test and confirm RED**

```bash
cd apps/cognitive-os
npm test -- server/backendService.test.ts -t "AgentHub HITL"
```

Expected: FAIL because there is no HITL passback endpoint yet.

## Task 2: HITL Helper

- [x] **Step 1: Add helper file**

Create `agentHubHitlPassback.ts` with:

- `AgentHubHitlDecision = "approve" | "reject"`.
- `parseAgentHubHitlDecisionBody`.
- `buildAgentHubHumanInputRequest`.
- `buildAgentHubHitlPassbackAuditEvent`.
- `applyAgentHubHitlPassbackToRun`.

- [x] **Step 2: Preserve runtime boundary**

`applyAgentHubHitlPassbackToRun` may update `approvalStatus`, append input refs, and retain `status: "blocked"`.

## Task 3: Backend Endpoint

- [x] **Step 1: Resolve run and channel**

Resolve workspace by route or execution id, load agent runtime snapshot, find the run via `agenthub-execution:{executionId}`, then find its channel.

- [x] **Step 2: Enforce membership/RBAC**

In enterprise mode, require `approval.decide`. In non-enterprise mode, require actor membership in the run channel.

- [x] **Step 3: Forward to AgentHub**

Call `POST {AGENTHUB_URL}/api/executions/:executionId/human-input` with service JWT and deterministic `Idempotency-Key`.

- [x] **Step 4: Persist local evidence**

Persist updated run and audit through `persistNexaosIntegrationResources`. Replays return the stored receipt and do not call AgentHub again.

## Task 4: Docs And Verification

- [x] **Step 1: Update contracts and productionization plan**

Mark SignalHub inbound HITL passback as implemented locally, while keeping live sandbox delivery as the remaining proof.

- [x] **Step 2: Focused verification**

```bash
cd apps/cognitive-os
npm test -- server/backendService.test.ts -t "AgentHub HITL"
git diff --check
```

- [x] **Step 3: Full verification**

```bash
cd apps/cognitive-os
npm run build
npm run lint
npm test
```

- [x] **Step 4: Commit, merge, verify main, push**

```bash
git add apps/cognitive-os/server/agentHubHitlPassback.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/apiContract.ts apps/cognitive-os/src/domain/types.ts docs/CONTRACT-SIGNALHUB.md docs/nexaos-integration-productionization-plan.md docs/superpowers/plans/2026-06-19-agenthub-hitl-passback.md
git commit -m "feat: pass AgentHub HITL decisions back"
git checkout main
git pull --ff-only
git merge --no-ff codex/agenthub-hitl-passback -m "Merge AgentHub HITL passback"
cd apps/cognitive-os
npm test
npm run build
npm run lint
cd ../..
git push origin main
git branch -d codex/agenthub-hitl-passback
```

Expected: `main...origin/main` clean after push.
