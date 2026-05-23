# Resourceized Innovation Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the newly added Signal, Opportunity, Project Initiation, Learning Loop, AgentTrace and Operations models into command-driven, resource-visible, API-contract-aligned runtime behavior.

**Architecture:** Keep the frontend prototype as the compatibility shell, but move new business transitions into domain commands and generated read models. The backend resource catalog and API contract remain the source of truth for persistence boundaries, while UI views consume projections instead of ad hoc local state.

**Tech Stack:** TypeScript, React, Vitest, Vite, local mock API/resource API, command/outbox pattern.

---

## Files

- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
  - Add `applyLearningLoopImpact` command for review-derived Signals, Opportunity updates and Idea completion.
  - Add knowledge-conflict quality gate helper command if needed.
- Modify: `apps/cognitive-os/src/domain/workflowCommands.test.ts`
  - TDD coverage for learning impact command and idempotent signal insertion.
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
  - Add helper projections only when command/UI requires them.
- Modify: `apps/cognitive-os/src/domain/types.ts`
  - Add append-only `AgentTrace` audit target and generated resource projection fields only when needed.
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
  - Add `agent_traces` generated read-model catalog entry.
  - Add innovation operations capability contract endpoints.
- Modify: `apps/cognitive-os/src/domain/backendResources.test.ts`
  - Assert catalog contains `agent_traces` and the API contract references the resource.
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
  - Add table name/read typing for `agent_traces` if startup hydration or API contract needs it.
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
  - Keep `agent_traces` as generated projection, not mutable state, unless a backend read endpoint is added.
- Modify: `apps/cognitive-os/src/App.tsx`
  - Wire review impact command into the 复盘学习 page.
  - Add visible feedback for generated review Signals and affected Opportunity/Idea.
- Modify: `docs/product-modules/*.md`, `docs/cognitive-os-api-contract.md`, `docs/superpowers/plans/2026-05-23-innovation-platform-product-modules.md`
  - Keep product/API docs aligned with the implemented contract.

## Batch A: Learning Loop Impact Command

**Outcome:** Human can apply a completed review so the system creates new Signals, updates related Opportunity confidence, marks Idea completed and writes audit/outbox-safe state patches.

- [ ] **Step 1: Write failing command test**

Add to `apps/cognitive-os/src/domain/workflowCommands.test.ts`:

```ts
it('applies learning loop impact to idea, opportunity, and review-derived signals idempotently', () => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
  const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
  const opportunity = snapshot.opportunities.find((item) => item.relatedIdeaIds.includes(idea.id)) ?? snapshot.opportunities[0];
  const projectPackage = {
    ...buildProjectInitiationPackage(idea, { opportunity }),
    status: 'approved' as const,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const completedWorkOrders = buildProductionWorkOrders(pipeline)
    .filter((workOrder) => workOrder.linkedAssumptionIds.length > 0 || workOrder.successMetric)
    .map((workOrder) => {
      const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker');
      return transitionProductionWorkOrder(running.item, 'complete', 'ai-worker').item;
    });
  const syncedEntries = buildWorkOrderLearningEntries(completedWorkOrders).map((entry) => ({
    ...entry,
    syncStatus: 'synced' as const,
    syncedAt: new Date(0).toISOString(),
  }));
  const review = buildLearningLoopReview(projectPackage, pipeline, syncedEntries);

  const applied = applyLearningLoopImpact({
    actor: 'review-admin',
    idea,
    ideaRows: snapshot.ideas,
    opportunity,
    opportunityRows: snapshot.opportunities,
    review,
    signalRows: snapshot.signals,
  });
  const appliedAgain = applyLearningLoopImpact({
    actor: 'review-admin',
    idea: applied.patch.ideaRows.find((item) => item.id === idea.id)!,
    ideaRows: applied.patch.ideaRows,
    opportunity: applied.patch.opportunityRows.find((item) => item.id === opportunity.id)!,
    opportunityRows: applied.patch.opportunityRows,
    review,
    signalRows: applied.patch.signalRows,
  });

  expect(applied.patch.ideaRows.find((item) => item.id === idea.id)?.status).toBe('Completed');
  expect(applied.patch.opportunityRows.find((item) => item.id === opportunity.id)?.status).toBe('reviewing');
  expect(applied.patch.signalRows.filter((signal) => signal.sourceRef.id === review.id).length).toBeGreaterThan(0);
  expect(appliedAgain.patch.signalRows.filter((signal) => signal.sourceRef.id === review.id)).toHaveLength(
    applied.patch.signalRows.filter((signal) => signal.sourceRef.id === review.id).length,
  );
  expect(applied.auditEvent.action).toBe('learning.impact_applied');
  expect(applied.effects).toEqual([{ type: 'open_view', view: 'review' }]);
});
```

