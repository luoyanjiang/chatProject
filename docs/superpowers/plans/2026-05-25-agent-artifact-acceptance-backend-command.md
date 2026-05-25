# Agent Artifact Acceptance Backend Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Promote Agent research artifact acceptance from a local workflow command to a backend command with resource persistence and backend-mode UI routing.

**Architecture:** Reuse the existing `CognitiveOsBackendWorkflowCommand` transport and backend service command pattern. The backend endpoint will load the workspace snapshot/resources, call `applyAgentResearchArtifactAcceptance`, persist the updated `IdeaRecord` and `AuditEvent` through a normalized resource mutation batch, and return the standard workflow command response.

**Tech Stack:** TypeScript, React, Vitest, Vite, backend service command handlers, normalized resource repository.

---

### Task 1: Backend API Client Route

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [x] **Step 1: Write the failing API routing test**

Add a test that calls:

```ts
await commandApi.runCommand({
  type: 'agent_research_artifact_acceptance',
  actor: '产品负责人',
  artifact,
  ideaId: 'idea-roi',
  runId: 'agent-run-research-playbook-task-market',
});
```

Expect a POST to:

```text
/api/workspaces/ws-agent-artifact/commands/agent-research-artifact-acceptance
```

with body `{ ideaId, runId, artifact, actor }`.

- [x] **Step 2: Run focused API test**

Run:

```bash
npm test -- src/domain/backendApi.test.ts
```

Expected: FAIL because the command type and endpoint are missing.

- [x] **Step 3: Add command type, path and body**

Extend `CognitiveOsBackendWorkflowCommand` with:

```ts
{
  type: 'agent_research_artifact_acceptance';
  ideaId: string;
  runId: string;
  artifact: AgentRuntimeResearchArtifact;
  actor?: string;
}
```

Add endpoint mapping `agent-research-artifact-acceptance` and body serialization.

- [x] **Step 4: Re-run focused API test**

Run:

```bash
npm test -- src/domain/backendApi.test.ts
```

Expected: PASS.

### Task 2: Backend Service Command And Resource Persistence

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/apiContract.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`
- Test: `apps/cognitive-os/server/apiContract.test.ts`

- [x] **Step 1: Write failing backend service resource test**

Add a backend service test that posts to:

```text
/api/workspaces/ws-agent-artifact-resource/commands/agent-research-artifact-acceptance
```

with `{ actor, ideaId, runId, artifact }`. Assert:

- response `200`
- payload snapshot idea contains `ev-agent-artifact-${artifact.id}`
- resource repository `ideas` contains the updated Idea
- resource repository `audit_events` contains `agent_research_artifact.accepted`
- resource mutation receipt status is `succeeded`
- legacy store snapshot remains unchanged when resource repository is configured

- [x] **Step 2: Run focused backend service test**

Run:

```bash
npm test -- server/backendService.test.ts
```

Expected: FAIL with 404/unsupported endpoint.

- [x] **Step 3: Add backend request validator**

Add a small `isAgentRuntimeResearchArtifact` guard that verifies `id`, `title`, `summary`, array fields and numeric `confidence`.

- [x] **Step 4: Add persistence helper**

Add `persistAgentResearchArtifactAcceptanceResources` that upserts the updated idea and audit event, with idempotency key:

```text
resource-batch:agent-research-artifact-acceptance:${workspaceId}:${ideaId}:${artifact.id}
```

- [x] **Step 5: Add endpoint handler**

Route POST `/api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance`, load snapshot, find idea, call `applyAgentResearchArtifactAcceptance`, persist resources, and return standard command response.

- [x] **Step 6: Update API contract test and manifest**

Add `/api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance` to API contract endpoints.

- [x] **Step 7: Re-run focused backend tests**

Run:

```bash
npm test -- server/backendService.test.ts server/apiContract.test.ts
```

Expected: PASS.

### Task 3: Backend-Mode UI Routing

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Test: `apps/cognitive-os/src/App.ideaResearchPlaybook.test.tsx`

- [x] **Step 1: Write failing backend-mode UI test**

Add an App test that stubs `VITE_COGNITIVE_OS_API_BASE_URL`, clicks `采纳为判断材料`, and asserts fetch receives `/commands/agent-research-artifact-acceptance`.

- [x] **Step 2: Run focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: FAIL because the handler currently always applies the local command.

- [x] **Step 3: Route handler through backend command API**

In `handleAcceptAgentResearchArtifact`, if `cognitiveOsCommandApi` exists, call:

```ts
cognitiveOsCommandApi.runCommand({
  type: 'agent_research_artifact_acceptance',
  actor,
  artifact,
  ideaId: activeWorkflowIdea.id,
  runId,
})
```

Then `applySnapshotToState(response.snapshot)` and `applyWorkflowEffects(response.effects)`.

- [x] **Step 4: Re-run focused UI test**

Run:

```bash
npm test -- src/App.ideaResearchPlaybook.test.tsx
```

Expected: PASS.

### Task 4: Documentation, Verification And Commit

**Files:**
- Modify: `docs/cognitive-os-api-contract.md`
- Modify: `docs/cognitive-os-backend-service.md`
- Modify: `docs/product-modules/04-idea-incubation.md`

- [x] **Step 1: Update docs**

Document the backend command endpoint and resource mutation behavior.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 3: Browser smoke test**

Use Playwright to confirm the local UI acceptance still persists evidence/risk/audit after backend routing changes.

- [x] **Step 4: Commit**

Commit message:

```bash
git commit -m "Add backend command for agent artifact acceptance"
```
