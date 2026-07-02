# Project Management P1 Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the P1 project-management loop by connecting project lifecycle events, AI agent task routing, and a compact P1 governance overview in the project management channel.

**Architecture:** Keep P1 as derived read models over existing project proposals, priority items, tracking items, retrospective records, and P0 lifecycle/agent primitives. Add focused domain modules for lifecycle projection and agent queue planning, then render one compact overview strip in `ProjectPriorityWorkbench` without flattening project details.

**Tech Stack:** React + TypeScript, Vite, Vitest + Testing Library, existing SignalHub project-management domain models.

---

## Scope

### P1-1 Lifecycle Projection

Create a domain helper that converts project facts into lifecycle events and current states:

- submitted / under review / approved / rejected
- prioritized after priority rank or publish
- tracking when delivery facts exist
- retrospective / archived when learning facts exist

The helper must dedupe events through P0 idempotency keys and return stage counts plus an attention queue.

### P1-2 Project Management Agent Queue

Create a domain helper that turns lifecycle states and project gaps into AI-native work items:

- BRD review
- priority parameter suggestion
- tracking risk review
- retrospective synthesis

Each queue item must contain `ProjectManagementAgentInput`, source refs, expected human confirmation, and a compact reason.

### P1-3 Workbench P1 Overview

Render a compact `项目 P1 闭环` section in the project management overview:

- lifecycle stage counts
- top attention items
- Agent task queue
- selected task prompt preview

The section must be scenario-first and not expand every project detail.

## Verification

Run targeted tests first, then:

```bash
cd apps/cognitive-os
npm test
npm run build
npm run lint
```

Commit after all verification passes.
