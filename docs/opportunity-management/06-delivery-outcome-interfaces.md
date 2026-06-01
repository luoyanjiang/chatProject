# SignalHub Delivery And Outcome Interfaces Product Design

## 1. Goal

This part connects OntoCore decisions to DeliveryHub or external project handoff and outcome learning while respecting system ownership. SignalHub tracks why a handoff was requested, what source evidence was used, and what feedback returned. DeliveryHub or the external project system tracks execution truth.

## 2. Existing Foundation

Current repo already includes:

- Project Initiation Package.
- Project handoff payloads and connector jobs.
- Jira and generic project management adapter contracts.
- Project status callback intake.
- Production work orders, learning entries, post-launch review, workflow outbox, worker runs, and audit events.

P0 should add clearer OntoCore Opportunity and Decision linkage, not rebuild DeliveryHub or a project manager.

## 3. Interfaces

### 3.1 Project Handoff Interface

OntoCore Decision acceptance may allow SignalHub to create:

```text
ProjectInitiationPackage draft
ProjectHandoffPayload
ConnectorJob
WorkflowOutboxItem
AuditEvent
```

The handoff must include:

```text
ontocoreOpportunityId
ontocoreDecisionId
signalhubDecisionDraftId
businessCaseSummary
acceptedAssumptions
successMetricRefs
evidenceRefs
riskRefs
knowledgeProposalRefs
ontologyRefs as OntoCore refs
```

### 3.2 Delivery Intelligence Interface

Reads DeliveryHub or external project callbacks and maps them back to OntoCore Opportunity refs:

```text
External project status
Issue/cycle/milestone summary
Blockers
Scope change indicators
Status mismatch between channel and project
Delivery risk
```

This is a dashboard and alerting surface. It does not assign issues, change deadlines, or mutate DeliveryHub/project board state.

### 3.3 Outcome Tracking Interface

Tracks expected vs actual outcome:

```text
Expected outcome
Success metric
Baseline
Target
Current value
Measurement owner
Instrumentation gap
Decision revisit date
Outcome status
Follow-up recommendation
```

If metrics are missing, SignalHub creates a measurement gap action intent for OntoCore review. It does not own the metric system.

### 3.4 Learning Proposal Interface

After delivery and review:

```text
Retrospective summary
Learning entries
OntoCore KnowledgePR proposal
Memory observation proposal
Ontology update proposal
Eval case proposal
Template packaging proposal
```

OntoCore owns acceptance and canonical merge.

## 4. Screens

```text
Opportunity Delivery Summary
Project Handoff Receipts
Delivery Risk Alerts
Outcome Tracking
Decision Revisit Queue
Learning Proposal Queue
```

## 5. Acceptance Criteria

- Project package traceability includes OntoCore Opportunity and Decision refs.
- DeliveryHub or external project status callbacks update delivery summary for related Opportunity refs.
- Delivery risk alerts can be reviewed without editing the DeliveryHub/project board.
- Outcome tracking shows metric gaps and expected vs actual result.
- Learning proposals are sent to OntoCore as proposals, not local canonical writes.
