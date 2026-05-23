# Innovation Platform Product Modules Implementation Plan

> For agentic workers: this plan converts the AI-native innovation platform product design into executable development batches. Use TDD for code changes and keep docs updated as implementation decisions change.

## Goal

Turn Cognitive OS from a channel-first prototype into an AI-native innovation operating system with signal intake, opportunity radar, richer Idea validation, knowledge-platform interaction, project initiation, and learning-loop observability.

## Current Baseline

Already implemented:

- Channel-first IM workspace with members, AI roles, invitations, channel management and archival.
- Daily insight, knowledge packets, Idea candidates and Idea detail workspace.
- Project package, handoff, connector jobs, work orders and post-launch review.
- Backend service, normalized resources, resource mutation batches and operations panel.
- Workflow outbox, retries, dead-letter, worker runs and connector observability.

## Product Design Docs

Source specs:

```text
docs/cognitive-os-innovation-platform-product-design.md
docs/cognitive-os-knowledge-platform-integration.md
docs/product-modules/01-signal-intake.md
docs/product-modules/02-sensemaking-daily-diff.md
docs/product-modules/03-opportunity-radar.md
docs/product-modules/04-idea-incubation.md
docs/product-modules/05-validation-lab.md
docs/product-modules/06-project-initiation-gateway.md
docs/product-modules/07-learning-loop-review.md
docs/product-modules/08-agent-roles-orchestration.md
docs/product-modules/09-governance-observability.md
```

## Batch 1: Signal and Opportunity Domain Spine

Priority: P0

Goal: introduce `Signal` and `Opportunity` as first-class objects before Idea.

Changes:

- Add domain types for `Signal`, `Opportunity`, `HypothesisRecord`, `EvidenceGraph` references and `KnowledgeInteractionRecord`.
- Add mock snapshot fields and normalization defaults.
- Add selectors to derive candidate signals from channel messages, external scanner results and knowledge callbacks.
- Add tests for dedupe, merge, promote-to-opportunity and permission-safe summaries.

Acceptance:

- A channel message or external scanner result can become a Signal.
- Multiple Signals can be grouped into one Opportunity.
- Opportunity retains source refs, evidence refs, channel refs and ontology refs.

## Batch 2: Opportunity Radar UI

Priority: P0

Goal: add an organization-level Opportunity Radar.

Changes:

- Add a primary navigation entry for Opportunity Radar.
- Add list, filters, heat/evidence badges and detail panel.
- Add actions: assign owner, request AI research, create Idea, dismiss, archive.
- Persist Opportunity state through resources in backend mode.

Acceptance:

- User can view opportunities across joined/followed/all channel scopes.
- User can create an Idea from an Opportunity.
- Dismissed or archived opportunities leave audit events.

## Batch 3: Idea Evidence and Hypothesis Upgrade

Priority: P0

Goal: upgrade Idea detail from summary-first to evidence-and-hypothesis-first.

Changes:

- Add hypothesis ledger model and EvidenceGraph view model.
- Add Idea maturity dimensions: evidence strength, problem clarity, knowledge support, counter-evidence coverage, experiment feasibility and business value.
- Add UI for evidence, counter-evidence, hypothesis status and member reactions.

Acceptance:

- Idea page explains why the maturity score changed.
- Users can add or mark hypotheses and counter-evidence.
- AI recommendations cite evidence and uncertainty.

## Batch 4: Knowledge Platform Mock Contract

Priority: P1

Goal: create the bidirectional contract with the external knowledge/ontology platform.

Changes:

- Add client interfaces for `searchKnowledgeContext`, `resolveOntologyRefs`, `detectKnowledgeGaps`, `recommendReusablePatterns`, `syncKnowledgeIntake`.
- Add inbound callback handlers for `knowledgeUpdated`, `similarCaseFound`, `ontologyConflictDetected`, `knowledgeGapConfirmed`, `patternRecommended`.
- Add `KnowledgeInteractionRecord` and operations panel projection.
- Add mocked local implementation for development.

Acceptance:

- Idea and Opportunity pages can show knowledge refs, ontology refs and knowledge gaps.
- Knowledge callbacks generate Signals, blockers or recommended actions without directly mutating final business state.
- Interactions are visible in operations/audit views.

