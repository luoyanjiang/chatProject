# Slack Parity Sandbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a repository-local Slack parity sandbox app that preserves the crawled Slack interaction reference without changing the current SignalHub app.

**Architecture:** Copy the validated `/Users/luowd/Documents/slacksrc` Next.js project into `apps/slack-parity-sandbox` as an isolated reference app. Keep dependencies, build output, and CSS separate from `apps/cognitive-os`, then document how to run and how later integration should map sandbox surfaces into SignalHub-owned components.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS v4, shadcn button primitive, lucide-react, TypeScript.

---

### Task 1: Copy The Sandbox Project

**Files:**
- Create: `apps/slack-parity-sandbox/**`
- Exclude: `node_modules`, `.next`, `tsconfig.tsbuildinfo`, `.DS_Store`

- [ ] **Step 1: Copy source**

Run:

```bash
mkdir -p apps/slack-parity-sandbox
rsync -a \
  --exclude node_modules \
  --exclude .next \
  --exclude tsconfig.tsbuildinfo \
  --exclude .DS_Store \
  /Users/luowd/Documents/slacksrc/ \
  apps/slack-parity-sandbox/
```

Expected: `apps/slack-parity-sandbox/package.json` and `apps/slack-parity-sandbox/src/components/slack/SlackApp.tsx` exist.

- [ ] **Step 2: Verify copied app builds**

Run:

```bash
cd apps/slack-parity-sandbox
npm ci
npm run typecheck
npm run lint
npm run build
```

Expected: install, typecheck, lint, and build pass. `npm ci` may report dependency audit warnings from the copied app; record them but do not mutate dependency versions in this task.

### Task 2: Document Sandbox Usage And Integration Boundary

**Files:**
- Create: `docs/superpowers/specs/2026-06-09-slack-parity-sandbox-design.md`

- [ ] **Step 1: Write the design doc**

Create a document that states:

- The sandbox is a reference app, not the SignalHub production UI.
- It exists to preserve Slack-specific interaction behavior before mapping it into SignalHub.
- Current run commands are `npm ci`, `npm run dev`, `npm run build` under `apps/slack-parity-sandbox`.
- Future integration should map Workflow Builder, Canvas, Lists, Huddles, Composer, search, and right-panel patterns into existing SignalHub state/actions instead of importing Slack state as canonical truth.

- [ ] **Step 2: Verify no app coupling was introduced**

Run:

```bash
git diff -- apps/cognitive-os/src
```

Expected: no changes in `apps/cognitive-os/src` for this sandbox-first commit.

### Task 3: Commit The Sandbox Baseline

**Files:**
- Commit all files created by Tasks 1 and 2.

- [ ] **Step 1: Check status**

Run:

```bash
git status --short
```

Expected: new sandbox app files and docs only.

- [ ] **Step 2: Commit**

Run:

```bash
git add apps/slack-parity-sandbox docs/superpowers/plans/2026-06-09-slack-parity-sandbox.md docs/superpowers/specs/2026-06-09-slack-parity-sandbox-design.md
git commit -m "Add Slack parity sandbox app"
```

Expected: commit succeeds on a `codex/` feature branch.

## Self-Review

- Spec coverage: The plan covers sandbox copy, local verification, boundary documentation, and baseline commit.
- Placeholder scan: No TBD/TODO placeholders remain.
- Type consistency: Paths and commands consistently refer to `apps/slack-parity-sandbox`.
