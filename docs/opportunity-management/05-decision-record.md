# Decision Record Product Design

## 1. Goal

Decision Record captures the human decision about an Opportunity. It is the accountability bridge between opportunity reasoning and downstream action.

Current `/decision` writes a channel message, discussion, and Canvas block. P0 adds a first-class Opportunity decision object so decisions are searchable, reviewable, and connected to project and knowledge handoffs.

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

`approve_project_initiation` does not create or manage a project. It permits the Project Initiation Gateway to generate a project package and connector job.

## 3. Decision Record Fields

```ts
interface OpportunityDecisionRecord {
  id: string;
  opportunityId: string;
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
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'superseded';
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
Policy checks
```

### 4.2 Approval Panel

Shows:

- Required approvers.
- Risk level.
- Missing evidence or unresolved blocker.
- Knowledge/ontology proposal impact.
- Project handoff impact.
- Audit trail.

### 4.3 Decision Timeline

Shows decision revisions, superseded decisions, revisit dates, and outcomes.

## 5. Boundary Rules

- Approved Decision can create an Idea candidate, validation action, or project initiation package.
- Approved Decision can create a Knowledge PR / Ontology Proposal outbox item.
- Cognitive OS does not merge official knowledge, publish ontology, or execute project tasks.
- External project creation remains a connector job and external receipt.

## 6. Acceptance Criteria

- Decision owner can draft a Decision Record from Opportunity reasoning.
- Approvers can approve/reject according to risk policy.
- Decision approval writes audit event and source refs.
- Decision can generate Idea, validation action, or project initiation package without bypassing downstream quality gates.
- Revisit date and expected outcome are visible in outcome tracking.
