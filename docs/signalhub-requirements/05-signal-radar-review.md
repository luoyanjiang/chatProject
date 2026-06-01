# 05 Signal Radar And Review Requirements

## 1. Module Goal

Turn noisy inputs into governed SignalCandidates that can be reviewed, merged, dismissed, or submitted to OntoCore as ReviewedSignals and Opportunity links.

## 2. Slack Reference

Slack does not have a direct Signal Radar product. The closest references are:

- Message actions such as adding a message to a list.
- Lists for request triage.
- Workflow Builder for structured intake forms and automation.
- AI summaries/search answers with sources.

Relevant Slack docs:

- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)
- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)
- [Guide to Slack AI features](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack)

## 3. Inputs

```text
ChannelMessage
ChannelThread
SharedPost
CanvasBlock
ListItem
ExternalScannerResult
OntoCoreCallback
DeliveryHubCallback
BusinessMetricAlert
MeetingNotesCanvas
ManualMark
```

## 4. Main Screens

### 4.1 Signal Stream

Fields:

```text
title
summary
source type
source channel
confidence
heat
sensitivity
review status
recommended action
reviewer
created time
source refs
OntoCore sync status
```

Actions:

```text
review
dismiss
merge
add to list
request evidence
submit to OntoCore
open source
restrict cross-channel visibility
```

### 4.2 Cluster Review

AI can group related SignalCandidates. Cluster is a proposal only.

Required cluster fields:

```text
suggested title
why grouped
signal candidate ids
source channels
permission state
duplicate risk
suggested OntoCore Opportunity title
status
```

### 4.3 Noise Queue

Dismissed items stay queryable for audit and model improvement.

Dismiss reasons:

```text
duplicate
not_actionable
insufficient_evidence
wrong_channel
policy_restricted
already_handled
```

## 5. Review Flow

```text
T0 source event
-> T1 SignalCandidate
-> human review
-> dismiss / merge / request evidence / submit to OntoCore
-> OntoCoreSyncReceipt
-> T2 ReviewedSignal when accepted
```

Rules:

- AI may create SignalCandidate proposals.
- Human reviewer confirms before OntoCore submission.
- Submission is idempotent.
- Rejected OntoCore submissions remain visible with reason.

## 6. Permissions

- Same-channel users can inspect permitted source snippets.
- Cross-channel users see summaries unless source and target managers approve raw evidence sharing.
- Restricted sources cannot appear in organization-wide radar except as redacted counts or summaries.
- Every review action writes audit.

## 7. Data Objects

```text
SignalCandidate
SignalCandidateReviewState
SignalClusterSuggestion
OntoCoreSyncReceipt
AuditEvent
ActionItem intent
```

## 8. Acceptance Criteria

- User can review, dismiss, merge, and submit SignalCandidates.
- User can choose which list receives a message-derived item.
- Cluster review preserves all source refs.
- Permission-restricted evidence is summarized, not leaked.
- OntoCore accepted/rejected receipt is visible.
- No raw SignalCandidate becomes canonical Opportunity without OntoCore acceptance.
