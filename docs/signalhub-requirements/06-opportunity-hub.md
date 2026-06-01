# 06 Opportunity Hub Requirements

## 1. Module Goal

Expose OntoCore Opportunity refs as SignalHub workspaces where teams can frame, discuss, draft, and prepare decisions before ideas, validation work, or delivery handoff.

## 2. Slack Reference

Slack does not own an Opportunity object. The closest references are:

- Project/topic channels.
- Channel templates that bundle Canvas, Lists, and workflows.
- Tabs that expose the relevant tools in the channel header.
- Lists for lightweight tracking and views.

Relevant Slack docs:

- [Guide to Slack channel templates](https://slack.com/help/articles/33223290843667-Guide-to-Slack-channel-templates)
- [Add and manage tabs in channels and direct messages](https://slack.com/help/articles/32562841868307-Add-and-manage-tabs-in-channels-and-direct-messages)
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)

## 3. Workspace Principle

An Opportunity workspace is a SignalHub projection, not the canonical Opportunity.

```text
OntoCore Opportunity = semantic truth
SignalHub Opportunity workspace = collaboration and drafting surface
```

## 4. Main Screens

### 4.1 Opportunity Hub Board

Groups:

```text
Candidate
Framing
Arguing
Decision Draft
Submitted to OntoCore
Accepted by OntoCore
Watching
Dismissed
```

Columns or card fields:

```text
title
source signal count
source channels
heat
evidence strength
business impact
risk
workspace owner
OntoCore status
next checkpoint
updated time
```

### 4.2 Opportunity Workspace Detail

Sections:

```text
Overview
Source SignalCandidates
OntoCore refs
Canvas Draft
Argument Board
Business Case Draft
Decision Draft
Related Ideas
Delivery / Outcome Interfaces
Audit Trail
```

### 4.3 Source Evidence Drawer

Displays:

```text
message snippets if permitted
thread summaries
external scan metadata
meeting notes refs
OntoCore evidence refs
DeliveryHub callback refs
redaction reason
```

## 5. Key Interactions

```text
create workspace from OntoCore Opportunity
request OntoCore Opportunity creation from reviewed cluster
assign SignalHub workspace owner suggestion
link related channel / Canvas / List
request more evidence
open source discussion
start Canvas Draft
start Argument Board
create Decision Draft
create Idea candidate from accepted OntoCore Opportunity
dismiss workspace projection
```

## 6. AI Behavior

Allowed:

- Draft summary and problem statement.
- Suggest owner and reviewers.
- Identify missing evidence.
- Recommend related OntoCore refs.
- Recommend whether to watch, research, experiment, or prepare a decision draft.

Not allowed:

- Change OntoCore Opportunity status directly.
- Approve BusinessCase or Decision.
- Create DeliveryHub project tasks.
- Suppress contradictory evidence.

## 7. Data Objects

```text
OpportunityWorkspaceProjection
OpportunityCanvasDraftSection
OpportunityClaimDraft
OpportunityBusinessCaseDraft
SignalHubDecisionDraft
OntoCoreSyncReceipt
AuditEvent
```

## 8. Acceptance Criteria

- User can see all active Opportunity workspaces grouped by status.
- User can open a workspace and inspect source SignalCandidates.
- User can distinguish local workspace status from OntoCore Opportunity status.
- User can start Canvas Draft, Argument Board, and Decision Draft from the workspace.
- User can create an Idea candidate only from accepted OntoCore Opportunity or explicit human override.
