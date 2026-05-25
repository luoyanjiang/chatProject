# Agent Artifact Project Traceability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Carry accepted Agent research artifact provenance from Idea evidence into project initiation packages, handoff documents, and project-management adapter payloads.

**Architecture:** Treat `ev-agent-artifact-${artifactId}` as the accepted artifact evidence marker and derive `agentResearchArtifactIds` from package traceability. Project package, handoff document/work item traceability, and adapter custom fields expose the derived ids so downstream project systems and review workflows can preserve the AI research origin.

**Tech Stack:** TypeScript, Vitest, domain selectors.

---

### Task 1: Project Package Traceability

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Test: `apps/cognitive-os/src/domain/selectors.test.ts`

- [x] **Step 1: Write failing package traceability test**

Add a test under `describe('buildProjectInitiationPackage')` that creates an Idea containing evidence id `ev-agent-artifact-research-artifact-market`, builds a project package, and asserts:

```ts
expect(projectPackage.traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
expect(projectPackage.evidenceGraph.nodeRefs).toContain('agent_research_artifact:research-artifact-market');
```

- [x] **Step 2: Run focused selector test**

Run:

```bash
npm test -- src/domain/selectors.test.ts
```

Expected: FAIL because `agentResearchArtifactIds` and graph artifact nodes are not derived yet.

- [x] **Step 3: Add derived traceability field**

Add optional `agentResearchArtifactIds?: string[]` to `ProjectInitiationTraceability`, derive ids from evidence refs that start with `ev-agent-artifact-`, and include `agent_research_artifact:*` nodes in the project evidence graph.

- [x] **Step 4: Re-run focused selector test**

Run:

```bash
npm test -- src/domain/selectors.test.ts
```

Expected: PASS.

### Task 2: Handoff And Adapter Propagation

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Test: `apps/cognitive-os/src/domain/selectors.test.ts`

- [x] **Step 1: Write failing handoff/adapter test**

Add a test that builds an approved project package with accepted Agent artifact evidence, then builds the production pipeline, handoff payload, and Plane adapter payload. Assert:

```ts
expect(handoff.documents[0].traceability.agentResearchArtifactIds).toEqual(['research-artifact-market']);
expect(adapterPayload.project.fields.agentResearchArtifactIds).toEqual(['research-artifact-market']);
```

- [x] **Step 2: Run focused selector test**

Run:

```bash
npm test -- src/domain/selectors.test.ts
```

Expected: FAIL until handoff and adapter payload copy the field.

- [x] **Step 3: Propagate field**

Add optional `agentResearchArtifactIds?: string[]` to handoff document/work item traceability and copy it from `projectPackage.traceability` into document traceability, work item traceability, and adapter project fields.

- [x] **Step 4: Re-run focused selector test**

Run:

```bash
npm test -- src/domain/selectors.test.ts
```

Expected: PASS.

### Task 3: Docs, Verification And Commit

**Files:**
- Modify: `docs/product-modules/06-project-initiation-gateway.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/superpowers/plans/2026-05-25-agent-artifact-project-traceability.md`

- [x] **Step 1: Update docs**

Document that accepted Agent research artifacts flow into project traceability, handoff pages, and adapter custom fields.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

Verified again after adding Agent artifact -> evidence graph links:

```bash
npm test
npm run lint
npm run build
```

- [x] **Step 3: Commit**

Commit message:

```bash
git commit -m "Carry agent artifact traceability into projects"
```
