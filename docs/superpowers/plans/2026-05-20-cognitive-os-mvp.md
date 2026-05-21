# Cognitive OS MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local, runnable frontend MVP for the AI 原生组织认知操作台.

**Architecture:** Use a React + Vite app under `apps/cognitive-os`. Keep domain models, seed data, and pure selectors separate from UI components so future AI, knowledge-base, and project-management integrations can replace seed data without rewriting the interface.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, vanilla CSS, lucide-react.

---

### Task 1: Scaffold App And Test Runtime

**Files:**
- Create: `apps/cognitive-os/package.json`
- Create: `apps/cognitive-os/src/`
- Create: `apps/cognitive-os/vite.config.ts`

- [ ] Create a React + TypeScript Vite app in `apps/cognitive-os`.
- [ ] Install runtime and test dependencies.
- [ ] Add `test`, `build`, and `dev` scripts.
- [ ] Run the initial test command and build command.

### Task 2: Domain Model And Selectors

**Files:**
- Create: `apps/cognitive-os/src/domain/types.ts`
- Create: `apps/cognitive-os/src/domain/sampleData.ts`
- Create: `apps/cognitive-os/src/domain/selectors.ts`
- Create: `apps/cognitive-os/src/domain/selectors.test.ts`

- [ ] Write failing tests for readiness scoring, action filtering, and project package generation.
- [ ] Implement the minimal domain model and selector functions.
- [ ] Run tests and verify they pass.

### Task 3: App Shell And Core Views

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `apps/cognitive-os/src/main.tsx`

- [ ] Build a product dashboard with navigation for Channels, Daily Diff, Topic Radar, Action Queue, Idea Center, and Project Package.
- [ ] Use static sample data from the domain layer.
- [ ] Ensure primary controls update local UI state.

### Task 4: Rendered Verification

**Files:**
- Modify as needed based on rendered QA.

- [ ] Start the dev server.
- [ ] Verify the app loads without console errors.
- [ ] Verify at least one interaction in each core view.
- [ ] Verify responsive behavior at desktop and mobile widths.
- [ ] Run tests and production build.

### Out Of Scope For MVP

- Real authentication and authorization.
- Real AI agent calls.
- Real knowledge-base API.
- Real project-management API.
- External intelligence service.
- Multi-tenant deployment.
