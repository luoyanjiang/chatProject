# 08 Decision Draft And OntoCore Submission Requirements

## 1. Module Goal

Prepare decision drafts in SignalHub and submit them to OntoCore for policy checks, approvals, canonical Decision creation, and action governance.

## 2. Slack Reference

Slack Workflow Builder is the closest interaction reference:

- A workflow has triggers and steps.
- Users can start workflows from buttons, channel events, or forms.
- Workflows can connect to third-party services.

SignalHub should borrow this start/checkpoint/step mental model, but OntoCore owns final Decision and ActionRequest truth.

Relevant Slack docs:

- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)
- [Build a workflow: Create a workflow in Slack](https://slack.com/help/articles/17542172840595-Build-a-workflow--Create-a-workflow-in-Slack/)

## 3. Decision Draft Types

```text
approve_for_idea
run_experiment
request_more_research
watch
pause
reject
approve_project_initiation
```

## 4. Required Fields

```text
id
opportunityWorkspaceId
ontocoreOpportunityId
ontocoreDecisionId
decisionType
title
approvedOption
rejectedOptions
evidenceRefs
assumptionRefs
riskLevel
approverMemberIds
decisionOwnerMemberId
expectedOutcome
successMetricRefs
revisitDate
sourceRefs
status
ontocoreSyncReceiptId
createdAt
updatedAt
```

## 5. Main Screens

### 5.1 Decision Draft Composer

Shows:

```text
decision question
recommended decision
approved option
rejected options
evidence summary
assumptions accepted
risks accepted
expected outcome
revisit date
approvers
policy preview
```

### 5.2 Submission Panel

Shows:

```text
readiness blockers
risk level
required approvers
OntoCore policy status
potential downstream effects
idempotency key
sync receipt
```

### 5.3 Decision Timeline

Shows:

```text
draft revisions
submission attempts
OntoCore accepted/rejected receipts
superseded drafts
revisit reminders
outcome updates
```

## 6. Workflow

```text
BusinessCase draft ready
-> create SignalHubDecisionDraft
-> human review
-> submit to OntoCore
-> OntoCore policy / approval / canonical Decision
-> receipt returns to SignalHub
-> allowed next action becomes Idea, validation, watch, or handoff intent
```

## 7. Boundary Rules

- SignalHub can draft and submit.
- OntoCore decides, approves, records, and governs.
- DeliveryHub executes only after approved action or handoff.
- Rejection by OntoCore must not be hidden; it becomes a visible blocker.
- Retrying a submission must be idempotent.

## 8. Acceptance Criteria

- User can draft a decision from an Opportunity workspace.
- Draft cannot submit if BusinessCase readiness is blocked.
- Submission creates or replays an OntoCore sync receipt.
- Accepted receipt can unlock Idea creation, validation action, or project package draft.
- SignalHub does not create a canonical Decision locally.
