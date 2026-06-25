# AI-Native Project Management Channel Design

Date: 2026-06-23
Product: SignalHub
Status: Draft for review

## 1. Product Positioning

The SignalHub Project Management Channel is an AI-native project portfolio decision channel. It helps leaders and cross-functional teams decide which projects should be proposed, improved, prioritized, approved, deferred, rejected, handed off, and learned from.

It is not an execution system. DeliveryHub, Jira, Linear, Plane, or another external project system owns project execution truth: tasks, cycles, assignees, due dates, releases, incidents, and execution comments. SignalHub owns the collaboration, intake, evidence, scoring projection, AI-assisted review, decision preparation, handoff intent, receipt view, and learning feedback surface.

Short rule:

```text
SignalHub Project Management Channel decides what should become a project and why.
DeliveryHub or external project systems execute the approved project.
OntoCore governs final semantic truth, policy, decisions, action permissions, and durable learning.
```

## 2. Research Signals

Mainstream portfolio, product discovery, and project intake tools converge on these patterns:

- Standardized intake: Asana project intake emphasizes capturing, prioritizing, and following through on requests with standardized information before work begins.
- Configurable fields and formulas: Jira Product Discovery treats fields as criteria for comparing, categorizing, sorting, and prioritizing ideas; Aha! supports scorecards with configurable metrics, weights, and equations.
- Multiple decision views: Jira Product Discovery matrix views compare records across two selected fields, such as impact versus effort, to support prioritization conversations.
- Structured progress updates: Linear initiative and project updates use health indicators and rich text reports so leaders can track alignment, risk, and next steps.
- Explicit approval loops: Asana approvals focus on structured sign-off, feedback, and decision tracking.

Reference sources:

- Atlassian Jira Product Discovery fields: https://www.atlassian.com/software/jira/product-discovery/guides/fields/overview
- Atlassian Jira Product Discovery views: https://www.atlassian.com/software/jira/product-discovery/guides/views/overview
- Aha! Product Value Score: https://support.aha.io/aha-software/overview/product-value-score-introduction
- Aha! custom scorecards: https://support.aha.io/aha-roadmaps/support-articles/customizations/create-aha-scorecards~7444636572011952598
- Asana project intake: https://asana.com/uses/project-intake
- Asana approvals: https://help.asana.com/s/article/approvals
- Linear initiative and project updates: https://linear.app/docs/initiative-and-project-updates
- Linear initiatives: https://linear.app/docs/initiatives

## 3. Design Principle

AI must be embedded in every step as an accountable coworker, not exposed as a generic chat box.

Each AI action must answer:

- What artifact or decision is it helping with?
- What evidence did it use?
- What confidence or uncertainty does it have?
- What should a human confirm, edit, or reject?
- What audit trail, policy check, or OntoCore action is required before a write?

AI can draft, critique, normalize, estimate, explain, compare, summarize, and propose next actions. It must not silently approve, submit, mutate DeliveryHub execution truth, or claim final OntoCore decision truth.

## 4. Product Goals

1. Turn project intake from scattered discussion into structured, comparable proposals.
2. Make every project proposal explainable through goals, evidence, assumptions, cost, benefit, risk, and success criteria.
3. Let managers compare the whole project portfolio by priority score, strategic fit, value, effort, risk, resource pressure, and decision status.
4. Use AI to reduce weak proposals, hidden assumptions, fuzzy costs, unclear outcomes, and untraceable decisions.
5. Create a clean handoff path from SignalHub decision preparation to DeliveryHub or external project execution.
6. Feed delivery outcomes and retrospectives back into future prioritization, templates, model calibration, and OntoCore learning proposals.

## 5. Primary Users

- Business owner: proposes initiatives, clarifies expected value, approves business tradeoffs.
- PMO or project portfolio manager: manages intake, scoring models, review cadence, governance rules, and prioritization sessions.
- Product or domain owner: evaluates product/market/user impact and prepares project charter quality.
- Engineering or delivery lead: estimates effort, dependencies, feasibility, risks, and handoff readiness.
- Executive reviewer: reviews portfolio tradeoffs, approves or defers projects, and asks for evidence.
- AI coworker: drafts, critiques, explains, compares, summarizes, forecasts, and prepares artifacts under human confirmation.

