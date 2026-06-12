# Lightweight Agent Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a SignalHub-local lightweight Agent module for pre-Agent-Platform penetration tests.

**Architecture:** SignalHub owns only a temporary local Agent facade: configurable skills/prompts, permission-scoped context packs, and medium/long memory records. Runtime output still flows through existing `AgentRuntimeRun`, workflow, audit, and resource-mutation boundaries so it can later be replaced by the external Agent Platform.

**Tech Stack:** TypeScript, Vite/Vitest, existing `CognitiveOsSnapshot`, Node backend service.

---

### Task 1: Local Agent Domain Model

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Create: `apps/cognitive-os/src/domain/localAgents.ts`
- Test: `apps/cognitive-os/src/domain/localAgents.test.ts`

- [x] Write a failing domain test proving a configured local agent resolves prompt, skills, channel context, and medium/long memory.
- [x] Add `AgentSkillDefinition`, `AgentMemoryRecord`, and optional local prompt/skill/context/memory fields on `ManagedAgentDefinition`.
- [x] Add `agentSkills` and `agentMemories` to `CognitiveOsSnapshot`, normalization, backend resource projection, and native resource accessors.
- [x] Implement context and memory helpers in `localAgents.ts`.
- [x] Run `npm test -- src/domain/localAgents.test.ts`.

### Task 2: Runtime Integration

**Files:**
- Modify: `apps/cognitive-os/server/agentRuntime.ts`
- Test: `apps/cognitive-os/server/agentRuntime.test.ts`

- [x] Write a failing runtime test proving `discussion_intervention` uses configured prompt/skill/context/memory and writes medium/long memory records.
- [x] Thread the local Agent context into the existing deterministic runtime output.
- [x] Keep `AgentRuntimeRun` and audit output compatible with existing workflow tests.
- [x] Run `npm test -- server/agentRuntime.test.ts`.

### Task 3: Workflow Penetration Path

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `docs/cognitive-os-api-contract.md`
- Modify: `docs/contracts/channel-workflow-agent-orchestration-v1.md`

- [x] Extend the workflow Agent run test with a configured `agent-market-analyst` and assert prompt/skill/context/memory passes through.
- [x] Document the temporary local Agent facade and replacement boundary.
- [x] Run targeted tests, build, lint, `git diff --check`, then full `npm test`.
- [x] Commit the completed slice.
