# Delivery And Outcome Interfaces Product Design

## 1. Goal

This part connects Opportunity decisions to project handoff and outcome learning while respecting external system ownership. Cognitive OS tracks why a project was started and what outcome was expected. The project management system tracks execution truth.

## 2. Existing Foundation

Current repo already includes:

- Project Initiation Package.
- Project handoff payloads and connector jobs.
- Jira and generic project management adapter contracts.
- Project status callback intake.
- Production work orders, learning entries, post-launch review, workflow outbox, worker runs, and audit events.

P0 should add clearer Opportunity linkage, not rebuild a project manager.

## 3. Interfaces

### 3.1 Project Handoff Interface

Decision approval may create:

```text
ProjectInitiationPackage draft
ProjectHandoffPayload
ConnectorJob
WorkflowOutboxItem
AuditEvent
```

The handoff must include:

```text
opportunityId
decisionRecordId
businessCaseSummary
acceptedAssumptions
successMetricRefs
evidenceRefs
riskRefs
knowledgeProposalRefs
ontologyRefs as external refs
```

### 3.2 Delivery Intelligence Interface

Reads external project callbacks and maps them back to Opportunity:

```text
External project status
Issue/cycle/milestone summary
Blockers
Scope change indicators
Status mismatch between channel and project
Delivery risk
```

This is a dashboard and alerting surface. It does not assign issues, change deadlines, or mutate project board state.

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

If metrics are missing, Cognitive OS creates a measurement gap action. It does not own the metric system.

### 3.4 Learning Proposal Interface

After delivery and review:

```text
Retrospective summary
Learning entries
Knowledge PR proposal
Memory observation proposal
Ontology update proposal
Eval case proposal
Template packaging proposal
```

The external knowledge/ontology system owns acceptance and canonical merge.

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

- Project package traceability includes Opportunity and Decision refs.
- External project status callbacks update delivery summary for related Opportunity.
- Delivery risk alerts can be reviewed without editing the project board.
- Outcome tracking shows metric gaps and expected vs actual result.
- Learning proposals are sent to external knowledge/ontology systems as proposals, not local canonical writes.