## 6. Information Architecture

The Project Management Channel should expose these channel pages:

1. Project Priority
   - Default page.
   - Ranked priority table, value/effort matrix, selected project inspector, portfolio summary, and AI portfolio insights.
2. Intake Pool
   - New proposals, imported candidates, incomplete proposals, and triage queue.
3. Portfolio View
   - Group by strategic objective, business line, owner, resource type, risk, and execution readiness.
4. Decision Records
   - Approval, deferral, rejection, re-score, model override, and handoff decision log.
5. Handoff And Receipts
   - Project initiation package status, connector jobs, DeliveryHub or external system receipts, and callback summary.
6. Outcome Learning
   - Expected versus actual metrics, retrospective summaries, validated assumptions, failed assumptions, and learning proposals.
7. Channel Governance
   - Default page, enabled models, field definitions, templates, approval rules, AI review policy, permissions, and audit settings.

## 7. Project Lifecycle

The channel should model project proposals through these states:

```text
Draft
-> Submitted
-> AI Reviewed
-> Needs Revision
-> Ready For Priority Review
-> Prioritized
-> Approved
-> Handoff Prepared
-> Handed Off
-> In Delivery Projection
-> Outcome Review
-> Learned / Archived

Alternative exits:
Deferred
Rejected
Run Experiment First
Need More Research
Duplicate / Merge
```

State transitions that affect approval, handoff, or rejection must create audit events and decision records.

## 8. AI Embedded By Stage

### 8.1 Intake

AI capabilities:

- Convert a raw message, discussion, document, list row, signal candidate, or opportunity into a project proposal draft.
- Suggest the correct project type: growth, experience, operations, technology foundation, AI automation, compliance, data/analytics, or partner/customer program.
- Detect duplicates or related proposals already in the channel.
- Ask missing clarifying questions before submission.
- Recommend the right template based on project type and strategic objective.

Human controls:

- User confirms creation.
- AI-generated drafts stay editable and visibly marked as drafts.
- Duplicate merge suggestions require human action.

### 8.2 Charter Completion

AI capabilities:

- Review problem definition, target users, business goal, scope, non-scope, assumptions, implementation strategy, risks, dependencies, success metrics, and completion criteria.
- Identify vague goals, missing measurable outcomes, weak evidence, hidden dependencies, and broad scope.
- Suggest rewritten objective and success criteria.
- Pull relevant evidence refs from messages, docs, lists, scanner results, DeliveryHub callbacks, and OntoCore projections when available.

Human controls:

- AI suggestions appear as patch proposals, not automatic edits.
- The inspector shows accepted and rejected suggestions.

### 8.3 Scoring

AI capabilities:

- Explain required fields for the active model.
- Estimate uncertain fields with confidence bands when data is incomplete.
- Flag numeric inconsistencies, such as high impact with no evidence or low effort with many dependencies.
- Explain score changes after an edit.
- Compare RICE, WSJF, cost-benefit, and configured custom model results.

Human controls:

- Fixed algorithm fields use deterministic formulas.
- AI estimates are clearly labeled as estimates and do not overwrite human-entered values without confirmation.
- Any model override requires a reason.

### 8.4 Portfolio Prioritization

AI capabilities:

- Summarize top movers, blocked proposals, quick wins, strategic bets, costly low-value work, high-risk high-value work, and overloaded owners.
- Generate scenario recommendations, such as "if only three projects can start this month."
- Detect conflicts with strategic goals, capacity, dependencies, or recently approved work.
- Surface projects with stale scores or expired assumptions.

Human controls:

- AI portfolio recommendations are advisory.
- Final priority order can be manually confirmed or overridden with explanation.

### 8.5 Decision Review

AI capabilities:

- Prepare decision briefs for approval meetings.
- Summarize pros, cons, open risks, missing evidence, impacted teams, expected outcomes, and recommended decision.
- Generate questions reviewers should ask.
- Detect when a project should run an experiment before full approval.

