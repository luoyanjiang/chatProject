# Channel-First Navigation Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework Cognitive OS so channels are the main work context, while backend operations and settings are separate primary workspaces.

**Architecture:** Keep the existing React/Vite app and domain selectors, but change the navigation model so primary navigation is `频道 / 后台运营 / 设置`. Channel-local modules map to existing views: discussion and insight stay in the channel workspace, while Idea, package, handoff, review, and knowledge reuse current feature components with the selected channel as their scope.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Playwright.

---

### Task 1: Navigation Model

**Files:**
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Test: `apps/cognitive-os/src/domain/workspaceNavigation.test.ts`

- [ ] Write failing tests that assert primary navigation is only `频道 / 后台运营 / 设置`.
- [ ] Write failing tests that assert channel tabs are `讨论 / 每日洞察 / Idea 池 / 立项包 / 项目交接 / 复盘学习 / 知识资产 / 频道治理`.
- [ ] Implement primary workspace items, channel tab-to-view mapping, and view-to-primary resolution.

### Task 2: App Shell

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] Replace the global lifecycle sidebar with primary workspace buttons.
- [ ] Show channel list only inside the channel primary workspace.
- [ ] Render the channel module tabbar for every channel-local module.
- [ ] Route channel tabs to existing feature components without requiring hidden cross-module selected state.
- [ ] Add a channel-local idea picker above package, handoff, and review modules.

### Task 3: Verification

**Files:**
- No new production files.

- [ ] Run `npm test`.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Use Playwright against `http://127.0.0.1:4173/` to verify: choose a channel, open `立项包`, switch the idea there, then open `项目交接` and confirm the same channel-local idea is shown without returning to Idea 池.
