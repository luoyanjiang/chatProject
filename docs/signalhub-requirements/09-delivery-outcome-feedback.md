# 09 Delivery And Outcome Feedback Requirements

## 1. Module Goal

Connect accepted OntoCore decisions to DeliveryHub or external project systems, then bring delivery status, release, outcome, and retrospective feedback back into SignalHub as context for learning and future signals.

## 2. Slack Reference

Slack Lists can help track lightweight tasks, but Slack’s own guidance says dedicated project management software may still be necessary for complex reporting and analytics. SignalHub should follow the same boundary: show handoff context and feedback, but do not become DeliveryHub.

Relevant Slack docs:

- [Discover ways to use lists in Slack](https://slack.com/help/articles/29269916669331-Discover-ways-to-use-lists-in-Slack)
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)

## 3. Scope

SignalHub owns:

```text
handoff intent
project package draft
connector request
handoff receipt
status callback intake view
delivery summary projection
outcome review workspace
learning proposal
```

DeliveryHub or external systems own:

```text
project
issue
cycle
module
milestone
task
assignee
due date
release
incident
execution comments
delivery status
```

## 4. Handoff Interface

Required handoff fields:

```text
ontocoreOpportunityId
ontocoreDecisionId
signalhubDecisionDraftId
businessCaseDraftId
businessCaseSummary
acceptedAssumptions
successMetricRefs
evidenceRefs
riskRefs
knowledgeProposalRefs
ontologyRefs
targetSystem
idempotencyKey
```

## 5. Delivery Summary

Display:

```text
external project id
external project status
issue/cycle/milestone summary
blockers
scope changes
status mismatch between channel and project
delivery risk
last callback time
next expected callback
receipt history
```

Do not display edit controls for issue assignment, sprint planning, due date mutation, release approval, or incident ownership.

## 6. Outcome Tracking

Fields:

```text
expected outcome
success metric
baseline
target
current value
measurement owner
instrumentation gap
decision revisit date
outcome status
follow-up recommendation
```

If metrics are missing, create a measurement-gap action intent for OntoCore review.

## 7. Learning Proposal

Outputs:

```text
retrospective summary
learning entries
KnowledgePR proposal
MemoryObservation proposal
Ontology update proposal
eval case proposal
template proposal
new SignalCandidate
```

OntoCore owns acceptance and canonical merge.

## 8. Acceptance Criteria

- Project package traceability includes OntoCore Opportunity and Decision refs.
- External callbacks update delivery summary projection.
- Delivery risk alerts can be reviewed without editing DeliveryHub/project board state.
- Outcome tracking shows expected vs actual result.
- Missing metrics create reviewable action intents.
- Learning proposals are sent to OntoCore as proposals.
