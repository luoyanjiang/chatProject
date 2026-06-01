# 07 Opportunity Framing, Argument, And Business Case Draft Requirements

## 1. Module Goal

Help teams frame an OntoCore Opportunity, separate evidence from assumptions, argue before solutioning, and prepare a BusinessCase draft for OntoCore submission.

## 2. Slack Reference

Slack Canvas and Lists are the closest references:

- Canvas for structured notes, briefs, and meeting summaries.
- Lists for assumptions, risks, open questions, owners, and status fields.
- Workflow Builder for forms and checkpoint automation.

Relevant Slack docs:

- [Use a canvas in Slack](https://slack.com/help/articles/203950418-Use-a-canvas-in-Slack)
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)
- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)

## 3. Framing Canvas

Required sections:

```text
Problem
Affected users/customers
Evidence
Current process
Root cause hypothesis
Business impact
Expected outcome
Success metric
Required data
Required systems
Required people
Known risks
AI automation potential
Decision needed
```

Each section stores:

```text
content
sourceRefs
confidence
lastEditedBy
lastEditedAt
reviewStatus: draft | needs_evidence | owner_approved | blocked
```

## 4. Argument Board

Groups:

```text
Pro arguments
Con arguments
Assumptions
Risks
Open questions
Stakeholder disagreement
Decision criteria
```

Claim fields:

```text
statement
stance
claimType
evidenceRefs
counterEvidenceRefs
confidence
ownerMemberId
status
```

## 5. Business Case Draft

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
Recommended path
```

Readiness blockers:

```text
missing decision criteria
missing success metric
missing accountable owner
unsupported core claim
unresolved high-risk counterargument
permission-restricted evidence without approved summary
```

## 6. Interactions

- Draft Canvas from reviewed SignalCandidates.
- Add source refs to any section or claim.
- Convert weak section to evidence request.
- Convert open question to List item.
- Ask AI for counterargument.
- Mark owner-approved sections.
- Generate BusinessCase draft.
- Submit draft to OntoCore only after human checkpoint.

## 7. AI Behavior

Allowed:

- Draft sections with source labels.
- Identify missing evidence.
- Suggest counterarguments.
- Identify unsupported claims.
- Draft BusinessCase text.

Not allowed:

- Approve the BusinessCase as canonical.
- Hide disagreement.
- Convert recommendations into OntoCore Decision or DeliveryHub work.

## 8. Acceptance Criteria

- Required framing sections render and can be edited.
- Each section and claim can link to source refs.
- Evidence gaps create action/list items.
- BusinessCase readiness shows blockers before OntoCore submission.
- AI drafts are labeled as sourced, inferred, missing evidence, or human supplied.
