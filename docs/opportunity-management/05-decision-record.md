# SignalHub Decision Draft Product Design

## 1. Goal

SignalHub Decision Draft prepares the human decision about an OntoCore Opportunity. It is the accountability preparation bridge between opportunity reasoning and downstream action, while the canonical `Decision` record belongs to OntoCore.

Current `/decision` writes a channel message, discussion, and Canvas block. P0 adds a first-class SignalHub decision draft surface so decisions are searchable, reviewable, source-linked, and ready to submit to OntoCore for policy checks, approvals, and canonical recording.

## 2. Decision Types

```text
approve_for_idea
run_experiment
request_more_research
watch
pause
reject
approve_project_initiation
```

`approve_project_initiation` does not create or manage a project. It asks OntoCore to validate the decision/action request and, after approval, permits the Project Initiation Gateway to generate a handoff package for DeliveryHub or an external project system.

## 3. Decision Draft Fields

```ts
interface SignalHubDecisionDraft {
  id: string;
  opportunityWorkspaceId: string;
  ontocoreOpportunityId?: string;
  ontocoreDecisionId?: string;
  decisionType: 'approve_for_idea' | 'run_experiment' | 'request_more_research' | 'watch' | 'pause' | 'reject' | 'approve_project_initiation';
  title: string;
  approvedOption: string;
  rejectedOptions: string[];
  evidenceRefs: string[];
  assumptionRefs: string[];
  riskLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  approverMemberIds: string[];
  decisionOwnerMemberId: string;
  expectedOutcome?: string;
  successMetricRefs: string[];
  revisitDate?: string;
  sourceRefs: string[];
  status: 'draft' | 'pending_ontocore_review' | 'accepted_by_ontocore' | 'rejected_by_ontocore' | 'superseded';
  ontocoreSyncReceiptId?: string;
  createdAt: string;
  updatedAt: string;
}
```

## 4. Screens

### 4.1 Decision Draft

Generated from Opportunity Canvas and Argument Board.

Displays:

```text
Decision question
Recommended decision
Approved option
Rejected options
Evidence summary
Assumptions accepted
Risks accepted
Expected outcome
Revisit date
Approvers
OntoCore policy checks
```

### 4.2 Submission And Approval Panel

Shows:

- Required approvers.
- Risk level.
- Missing evidence or unresolved blocker.
- Knowledge/ontology proposal impact.
- DeliveryHub or external project handoff impact.
- OntoCore policy/action request status.
- SignalHub audit trail.

### 4.3 Decision Timeline

Shows SignalHub draft revisions, OntoCore acceptance/rejection receipts, superseded drafts, revisit dates, and outcomes.

## 5. Boundary Rules

- SignalHub Decision Draft can request Idea creation, validation action, or project initiation package creation.
- SignalHub Decision Draft can create KnowledgePR / OntologyProposal / ActionRequest intent for OntoCore.
- OntoCore owns the canonical Decision, action validation, approval policy, audit/lineage truth, and official action request.
- SignalHub does not merge official knowledge, publish ontology, approve final decisions by itself, or execute project tasks.
- DeliveryHub or external project systems own project creation, issue/task state, release, incident, and execution status truth.

## 6. Acceptance Criteria

- Decision owner can draft a Decision Draft from Opportunity reasoning.
- Approvers can review the draft according to risk policy before OntoCore submission.
- OntoCore acceptance/rejection writes a sync receipt and source refs.
- Accepted decisions can generate Idea, validation action, or project initiation package without bypassing downstream quality gates.
- Revisit date and expected outcome are visible in outcome tracking.