- [ ] **Step 2: Run red test**

Run: `npm test -- workflowCommands.test.ts`

Expected: FAIL because `applyLearningLoopImpact` and audit action are missing.

- [ ] **Step 3: Implement command**

In `workflowCommands.ts`, import `buildLearningLoopImpact`, `LearningLoopReview`, `Opportunity`, `Signal`, and add `applyLearningLoopImpact`. Use `upsertById` for Idea/Opportunity and an idempotent merge for generated Signals by `id`.

- [ ] **Step 4: Extend audit types**

In `types.ts`, add `learning.impact_applied` to `AuditEvent['action']` if the command needs it.

- [ ] **Step 5: Run green tests**

Run: `npm test -- workflowCommands.test.ts`.

- [ ] **Step 6: Wire UI**

In `App.tsx`, add a button in `ReviewView` named `应用复盘影响`, call the command, patch `ideaRows`, `opportunityRows`, `signalRows`, append audit/outbox, and show a short status note.

- [ ] **Step 7: Verify UI**

Run:

```text
npm test
npm run lint
npm run build
```

Then Playwright smoke: open Settings -> 复盘学习 or channel 复盘学习, click `应用复盘影响`, assert review-derived Signal count or status text appears.

- [ ] **Step 8: Commit**

Commit message: `Apply learning loop impact command`.

## Batch B: AgentTrace Generated Resource

**Outcome:** AgentTrace becomes a visible generated read model in backend resources and API contract, not only a UI projection.

- [ ] **Step 1: Write failing catalog tests**

Add tests in `apps/cognitive-os/src/domain/backendResources.test.ts` asserting:

```ts
expect(catalog.find((resource) => resource.key === 'agent_traces')).toMatchObject({
  aggregateRoot: 'AgentTrace',
  collectionName: 'agent_traces',
  writeModel: 'read_model',
});
expect(contract.find((item) => item.capability === 'agent-runtime')?.resources).toContain('agent_traces');
```

- [ ] **Step 2: Run red test**

Run: `npm test -- backendResources.test.ts`.

- [ ] **Step 3: Add resource projection**

In `backendResources.ts`, import `buildAgentTraceProjection` and add `agentTraces: AgentTrace[]` to `BackendResourceProjection`. Project from `snapshot.agentRuntimeRuns` and `snapshot.channelMembers`.

- [ ] **Step 4: Add catalog descriptor**

Add descriptor:

```ts
{
  key: 'agent_traces',
  aggregateRoot: 'AgentTrace',
  collectionName: 'agent_traces',
  parentKey: 'agent_runtime_runs',
  count: resources.agentTraces.length,
  endpoints: {
    list: '/api/workspaces/:workspaceId/resources/agent_traces',
    detail: '/api/workspaces/:workspaceId/resources/agent_traces/:traceId',
  },
  writeModel: 'read_model',
  persistenceNote: 'AgentTrace 由 AgentRuntimeRun 和频道 AI 角色投影生成，用于观察工具调用、审批策略和下一步交接。',
}
```

- [ ] **Step 5: Update API contract**

Add `agent_traces` to agent-runtime capability and endpoint list.

- [ ] **Step 6: Run green tests**

Run: `npm test -- backendResources.test.ts`.

- [ ] **Step 7: Commit**

Commit message: `Expose agent traces as backend read model`.

## Batch C: Knowledge Conflict Quality Gate

**Outcome:** Knowledge platform conflict records can block project initiation and explain the blocker in the Package view.

