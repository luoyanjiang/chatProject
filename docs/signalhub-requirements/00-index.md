# SignalHub Module Requirements Index

## 1. Purpose

This folder is the product requirements baseline for `SignalHub`, the communication, signal discovery, and opportunity recognition surface in NexaOS.

SignalHub's larger product goal is to become the AI-native organizational context hub. It should connect scattered conversations, documents, Lists, scanner results, OntoCore refs, DeliveryHub callbacks, and external system records by topic, domain, opportunity, and workflow. Users should be able to use internal and external AI agents inside that shared context, evaluate and recommend agents through group interaction, and create personal agent workflows through a friendly SignalHub surface. Canonical agent management remains outside SignalHub.

It supersedes the older `docs/product-modules/*` docs for new planning. Older docs remain useful implementation history, but new product and engineering work should use this folder plus:

- [NexaOS Platform Boundary And Naming](../nexaos-platform-boundary-and-naming.md)
- [SignalHub Opportunity Discovery P0 Overview](../opportunity-management/00-overview-and-boundaries.md)
- [SignalHub Opportunity Discovery P0 Implementation Plan](../superpowers/plans/2026-06-01-opportunity-management-p0.md)
- [NexaOS Triad Integration Test Cases](../nexaos-triad-integration-test-cases.md)
- [Triad Deployment Script Prompt](../triad-deployment-script-prompt.md)

## 2. Module Map

| Module | Requirement Doc | Slack Reference Priority |
| --- | --- | --- |
| Workspace, channels, threads, tabs | [01 Workspace Channels](./01-workspace-channels.md) | High: channels, threads, tabs, channel templates |
| Channel tools: Canvas and Lists | [02 Channel Tools Canvas Lists](./02-channel-tools-canvas-lists.md) | High: Slack Canvas, Lists, tabs, templates |
| Realtime huddles, clips, meeting capture | [03 Huddles Clips Meeting Capture](./03-huddles-clips-meeting-capture.md) | High: Slack Huddles, clips, AI huddle notes |
| AI coworkers and sensemaking | [04 AI Coworkers Sensemaking](./04-ai-coworkers-sensemaking.md) | High: Slack AI summaries, recaps, search answers, source citations |
| Signal Radar and review | [05 Signal Radar Review](./05-signal-radar-review.md) | Medium: Slack message actions, Lists triage, Workflow Builder |
| Opportunity Hub workspace | [06 Opportunity Hub](./06-opportunity-hub.md) | Medium: Slack project channels, tabs, Lists, templates |
| Opportunity framing, argument, business case draft | [07 Opportunity Framing Argument](./07-opportunity-framing-argument.md) | Medium: Slack Canvas, Lists, Workflow Builder |
| Decision draft and OntoCore submission | [08 Decision Draft OntoCore](./08-decision-draft-ontocore.md) | Medium: Slack workflows, message/canvas/list auditability |
| Delivery and outcome feedback | [09 Delivery Outcome Feedback](./09-delivery-outcome-feedback.md) | Low to medium: Slack lists are lightweight tracking, not project truth |
| Governance, admin, observability | [10 Governance Admin Observability](./10-governance-admin-observability.md) | High: Slack channel management, tab permissions, retention, AI permissions |
| Integrations: scanner, OntoCore, DeliveryHub | [11 Integrations Scanner OntoCore DeliveryHub](./11-integrations-scanner-ontocore-deliveryhub.md) | Medium: Slack apps, Workflow Builder connector steps, Enterprise Search |
| Document product gaps and role agents | [12 Document Product Gap And Role Agents](./12-document-product-gap-and-role-agents.md) | High: Slack Canvas, Slack Lists, Notion docs, Lark Docs |
| Slack gap product plan and roadmap | [13 Slack Gap Product Plan](./13-slack-gap-product-plan.md) | High: Activity, search, threads, Lists, Canvas, Workflow Builder, Connect, governance |
| Top vendor GAP implementation plan | [2026-06-20 Top Vendor GAP Plan](../superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md) | High: Slack, Notion, Teams/Loop, Glean, Confluence implementation batches |

## 3. Slack Reference Baseline

These Slack docs are used as product-shape references, not as scope commitments:

- [Create a channel](https://slack.com/help/articles/201402297-Create-a-channel)
- [Use threads to organize discussions](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions)
- [Add and manage tabs in channels and direct messages](https://slack.com/help/articles/32562841868307-Add-and-manage-tabs-in-channels-and-direct-messages)
- [Use a canvas in Slack](https://slack.com/help/articles/203950418-Use-a-canvas-in-Slack)
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)
- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)
- [Guide to Slack AI features](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack)
- [Use huddles in Slack](https://slack.com/help/articles/4402059015315-Use-huddles-in-Slack)
- [Use AI to take huddle notes in Slack](https://slack.com/help/articles/31377193680019-Use-AI-to-take-huddle-notes-in-Slack)
- [Manage permissions for channel management tools](https://slack.com/help/articles/360052445454-Manage-permissions-for-channel-management-tools)
- [Customize data retention in Slack](https://slack.com/help/articles/203457187-Customize-data-retention-in-Slack)

## 4. System Boundary Reminder

SignalHub owns communication, discovery state, draft workspaces, source refs, review surfaces, handoff intent, receipts, callbacks, and learning proposal surfaces.

OntoCore owns ReviewedSignal, Opportunity, BusinessCase, Decision, ActionRequest, ontology, official knowledge, memory, policy, action governance, lineage, and semantic truth.

DeliveryHub or external systems own project, issue, cycle, assignment, due date, release, incident, execution comment, delivery status, and production feedback truth.

## 5. Cross-Module Requirements

- Every generated artifact must keep `sourceRefs`, `actor`, `createdAt`, permission scope, and audit event references.
- AI output must expose sources when it summarizes, answers, drafts, or recommends.
- Cross-channel reuse must be permission-filtered and manager-approved before raw evidence crosses boundaries.
- Slack-like tools are interaction surfaces. They must not blur the boundary between SignalHub drafts and OntoCore canonical records.
- Delivery surfaces are read/intent surfaces. They must not become issue assignment, sprint planning, release approval, or incident ownership systems.
- Context hub surfaces must connect records by topic, domain, opportunity, person, source, and workflow without claiming canonical ownership of external records.
- Agent usage surfaces must distinguish three layers: using an agent in SignalHub, collecting group feedback and recommendations in SignalHub, and managing canonical agent lifecycle outside SignalHub.
- Personal agent creation flows in SignalHub should produce governed agent/workflow proposals, not silently create production-grade agent runtime objects.