## Batch 5: Validation Lab

Priority: P1

Goal: replace flat AI research output with structured validation dossiers.

Changes:

- Add `ValidationDossier` and `ExperimentCard`.
- Build structured sections: facts, evidence-backed claims, AI inferences, open questions, counter-evidence, risks and recommendation.
- Add UI to generate, review and complete a validation dossier.

Acceptance:

- Dossier clearly separates facts, evidence-backed claims, AI inference and unknowns.
- Human confirmation is required before a dossier advances Idea state.
- Experiment cards can be created from unsupported hypotheses.

## Batch 6: Project Initiation Enhancement

Priority: P1

Goal: make project initiation explicitly use opportunity, evidence, hypotheses and knowledge refs.

Changes:

- Extend project package generation to include Opportunity refs, hypothesis ledger, evidence graph and decision log.
- Update quality gate to block on missing evidence, missing hypotheses or knowledge-platform conflict.
- Update connector payload mapping for project pages.

Acceptance:

- Project package traceability shows Signal -> Opportunity -> Idea -> Evidence -> Hypotheses.
- Project pages in Plane/Jira/Feishu include knowledge refs and assumptions.

Implementation status:

- [x] `ProjectInitiationPackage` now includes traceability, hypothesis ledger, evidence graph and decision log.
- [x] Quality gate now checks evidence refs, generated hypothesis ledger and knowledge-platform conflict blockers.
- [x] Project handoff pages and adapter payloads carry opportunity, signal, evidence, hypothesis, ontology and knowledge refs.
- [x] 立项包 UI 展示来源链路、假设台账、证据图规模和决策日志数量.

## Batch 7: Learning Loop Enhancement

Priority: P2

Goal: make post-launch review affect future opportunity and Idea scoring.

Changes:

- Connect review results to Opportunity and Idea records.
- Add failure pattern and reusable pattern outputs.
- Add knowledge-platform sync status and callback handling.

Acceptance:

- A completed review can produce new Signals or update related Opportunity confidence.
- Review learning package sync status is visible.

Implementation status:

- [x] `LearningLoopReview` now includes knowledge sync summary, failure patterns and reusable patterns.
- [x] Completed review impact can update Idea/Opportunity state and emit review-derived Signals.
- [x] 复盘学习 UI 展示知识同步状态、失败模式和可复用模式.

## Batch 8: Agent Role Orchestration and Trace

Priority: P2

Goal: make AI roles operationally distinct and observable.

Changes:

- Add role templates: opportunity observer, researcher, devil's advocate, ontology liaison, facilitator, project translator and review coach.
- Add AgentTrace projection beyond current AgentRuntimeRun.
- Add role-level policy and handoff metadata.

Acceptance:

- AI role actions show trigger, input refs, tool calls, output refs, risk and approval status.
- High-risk agent actions enter governance approval.

Implementation status:

- [x] Added seven default AI role templates with mode, risk boundary, allowed task kinds and handoff targets.
- [x] Added `AgentTraceProjection` that derives tool calls, policies, approvals and next handoff action from runtime runs.
- [x] 后台运营 Agent Runtime 区域展示 AgentTrace、高风险、需审批、角色模板和下一步动作.

## Batch 9: Governance and Operations Expansion

Priority: P2

Goal: make operations panel cover the full innovation system.

Changes:

- Add operations sections for Signals, Opportunities, knowledge interactions and agent traces.
- Add unified failure signals across outbox, connector, scanner, knowledge platform and agent runtime.
- Add filters by owner role, severity, source object and retryability.

Acceptance:

- Operators can answer: what failed, who owns it, whether it can retry and what object is affected.
- Dead-letter and blocked items are actionable from the panel.

Implementation status:

- [x] Worker operations overview now includes innovation summaries for Signals, Opportunities, knowledge interactions and AgentTrace.
- [x] Unified failure signals include knowledge platform failures and high-heat restricted Signals needing human review.
- [x] 后台运营 UI 展示创新运营总览和相关处置信号.

## Verification per Batch

Minimum verification:

```text
npm test
npm run lint
npm run build
Playwright smoke for changed UI paths
```

For docs-only changes:

```text
git diff --check
rg key sections/docs paths
```