Human controls:

- Approve, defer, reject, or request revision remains a human action.
- Decisions create explicit records with actor, rationale, model snapshot, and evidence refs.

### 8.6 Handoff

AI capabilities:

- Generate ProjectInitiationPackage drafts with charter, business case, PRD outline, roadmap, initial backlog, risks, dependencies, metrics, knowledge refs, and traceability.
- Map project type to external execution templates.
- Detect handoff blockers such as missing owner, missing metric, unresolved risk, or policy restriction.
- Suggest DeliveryHub/Jira/Linear fields and labels.

Human controls:

- External writes go through OntoCore action/policy and connector jobs.
- SignalHub does not directly mutate execution tasks.

### 8.7 Delivery Projection

AI capabilities:

- Summarize external status callbacks into leader-readable updates.
- Detect status mismatch between SignalHub decision intent and DeliveryHub/external execution reality.
- Flag blocked callbacks, stale updates, scope drift, delivery risk, and missing metrics.
- Draft weekly project update summaries.

Human controls:

- SignalHub displays projection and receipts.
- Execution owners update the execution system, not SignalHub.

### 8.8 Outcome Learning

AI capabilities:

- Compare expected outcome versus actual metrics.
- Identify which assumptions were validated, invalidated, or still unknown.
- Draft retrospective summaries, knowledge proposals, memory observations, evaluation cases, and template improvements.
- Recommend model calibration when score predictions repeatedly miss outcomes.

Human controls:

- Learning proposals go to OntoCore or the relevant management system for acceptance.
- Historical project records remain traceable.

## 9. Core Surfaces

### 9.1 Project Priority Workbench

Default channel page. It should include:

- Portfolio summary strip: active proposals, ready for review, approved this period, blocked, resource pressure, stale assumptions.
- AI portfolio insight rail: highest-impact changes, risky recommendations, missing evidence, model anomalies.
- Ranked table: project name, owner, status, selected model field values, score, confidence, review status, decision status.
- Matrix: project names plotted directly on value/impact versus effort/cost, with quadrant labels.
- Right inspector: charter, score inputs, AI review, evidence, comments, decision history, handoff readiness.
- Bottom workbench or modal for scenario analysis.

### 9.2 Intake Pool

The intake pool should support:

- Create from template.
- Import from channel discussion.
- Import from opportunity or signal candidate.
- AI-detected duplicate clustering.
- Bulk triage: submit, request revision, merge, reject, or send to research.

### 9.3 Portfolio View

Portfolio view should support:

- Group by strategic objective, business unit, owner, project type, readiness, and risk.
- Filters for model, status, owner, stale score, missing evidence, and upcoming review.
- AI-generated portfolio narrative for leadership review.
- Scenario planning by available capacity, budget, or maximum project count.

### 9.4 Decision Records

Decision records should store:

- Decision type: approve, defer, reject, request revision, run experiment, handoff.
- Decision actor and role.
- Decision rationale.
- Priority model snapshot.
- Score snapshot and manual override reason.
- Evidence refs.
- AI summary and accepted/rejected AI recommendations.
- Audit id and policy result.

### 9.5 Handoff And Receipts

This page should show:

- ProjectInitiationPackage status.
- Target system.
- Connector job state.
- External project id or DeliveryHub project ref.
- Last callback time.
- Scope, status, blocker, and metric projection.
- Retry or repair guidance for failed handoff jobs.

### 9.6 Outcome Learning

This page should show:

- Expected outcome, baseline, target, current value, and confidence.
- Validated and invalidated assumptions.
- Retrospective notes.
- AI-generated learning proposals.
- OntoCore sync receipts.
- Suggested changes to templates, fields, scoring weights, or model policy.

## 10. Model And Template Governance

Channel governance should configure:

- Default page.
- Enabled prioritization models.
- Default model.
- Model fields, labels, descriptions, ranges, weights, and equations.
- Required charter fields by project type.
- AI reviewer strictness.
- Approval thresholds.
- Handoff readiness rules.
- Who can submit, score, override, approve, handoff, and archive.
- Audit export rules.

