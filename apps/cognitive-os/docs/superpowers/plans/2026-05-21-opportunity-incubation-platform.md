# Opportunity Incubation Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reframe Cognitive OS from a module dashboard into a channel-driven opportunity incubation, project handoff, and review learning loop.

**Architecture:** Keep the existing React/Vite single-page prototype and domain selector layer. First reshape navigation and labels, then introduce richer Idea lifecycle surfaces, channel daily insights, project handoff contracts, and post-launch review analysis.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, localStorage/backend snapshot model, Node backend service.

---

## Files

- Modify: `src/domain/workspaceNavigation.ts` for navigation model, labels, and workspace group semantics.
- Modify: `src/domain/workspaceNavigation.test.ts` for RED/GREEN coverage of the new product structure.
- Modify: `src/App.tsx` for sidebar, header copy, nav icons, and view composition.
- Modify: `src/App.css` only when layout needs to support the new structure.
- Later modify: `src/domain/types.ts`, `src/domain/selectors.ts`, `src/domain/sampleData.ts` for Idea detail, feedback, daily insight and analysis models.
- Later modify: `server/backendService.ts`, connector adapters, backend tests for Plane/Jira/Feishu handoff and回写.

## Task 1: Main Navigation And Channel IA

- [x] Write a failing `workspaceNavigation` test that expects the primary workflow nav to be `Idea 池`, `立项包`, `项目交接`, `复盘学习`, `后台运营`.
- [x] Write a failing test that expects channel tabs to use opportunity-incubation wording: `每日洞察`, `行动建议`, `知识素材`, `复盘学习`.
- [x] Update `workspaceNavigation.ts` to match the new labels and remove knowledge/output and production-work-order internals from the primary nav.
- [x] Update `App.tsx` sidebar section label to `机会生命周期`, header copy to emphasize opportunity incubation, and nav icons to include `review`.
- [x] Run `npm test -- src/domain/workspaceNavigation.test.ts`, then `npm test`, `npm run lint`, `npm run build`.
- [x] Browser-smoke the preview and verify the left nav and channel tab labels.

## Task 2: Idea Detail Workspace

- [x] Add an Idea lifecycle model covering `候选`, `已确认`, `调研中`, `可立项`, `已立项`, `已上线`, `复盘完成`.
- [x] Add Idea Owner, discussion thread, AI research status, feasibility score and next action fields.
- [x] Create an Idea detail layout with tabs: `概览`, `讨论`, `证据`, `AI 调研`, `立项包`, `项目交接`, `效果评估`, `复盘`.
- [x] Keep the existing Idea list as the cross-channel entry point, but make selection open the detail workspace.

## Task 3: Channel Daily Insight And Idea Feedback

- [x] Add a `ChannelDailyInsight` domain type with internal summary, external signals, changes, candidate ideas and recommended actions.
- [x] Render a channel `每日洞察` panel from current messages, diffs, topics and candidate ideas.
- [x] Add Idea candidate feedback reactions: `赞`, `踩`, `疑问`, `补充证据`, `请求调研`.
- [x] Feed reaction counts into Idea candidate confidence and priority display.

## Task 4: Production Handoff Contract

- [x] Extend connector payloads to support project, tasks, Pages docs, requirement docs, design docs and source traceability.
- [x] Add target-system terminology for Plane/Jira/Feishu while keeping Generic connector as the first adapter.
- [x] Show handoff status and external project/page links in the Idea detail workspace.

Implementation notes:

- `ProjectHandoffPayload` now includes three document assets: project brief page, requirement document and design document.
- Connector adapter payloads now map documents into target-system terminology, including Plane Page, Linear Project Document, Jira Page and Feishu cloud document.
- Connector receipts now track `externalDocumentIds` alongside project and item IDs.
- Idea detail `项目交接` now shows target system, handoff state, external project ID, document count and document-level external link placeholders.

## Task 5: Post-launch Analysis And Review

- [x] Add post-launch status回写 records from the production system.
- [x] Generate an analysis model from success metrics, ontology references, event tracking, database fields and SQL snippets.
- [x] Add a review session surface where members and AI agents participate.
- [x] Output review material as a knowledge-management intake package.

Implementation notes:

- Added production status records with external project ID, task completion, document completion and metric values.
- Added post-launch analysis models with ontology refs, event names, data tables, data fields and SQL snippets.
- Added review sessions with human and AI participants, agenda, decisions and knowledge intake package linkage.
- Idea detail `效果评估` and `复盘` now render the generated analysis and intake objects.
- The main `复盘学习` workspace now shows launch analysis and Knowledge OS intake readiness.

## Task 6: Operations And Governance Hardening

- [x] Move worker, connector, outbox, dead-letter and backend resource catalog under `后台运营`.
- [x] Keep high-risk approvals visible from the relevant business object and the operations view.
- [x] Add audit trace links from channel, Idea, handoff and review events.

Implementation notes:

- `后台运营` now includes backend worker cycles, connector jobs, workflow outbox, dead-letter, worker batch audit and backend API resource catalog.
- Worker operations overview now includes a governance summary with protected resources, approval-required count and recent audit traces.
- Audit traces expose actor, action, target type/id, summary and risk level so operators can follow automation side effects back to the originating decision.

## Task 7: External Information Source And Scanner Agent

- [x] Add channel-owned external information sources with type, URL, cadence, trust level, owner role, enabled status and tags.
- [x] Add deterministic scanner runs that turn source tags into AI-friendly external signals and candidate Idea titles.
- [x] Feed scanner digest into channel `每日洞察`, including source coverage, latest scan time, external signals and recommended admin confirmation actions.
- [x] Add backend resource boundaries for `external_information_sources` and `external_information_scan_runs`.

Implementation notes:

- External scanning stays inside this opportunity system as a channel-facing capability, while heavy crawling/ingestion can still be delegated to a separate crawler service later.
- The scanner output is intentionally not auto-promoted; it becomes reviewable external signals for channel admins and AI collaborators.
- Backend API contract now includes `external-scanner` resources and endpoints.

## Task 8: External Scanner Service Boundary

- [x] Split scanning execution from Cognitive OS by introducing `ExternalScannerJob` as the dispatch contract.
- [x] Add `ExternalScannerResultPacket` as the webhook result contract from the separately deployed scanner service.
- [x] Convert incoming result packets into append-only `external_information_scan_runs` inside Cognitive OS.
- [x] Add `external_scanner_jobs` to backend resource boundaries and API contract.
- [x] Update channel `每日洞察` to show that external signals come from External Scanner Service webhook results.

Implementation notes:

- Cognitive OS no longer models itself as the crawler. It creates scan jobs, stores governance metadata, receives result packets and lets channel admins decide whether signals enter daily insight / Idea flow.
- The local mock packet builder is only a demo fixture representing what the external service would send back.
- Real crawling, rendering, parsing, dedupe, retry and anti-bot handling belong in the independently deployed External Scanner Service.

## Verification

Each task follows RED/GREEN with Vitest or focused browser smoke coverage. Before completion, run:

```bash
npm test
npm run lint
npm run build
```
