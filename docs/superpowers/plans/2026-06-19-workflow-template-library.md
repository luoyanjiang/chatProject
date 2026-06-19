# Workflow Builder Template Library Spec

## Context

SignalHub Workflow Builder already supports manual trigger selection, step picking, AI generation, publish review, and local test-run recording. The next gap is a compact template entry point for common operational scenarios so users can start from a reviewed pattern without reading raw contracts or opening multiple panels.

No triad integration environment is available for this slice, so the template library must stay local to the builder draft state. It must not save, publish, call AgentHub, call OntoCore, or execute Slack/Jira actions.

## Interaction Principles

- Add one compact `模板库` action in the Workflow Builder topbar.
- Open a modal instead of adding another persistent page section.
- Use tabs to progressively disclose information:
  - `推荐`: scenario-first template choices.
  - `触发场景`: selected trigger and step shape.
  - `影响`: explicit local-only impact and external-call boundary.
- Applying a template only fills the current builder title, trigger, schedule, steps, step details, and source refs.
- Show a short builder-local status after applying. The user still decides whether to edit, save, test, or publish.

## Template Presets

1. `每日频道摘要`
   - Trigger: `按时间表`
   - Steps: `筛选频道消息`, `向频道发送消息`
   - Purpose: recurring channel summary with message variables.

2. `Webhook 审批入口`
   - Trigger: `Webhook 传入`
   - Steps: `解析 Webhook`, `负责人审批`, `向频道发送消息`
   - Purpose: external scanner or business system intake with human confirmation.

3. `List 变更提醒`
   - Trigger: `List 项更新`
   - Steps: `读取 List 项`, `向频道发送消息`
   - Purpose: compact notification pattern for list-backed operations.

## Implementation Plan

1. Add a focused UI test that opens the template library, inspects the tabs, applies a template, and proves no draft-save request was sent.
2. Add local template preset metadata and builder-state application logic in `SlackWorkflowBuilderWorkspace`.
3. Add the modal and topbar action using existing Workflow Builder modal and tab classes.
4. Run the focused Workflow Builder test, then build/lint/full test before merging.

## Acceptance Criteria

- `模板库` opens from the builder workspace.
- The modal exposes `推荐`, `触发场景`, and `影响` tabs.
- `应用模板` fills the builder with a selected preset and displays a concise applied status.
- Applying a template does not call the backend draft-save boundary.