Supported model presets:

- RICE.
- WSJF.
- Cost-benefit.
- Product value score.
- Strategic alignment plus effort.
- Custom weighted scorecard.

Custom scorecards must remain deterministic and explainable. AI can suggest field values and model improvements, but formulas and weights must be governed configuration.

## 11. Data Concepts

ProjectProposal:

- id, channelId, title, owner, type, status.
- source refs and evidence refs.
- charter fields.
- project type template id.
- active scoring model id.
- model input values.
- derived score and rank.
- AI review findings.
- decision refs.
- handoff refs.
- outcome refs.

PriorityModel:

- id, name, description, enabled.
- fields, field ranges, weights, equation.
- matrix x/y mappings.
- thresholds and reviewer hints.

AIReview:

- id, proposalId, stage, reviewer type, findings, suggestions, confidence, evidence refs, createdAt.

DecisionRecord:

- id, proposalId, decision type, actor, rationale, score snapshot, model snapshot, evidence refs, AI recommendation refs, audit id.

HandoffProjection:

- proposalId, package id, target system, connector job id, external ref, status projection, receipt history, callback health.

OutcomeLearning:

- proposalId, expected outcome, actual outcome, metric snapshots, assumption results, retrospective summary, learning proposal refs.

## 12. Permissions And Governance

Suggested permissions:

- Submit proposal.
- Edit draft proposal.
- Edit scoring fields.
- Accept AI suggestion.
- Override score.
- Configure model.
- Approve project.
- Prepare handoff.
- Execute handoff request.
- View external delivery projection.
- Create learning proposal.
- Archive proposal.

High-risk actions:

- Approve project.
- Override priority rank.
- Handoff to external execution system.
- Change model equation.
- Change approval threshold.

High-risk actions require policy result, audit event, and visible rationale.

## 13. P0 Scope

P0 should upgrade the current project priority workbench into a credible project management channel foundation:

- Default Project Management channel opens Project Priority.
- Channel governance controls default page and priority model configuration.
- Intake Pool with create-from-template and AI review simulation.
- Project Priority table and matrix with project names.
- Right inspector with editable charter, scoring fields, AI findings, evidence, and decision notes.
- AI review embedded in intake, charter quality, scoring explanation, portfolio summary, and handoff readiness.
- Decision actions: request revision, ready for review, approve, defer, reject.
- Handoff preparation panel that creates a local ProjectInitiationPackage draft, without external writes.
- Outcome Learning initial page with expected metrics, current delivery projection, assumption result labels, and AI retrospective drafts for approved or handed-off examples.

P0 must keep all AI behavior deterministic or locally simulated unless a governed AI gateway is already available. The UI should make future live AI integration straightforward without changing the user flow.

## 14. P1 Scope

- Live governed AI review through OntoCore/model gateway.
- Saved portfolio views.
- Scenario planning with capacity and budget constraints.
- Model comparison and sensitivity analysis.
- AI-assisted dependency graph.
- DeliveryHub or Jira/Linear callback projection in the channel.
- Learning proposal sync to OntoCore.
- Model calibration from outcome history.
- Bulk review and approval meeting mode.

## 15. Explicit Non-Goals

- No task board execution management.
- No sprint/cycle planning.
- No direct issue assignment or due date mutation.
- No incident ownership.
- No silent external system writes.
- No final OntoCore Decision truth stored only in SignalHub.
- No unmanaged AI action without evidence and human confirmation.

## 16. Acceptance Criteria

- Managers can open Project Management and immediately see portfolio priority, matrix placement, and AI portfolio summary.
- Users can create or import proposals into an intake pool.
- AI helps complete and critique proposals before they enter priority review.
- Scores are deterministic, explainable, and tied to configured models.
- AI estimates are labeled and require human confirmation before becoming committed values.
- Users can approve, defer, reject, or request revision with a decision record.
- Approved projects can prepare handoff drafts without mutating execution truth.
- Delivery projection and outcome learning are visible as SignalHub projections, not as execution ownership.
- Every AI recommendation is traceable to stage, evidence, confidence, and human disposition.
