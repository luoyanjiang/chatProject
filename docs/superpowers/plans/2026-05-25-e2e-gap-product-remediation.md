# E2E Gap Product Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the three product friction points found in the full user journey test and document the external scanner/Agent worker boundary.

**Architecture:** Keep the change narrow: navigation behavior lives in `workspaceNavigation`, Opportunity-to-Idea semantic drafting lives in `opportunityRadar`, blocking AI event presentation is handled in `App.tsx`/`App.css`, and the external worker contract is documented in the existing integration docs. Tests are added at the domain/UI level before production edits.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library, Playwright for final browser verification.

---

### Task 1: Expose Production Work Orders As A First-Class Channel Module

**Files:**
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Write failing navigation test**

Add expectations that channel tabs include `生产工单`, map `workOrders` to a dedicated `workOrders` tab, and resolve that tab back to `workOrders`.

- [x] **Step 2: Run test and verify red**

Run: `cd apps/cognitive-os && npm test -- src/domain/workspaceNavigation.test.ts`

- [x] **Step 3: Implement navigation model**

Add `workOrders` to `ChannelWorkspaceTabKey`, `channelWorkspaceTabs`, `channelViewToTab`, and `channelTabIconByKey`.

- [x] **Step 4: Verify green**

Run the same test and then the App navigation-focused tests if affected.

### Task 2: Refine Signal/Opportunity Generated Idea Drafts

**Files:**
- Modify: `apps/cognitive-os/src/domain/opportunityRadar.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityRadar.test.ts`

- [x] **Step 1: Write failing Opportunity-to-Idea test**

Create an Opportunity whose title is a channel/message snippet with `「预算委员会 ROI 证明包」`; assert the generated Idea title is `预算委员会 ROI 证明包`, the summary is a decision-ready opportunity definition, and evidence/knowledge traceability remains intact.

- [x] **Step 2: Run test and verify red**

Run: `cd apps/cognitive-os && npm test -- src/domain/opportunityRadar.test.ts`

- [x] **Step 3: Implement semantic draft helpers**

Add small helper functions to extract quoted titles, strip channel prefixes, remove ellipsis noise, and build a concise Idea summary from Opportunity evidence/ontology/risk.

- [x] **Step 4: Verify green**

Run the same test.

### Task 3: Make AI Event Panel Non-Blocking

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Add: `apps/cognitive-os/src/App.aiEventToast.test.tsx`

- [x] **Step 1: Write failing UI test**

Seed an audit-triggered UI state, render `App`, assert the AI event appears as a toast button by default and the full `AI 专家同事` drawer is not visible until the user clicks the toast.

- [x] **Step 2: Run test and verify red**

Run: `cd apps/cognitive-os && npm test -- src/App.aiEventToast.test.tsx`

- [x] **Step 3: Implement toast-first presentation**

Render a compact non-blocking `.ai-event-toast` when an AI event is pending but the drawer is not explicitly opened. Only render `.ai-event-drawer` after clicking the toast/header AI event control. Keep close behavior intact.

- [x] **Step 4: Verify green**

Run the new test.

### Task 4: Document Worker/Scanner Boundary And Contract

**Files:**
- Modify: `docs/cognitive-os-knowledge-platform-integration.md`
- Modify: `docs/cognitive-os-api-contract.md`

- [x] **Step 1: Add contract section**

Document that external scanning remains a separately deployed service which posts scan digests and that Agent workers post `AgentRuntimeRun.researchArtifacts` back to Cognitive OS.

- [x] **Step 2: Add acceptance notes**

State that UI no longer relies on injected state once worker callbacks are implemented; research artifacts must pass quality gates before acceptance.

### Task 5: Final Verification

**Files:**
- No production file changes expected.

- [x] **Step 1: Run focused tests**

Run: `cd apps/cognitive-os && npm test -- src/domain/workspaceNavigation.test.ts src/domain/opportunityRadar.test.ts src/App.aiEventToast.test.tsx`

- [x] **Step 2: Build**

Run: `cd apps/cognitive-os && npm run build`

- [x] **Step 3: Browser smoke**

### Task 6: Close Runtime And Production Callback Gaps

**Files:**
- Modify: `apps/cognitive-os/server/agentRuntime.ts`
- Modify: `apps/cognitive-os/server/agentRuntime.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.ideaResearchRuntime.test.tsx`
- Add: `apps/cognitive-os/src/domain/localAgentResearchArtifacts.ts`
- Add: `apps/cognitive-os/src/App.projectStatusCallback.test.tsx`

- [x] **Step 1: Make local AI research materialize artifacts**

Local preview `AI 辅助调研` now persists an `AgentRuntimeRun.researchArtifacts` entry with findings, evidence refs, risk signals, next actions and confidence.

- [x] **Step 2: Align backend agent runtime**

Backend `idea_research` runtime now emits the same artifact contract so switching from local preview to backend mode does not change downstream behavior.

- [x] **Step 3: Add project status callback action**

Project handoff now exposes `接收上线回写` after a connector job succeeds, applies the shared project management callback command, updates work orders, and opens the review loop.

Use the local preview at `http://127.0.0.1:4173/` to verify the channel tabbar includes `生产工单`, AI event toast does not cover buttons, and Opportunity-generated Ideas use refined titles.
