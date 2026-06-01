# SignalHub Argument Board And Business Case Draft Product Design

## 1. Goal

Argument Board helps humans decide whether an OntoCore Opportunity is worth turning into an Idea, experiment, BusinessCase, Decision, or delivery handoff. It separates claims from evidence, assumptions from facts, and disagreement from noise inside SignalHub before canonical decisioning in OntoCore.

## 2. Current Fit

Current Idea pages already hold assumptions, evidence, counter-evidence, risks, feedback, and research artifacts. P0 moves the earliest version of that reasoning one step earlier, onto an Opportunity workspace projection, so teams can argue before solutioning.

## 3. Argument Model

```ts
interface OpportunityClaimDraft {
  id: string;
  opportunityId: string;
  statement: string;
  stance: 'pro' | 'con' | 'neutral';
  claimType: 'customer' | 'business' | 'technical' | 'data' | 'risk' | 'go_to_market' | 'operational';
  evidenceRefs: string[];
  counterEvidenceRefs: string[];
  confidence: number;
  ownerMemberId?: string;
  status: 'draft' | 'supported' | 'challenged' | 'resolved' | 'rejected';
}

interface OpportunityDecisionCriterionDraft {
  id: string;
  opportunityId: string;
  label: string;
  threshold?: string;
  currentAssessment: 'met' | 'not_met' | 'unknown' | 'not_applicable';
  sourceRefs: string[];
}
```

These records are SignalHub reasoning drafts. They may reference OntoCore ontology, knowledge, evidence, and Opportunity records, but they do not become canonical BusinessCase or Decision objects until accepted by OntoCore.

## 4. Screens

### 4.1 Claim Map

Groups claims by:

```text
Pro arguments
Con arguments
Assumptions
Risks
Open questions
Stakeholder disagreement
```

### 4.2 Evidence Strength View

Shows whether each claim is supported by:

```text
Channel evidence
External scan
OntoCore knowledge/evidence ref
Metric
Historical project/review
AI research artifact
Human judgment
```

Evidence strength should be visible as weak/medium/strong with explanation.

### 4.3 Business Case Draft

The business case is a draft generated from the Canvas and Argument Board. The canonical BusinessCase belongs to OntoCore.

Sections:

```text
Opportunity summary
Why now
Expected business impact
Customer/user impact
Strategic fit
Cost or effort range
Main assumptions
Main risks
Counterarguments
Decision criteria
Recommended path: watch / research / experiment / idea / reject
```

## 5. AI Behavior

Allowed:

- Detect unsupported claims.
- Suggest counterarguments.
- Ask missing questions.
- Draft decision memo and business case.
- Recommend evidence collection actions.

Not allowed:

- Mark business case approved as canonical truth.
- Suppress disagreement.
- Convert a recommendation into official knowledge, OntoCore Decision, or DeliveryHub project work.

## 6. Human Checkpoint

Decision owner or business owner must confirm:

```text
Decision criteria
Required evidence threshold
Unresolved assumptions accepted for next stage
Whether to proceed, pause, experiment, or reject
```

## 7. Acceptance Criteria

- Opportunity owner can add/edit claims, assumptions, counterarguments, risks, and questions.
- Each claim can link to source refs and evidence strength.
- AI can draft but not approve a business case.
- Business case readiness shows blockers before a Decision Draft can be submitted to OntoCore.
- Argument Board can produce a recommendation without creating an Idea or project automatically.