- [ ] **Step 1: Write failing selector test**

Add to `selectors.test.ts`: create a `KnowledgeInteractionRecord` with `status: 'failed'`, ontology conflict summary, and assert `evaluateProjectQualityGate(idea, { knowledgeConflictRefs: ['knowledge-interaction-conflict'] })` blocks with `知识库冲突已清理`.

- [ ] **Step 2: Add app projection**

In `App.tsx`, derive `activeKnowledgeConflictRefs` from `knowledgeInteractionRecords` matching active idea/opportunity ontology refs or failed/conflict summary, pass to `evaluateProjectQualityGate`.

- [ ] **Step 3: Display blocker evidence**

In Package view notice text or structured list, show conflict refs when present.

- [ ] **Step 4: Verify**

Run `npm test -- selectors.test.ts`, `npm run build`.

- [ ] **Step 5: Commit**

Commit message: `Block project packages on knowledge conflicts`.

## Batch D: Innovation Operations Drilldown

**Outcome:** Operations page lets admins answer what failed, who owns it, which object is affected, and whether it can retry across innovation objects.

- [ ] **Step 1: Write failing worker operations test**

Extend `workerOperations.test.ts` to assert `failureSignals` include `ownerRole` and `affectedObjectLabel` for knowledge failures and restricted Signals.

- [ ] **Step 2: Extend failure signal type**

Add `ownerRole`, `affectedObjectLabel`, `retryable` and `severity` to `WorkerOperationsFailureSignal`.

- [ ] **Step 3: Update UI**

In `ConnectorJobsView`, show source, severity, owner, affected object and retryability in the failure list.

- [ ] **Step 4: Verify and commit**

Run `npm test -- workerOperations.test.ts`, full build, and commit `Add innovation operations drilldown`.

## Batch E: API Contract Snapshot Docs

**Outcome:** `docs/cognitive-os-api-contract.md` reflects generated resources, agent traces, learning impact command and innovation operations endpoints.

- [ ] **Step 1: Locate generator/source**

Inspect `server/apiContract.ts`, `apps/cognitive-os/src/domain/backendResources.ts`, and existing docs.

- [ ] **Step 2: Update contract docs**

Add:

```text
POST /api/workspaces/:workspaceId/commands/learning-impact
GET  /api/workspaces/:workspaceId/resources/agent_traces
GET  /api/workspaces/:workspaceId/operations/innovation
```

- [ ] **Step 3: Verify docs**

Run `rg "learning-impact|agent_traces|operations/innovation" docs apps/cognitive-os/src/domain`.

- [ ] **Step 4: Commit**

Commit message: `Document resourceized innovation loop API`.

## Batch F: Overnight Hardening Pass

**Outcome:** Run a broad verification suite, capture screenshots, and leave a morning handoff.

- [ ] **Step 1: Run verification**

Run:

```text
npm test
npm run lint
npm run build
git diff --check
```

- [ ] **Step 2: Browser smoke**

Use Playwright against `http://127.0.0.1:4173/`:

- Channel -> 立项包: traceability visible.
- Channel -> 复盘学习: learning impact visible.
- Settings -> 打开后台运营: innovation operations and AgentTrace visible.

- [ ] **Step 3: Morning handoff doc**

Append a concise section to this plan with completed commits, test results and remaining risks.

- [ ] **Step 4: Final commit if docs changed**

Commit message: `Add overnight implementation handoff`.

## Self-Review

Spec coverage:

- Project initiation traceability is already implemented; this plan persists and operationalizes it.
- Learning loop now has pure impact projection; Batch A turns it into a command/UI action.
- AgentTrace exists as projection; Batch B makes it a backend read model.
- Knowledge conflict blocking is supported by parameter; Batch C wires real records to the gate.
- Operations summary exists; Batch D adds operator drilldown fields.
- API docs remain aligned through Batch E.

Placeholder scan:

- No TBD or unresolved placeholder tasks remain.

Type consistency:

- Commands follow existing `WorkflowCommandResult<Patch>`.
- Views use existing `WorkflowOpenView`.
- Resources use existing `BackendResourceDescriptor` and `BackendApiCapabilityContract`.
