# SignalHub Project Channel And Portfolio Governance Design

Date: 2026-06-24
Product: SignalHub
Status: Draft for user review

## 1. Decision

This spec supersedes the project-management-channel positioning in `2026-06-23-project-management-channel-ai-native-design.md`.

SignalHub project management must be split into two product spaces:

```text
Project channel = project work happens here.
Project management channel = project governance and portfolio coordination happen here.
```

The project management channel must not become the place where users write BRDs, run project discussion, or decompose day-to-day requirements. Those actions belong to each project's own project channel.

SignalHub still needs a basic project management capability inside the system. Tenants can choose whether requirement and story execution state is managed by SignalHub Basic PM or synchronized with a professional external system such as Jira, Linear, Plane, or DeliveryHub.

## 2. Product Goal

Give organizations an AI-native project lifecycle that starts from real business discussion and ends in governed portfolio coordination:

1. A user discusses an opportunity in a business domain channel.
2. The user creates a project sub-channel for the opportunity.
3. The project team discusses, writes the BRD Canvas, collects evidence, and decomposes requirements inside the project channel.
4. The Owner submits the project for initiation review from the BRD document.
5. The project management committee reviews the submitted snapshot in the project management channel.
6. Approved projects enter priority review and are ranked with governed models.
7. Admins publish the latest project priority to the organization.
8. Project management tracks portfolio status, S-level progress, risks, issues, and resource fit while linking back into each project channel.

## 3. Boundary Model

### 3.1 Project Channel Owns

- Project-specific discussion, huddles, decisions, and comments.
- BRD Canvas document editing.
- AI-assisted BRD drafting, critique, evidence mapping, and quality review.
- Project documents and project-scoped files.
- Requirement Lists and story decomposition when the tenant uses SignalHub Basic PM.
- Requirement/story projections and sync receipts when the tenant uses an external PM system.
- Project stage display and project-specific audit trail.

### 3.2 Project Management Channel Owns

- Initiation review pool.
- Project management committee review rooms.
- Value assessment and quality gate review.
- Priority model configuration and priority review sessions.
- S/A/B/C project grade governance.
- Published priority announcements.
- Portfolio overview, project status distribution, resource pressure, and risk coordination.
- Tenant-level project management settings.

### 3.3 OntoCore And DeliveryHub Boundary

OntoCore remains the long-term owner of official semantic truth, policy, final decision truth, enterprise memory, and governed actions.

DeliveryHub remains the preferred owner of full enterprise delivery execution truth when it is deployed. SignalHub Basic PM is a tenant-selectable lightweight execution option for teams that need integrated requirement/story tracking without leaving SignalHub.

Short rule:

```text
SignalHub project channel creates and collaborates.
SignalHub project management channel reviews, prioritizes, publishes, and coordinates.
SignalHub Basic PM can own lightweight requirement/story workflow state for a tenant.
External PM / DeliveryHub can own execution state when configured.
OntoCore governs official decisions, policy, memory, and action permission.
```

## 4. Primary Roles

- Project Owner: creates the project channel, drives discussion, owns BRD quality, submits initiation, responds to revision requests.
- Project Partner: co-owns discovery, evidence, requirement decomposition, feasibility, and execution planning.
- Domain Lead: sponsors or evaluates the project from a business domain.
- Project Management Committee Member: reviews initiation proposals, comments, votes, scores, and participates in priority sessions.
- PMO / Portfolio Admin: configures templates, scoring models, review cadence, workflow templates, resource categories, and external PM connectors.
- Resource Manager: reviews resource fit, conflicts, capacity pressure, and staffing risks.
- AI Coworker: drafts, critiques, estimates, summarizes, checks evidence, proposes scores, and explains risk under human confirmation.

## 5. Information Architecture

### 5.1 Business Domain Channel

Business domain channels keep the existing channel-first structure. They should provide a `Create project channel` action from discussion, Canvas, Idea, or List context.

Creation flow:

```text
Create project channel
  -> select parent business domain
  -> enter project name and short objective
  -> choose project type
  -> invite Owner, partners, and default AI coworker
  -> create project channel with stage = Discussion
```

### 5.2 Project Channel

Project channel pages:

1. Discussion
   - Default communication surface.
   - Huddles, threads, decisions, AI summaries, and pinned conclusions.
2. BRD Canvas
   - Fixed business requirement document template.
   - Owner submits initiation from this document.
3. Docs
   - Project-specific documents and attachments.
4. Requirements List
   - Tenant template driven requirement table.
   - Works in SignalHub Basic PM mode or external projection mode.
5. Stories / Workflow
   - Requirement-to-story decomposition and workflow status.
   - In external mode, this becomes a projection/sync view.
6. Evidence And Risks
   - Evidence references, assumptions, risk register, and AI quality review history.
7. Review Receipts
   - Committee feedback, approval/rejection result, priority publication, and external sync receipts.

Project channel stages:

```text
Discussion
-> BRD Drafting
-> Submitted For Initiation
-> Under Committee Review
-> Revision Requested
-> Initiation Approved
-> Priority Review
-> Prioritized
-> Executing
-> Paused
-> Closed
-> Retrospective
```

### 5.3 Project Management Channel

Project management channel pages:

1. Project Overview
   - Default page.
   - Status distribution, S-level progress, risk/issues, resource pressure, and upcoming milestones.
2. Initiation Pool
   - Submitted project initiation snapshots awaiting committee review.
3. Review Rooms
   - Per-project committee discussion, comments, votes, and decision records.
4. Priority Review
   - Priority sessions, model parameters, AI suggestions, member votes, final score, and S/A/B/C grading.
5. Resource Coordination
   - Resource demand, resource conflicts, role pressure, and staffing risk.
6. Published Priorities
   - Published priority versions and organization announcements.
7. Governance
   - Templates, scoring models, review rules, workflow templates, connector settings, and permissions.

## 6. BRD Canvas Template

The project BRD is a Canvas document inside the project channel. It is not edited inside the project management channel.

Template blocks are fixed and cannot be deleted. Users can edit block content, add evidence references, add comments, add child notes, and create supplemental blocks.

Fixed blocks:

1. Market Opportunity
   - Market window, business opportunity, channel shift, competitor movement, or policy change.
2. User / Customer Problem
   - Target users, pain points, current workaround, unmet need.
3. Strategic Or Performance Support
   - Strategic goal, business metric, OKR, revenue/cost/risk/customer impact.
4. Evidence For Core Assumptions
   - Data analysis, user research, market research, competitor research, policy/regulatory evidence, operational feedback.
5. Business Goals And Success Metrics
   - Outcome goals, baseline, target, measurement method, guardrail metrics.
6. Process Goals
   - Milestone-level process indicators and leading indicators.
7. Scope And Non-Scope
   - Included scope, excluded scope, dependencies, constraints.
8. Solution Strategy
   - Strategic path, major workstreams, tradeoffs, alternatives.
9. Requirement Outline
   - Initial requirement groups and their relationship to goals.
10. Milestone Plan
    - Milestones, target dates, decision gates, resource assumptions.
11. Risks And Dependencies
    - Business risk, technical risk, compliance risk, dependency risk, mitigation owner.
12. Completion Criteria
    - What counts as done, accepted, launched, measured, and learned.
13. Resource And Cost Estimate
    - Product, design, engineering, test, data, operation, legal, budget, and external dependency estimate.

## 7. AI Assistance In Project Channels

AI must be embedded beside the artifact being edited, not hidden as a generic assistant.

### 7.1 Discussion To BRD

AI can:

- Extract project conclusions from discussion.
- Detect open questions and unresolved disagreements.
- Suggest which BRD blocks can be filled from existing channel context.
- Cite source messages, docs, huddle notes, lists, and evidence refs.

Human control:

- AI suggestions are patch proposals.
- Owner accepts, edits, or rejects before content becomes document content.

### 7.2 BRD Block Assistance

For each fixed block, AI can:

- Draft content from context.
- Judge whether the block is specific, measurable, and evidence-backed.
- Identify weak assumptions and missing evidence.
- Suggest user research, data analysis, market research, competitor research, or policy review tasks.
- Propose cleaner goals, process metrics, and completion criteria.
- Estimate confidence and risk.

Each block shows:

- Quality status: `Strong`, `Needs Evidence`, `Ambiguous`, `Risky`, or `Missing`.
- Evidence coverage: data, user, market, competitor, policy, operations.
- AI confidence and source refs.
- Accepted/rejected AI suggestion history.

### 7.3 Submission Readiness

Before the Owner can submit initiation, AI runs a readiness check:

- Required BRD blocks completed.
- Owner and partners assigned.
- Project type selected.
- Strategic/performance support stated.
- Evidence coverage sufficient or explicitly marked as risk.
- Milestone plan present.
- Resource and cost estimate present.
- Risks and dependencies present.
- Completion criteria measurable.

Submission can still proceed with warnings if policy allows, but warnings must be included in the initiation snapshot.

## 8. Initiation Submission Flow

The Owner clicks `申请立项` in the BRD Canvas document header.

Submission modal collects or confirms:

- Project Owner.
- Project partners.
- Involved domains.
- Project type: scale/growth, user experience, compliance, infrastructure, AI automation, operations, data, partner/customer program.
- Proposed milestones.
- Expected resource needs.
- Preferred execution mode if tenant allows per-project choice.
- Committee reviewers or review group.

Submission creates an immutable `ProjectInitiationSnapshot`:

- Project channel id.
- BRD Canvas id and version.
- Submitted fields.
- Evidence refs.
- AI readiness findings.
- Risk flags.
- Source discussion refs.
- Requirement List summary if it exists.
- Submitter, time, and audit id.

The snapshot enters the project management channel `Initiation Pool`. The project channel stage becomes `Submitted For Initiation`.

## 9. Initiation Review And Committee Room

When a snapshot enters the Initiation Pool, SignalHub creates a project-specific review room under the project management channel.

Participants:

- Committee reviewers.
- Project Owner.
- Project partners.
- Optional domain lead and resource manager.
- AI reviewer.

Review room capabilities:

- Snapshot summary.
- BRD link back to the project channel.
- AI value assessment and quality gate.
- Risk and evidence gap list.
- Comments and threaded questions.
- Reviewer votes.
- Decision actions.

Decision outcomes:

1. Approved for priority review.
2. Revision requested.
3. Rejected.
4. Need more research.
5. Merge with existing project.
6. Close project channel.

If revision is requested, the committee conclusion is written back to the project channel Review Receipts page and BRD Canvas review panel. The Owner updates the BRD and can resubmit.

If rejected or closed, the project channel receives the conclusion summary and can move to `Closed` after Owner confirmation.

## 10. Priority Review

Approved projects enter the Priority Review page.

Supported models:

- RICE.
- WSJF.
- Cost-benefit.
- Product value score.
- Strategic alignment plus effort.
- Custom weighted scorecard.

Model configuration lives in project management channel Governance and can be tenant-scoped.

AI can recommend parameter values for each project:

- Shows suggested value.
- Shows confidence.
- Shows evidence refs.
- Explains assumptions and uncertainty.
- Flags fields where evidence is weak.

Committee scoring modes:

1. Authorized editor mode
   - A designated reviewer edits the final parameter value with rationale.
2. Vote mode
   - Each reviewer votes per parameter.
   - Numeric fields use average.
   - Grade fields map each grade to a numeric score, average the scores, then select the nearest grade.
   - Ties or low-confidence results require chair confirmation.
3. Hybrid mode
   - AI suggests, reviewers vote, chair confirms final value.

Priority session output:

- Final model field values.
- Final score.
- Rank.
- S/A/B/C grade.
- Manual override rationale if used.
- Committee vote summary.
- AI recommendation disposition.
- Audit record.

## 11. Priority Publication

Only authorized admins can publish the latest priority version.

Publishing creates:

- A `PublishedPriorityVersion`.
- Organization announcement.
- Update in the project management channel Published Priorities page.
- Project channel receipt for every included project.
- Optional broadcast to selected domain channels.

Announcement content:

- New S-level projects.
- Projects promoted/demoted.
- Deferred projects.
- Major resource conflicts.
- Committee rationale summary.
- Effective date and next review date.

## 12. Project Overview And Follow-Up

The project management channel default page should be `Project Overview`, not the priority table.

Overview layout:

1. Portfolio summary
   - Project count by status for approved/initiated projects.
   - S/A/B/C distribution.
   - Active risks and blocked projects.
   - Resource pressure by role/team.
2. S-level project progress
   - Progress bar per S-level project.
   - Project status.
   - Latest milestone.
   - Risks and issues.
   - AI-generated warning summary.
   - Click opens the project channel.
3. Resource coordination
   - Resource demand versus capacity.
   - Conflicts by product/design/engineering/test/data/legal/operations.
   - Projects at risk due to resource mismatch.
4. Upcoming governance
   - Review meetings.
   - Projects awaiting committee decision.
   - Priority publication deadline.
5. Project list
   - Dense table with filters by domain, owner, grade, status, risk, resource pressure, and execution mode.

AI can:

- Detect stale progress.
- Summarize S-level risk.
- Highlight resource overcommitment.
- Recommend committee agenda items.
- Draft weekly portfolio update.

## 13. Requirements And Stories

Each project channel can have a `Requirements List` using a tenant-level template.

Default requirement fields:

- Key.
- Title.
- Description.
- BRD link.
- Product manager.
- Development lead.
- Test lead.
- Start date.
- Completion date.
- Status.
- Priority.
- Tags.
- Requirement type.
- Linked project goal.
- Linked evidence.
- Linked stories.
- Workflow state.
- External ref.

Story fields:

- Key.
- Parent requirement key.
- Title.
- Description.
- Owner.
- Status.
- Estimate.
- Start date.
- Completion date.
- Workflow state.
- External ref.

Key format:

```text
<PROJECT_KEY>-REQ-001
<PROJECT_KEY>-STORY-001
```

Workflow templates are tenant-level configuration. Admins define states, transitions, required roles, and completion states.

Project completion in P0 is calculated as:

```text
completed requirements / total requirements
```

P1 can add weighted completion by requirement effort, value, or story count.

## 14. Tenant Execution Mode

Each tenant configures project execution mode in Project Management Governance.

### 14.1 SignalHub Basic PM

SignalHub owns lightweight requirement, story, and workflow state.

Use when:

- The tenant wants an integrated project workflow without leaving SignalHub.
- Requirements and stories are enough for the team's project tracking.
- The team does not require advanced sprint, release, or engineering planning.

SignalHub stores:

- Requirement records.
- Story records.
- Workflow state.
- Comments and updates.
- Audit trail.
- Project progress projection.

### 14.2 External Managed

Jira, Linear, Plane, DeliveryHub, or another configured system owns execution state.

SignalHub stores:

- BRD and initiation history.
- Priority and committee decisions.
- Local projection of external project/requirement/story status.
- External refs and sync receipts.
- AI summaries and portfolio rollups.

External writes require:

- Admin-enabled connector.
- Field mapping.
- Workflow mapping.
- Human confirmation.
- Idempotency key.
- Audit event.

### 14.3 Hybrid

SignalHub owns discovery, BRD, initiation, priority, and early requirements. Approved requirements can be pushed to an external system when the project is ready.

Conflict policy:

- External system is authoritative after sync for mapped execution fields.
- SignalHub remains authoritative for BRD, committee decisions, priority grade, and portfolio governance.
- Conflicts show in the project channel Review Receipts and project management Resource Coordination pages.

## 15. Data Concepts

### ProjectChannelProjection

- id.
- parentDomainChannelId.
- projectKey.
- title.
- stage.
- ownerId.
- partnerIds.
- projectType.
- priorityGrade.
- executionMode.
- currentRiskLevel.
- latestPriorityVersionId.

Maps to existing `Channel` plus project-specific governance metadata.

### ProjectBusinessRequirementDocument

- id.
- projectChannelId.
- canvasId.
- templateId.
- version.
- fixedSectionStates.
- supplementalBlocks.
- evidenceRefs.
- aiReviewRefs.
- submissionRefs.

Maps to `ChannelCanvas` and `ChannelCanvasBlock`.

### ProjectInitiationSnapshot

- id.
- projectChannelId.
- brdDocumentId.
- brdVersion.
- submittedBy.
- submittedAt.
- ownerId.
- partnerIds.
- involvedDomainIds.
- milestones.
- resourceEstimate.
- aiReadinessSummary.
- riskFlags.
- evidenceRefs.
- status.
- auditId.

Feeds the project management channel Initiation Pool.

### CommitteeReviewRoom

- id.
- projectManagementChannelId.
- projectChannelId.
- snapshotId.
- reviewerIds.
- ownerIds.
- status.
- comments.
- votes.
- decisionRecordId.

### PriorityReviewSession

- id.
- modelId.
- reviewPeriod.
- candidateProjectIds.
- parameterRecommendations.
- reviewerVotes.
- finalValues.
- finalRanks.
- publishedVersionId.

### RequirementRecord

- id.
- projectChannelId.
- key.
- title.
- description.
- brdRef.
- owner roles.
- dates.
- tags.
- status.
- workflowState.
- linkedStoryIds.
- externalRef.

### StoryRecord

- id.
- projectChannelId.
- key.
- requirementKey.
- title.
- ownerId.
- status.
- workflowState.
- estimate.
- externalRef.

### TenantProjectExecutionConfig

- mode: `signalhub_basic`, `external_managed`, or `hybrid`.
- targetSystem.
- fieldMappings.
- workflowMappings.
- keyPrefixRules.
- syncDirection.
- conflictPolicy.
- connectorConfigId.

## 16. Implementation Architecture Guidance

Implementation should avoid adding more responsibility to a single large app or workbench component. The feature should be split by domain responsibility.

Suggested domain modules:

- `projectChannels`
  - Project channel creation, stage transitions, parent-domain relationship, project key generation.
- `projectBrd`
  - Fixed BRD template, section quality rules, readiness checks, AI suggestion state.
- `projectInitiation`
  - Submission snapshots, committee review rooms, review decisions, revision receipts.
- `projectPortfolio`
  - Priority models, parameter suggestions, vote aggregation, priority publication, overview metrics.
- `projectRequirements`
  - Requirement and story records, key generation, completion calculation, workflow state.
- `projectExecutionConfig`
  - Tenant execution mode, connector target, field mappings, sync policy.

Suggested UI boundaries:

- `ProjectChannelWorkspace`
  - Owns project channel stage shell and routes to Discussion, BRD Canvas, Requirements, Stories, Evidence, and Receipts.
- `ProjectBrdCanvas`
  - Owns fixed-template BRD editing and per-section AI assistance.
- `ProjectInitiationSubmitDialog`
  - Owns submission readiness, required metadata, and snapshot creation.
- `ProjectManagementOverview`
  - Owns default portfolio dashboard.
- `InitiationPool`
  - Owns submitted snapshots and intake triage.
- `CommitteeReviewRoom`
  - Owns review discussion, comments, votes, and decision actions.
- `PriorityReviewSessionView`
  - Owns scoring models, AI parameter suggestions, committee votes, and final ranking.
- `ProjectExecutionSettings`
  - Owns tenant execution mode and external connector settings.

## 17. Data Flow And Failure States

Primary data flow:

```text
Domain discussion
  -> project channel
  -> BRD Canvas version
  -> ProjectInitiationSnapshot
  -> Initiation Pool
  -> CommitteeReviewRoom
  -> DecisionRecord
  -> PriorityReviewSession
  -> PublishedPriorityVersion
  -> project channel receipts + organization announcement
  -> project overview rollup
```

Important failure and edge states:

- Stale BRD version
  - If the BRD changed after submission, the review room must show that reviewers are looking at an older snapshot.
- Missing permissions
  - Users without submit/review/publish rights should not see enabled actions.
- Revision loop
  - Resubmission creates a new snapshot version and preserves previous committee conclusions.
- Duplicate project
  - AI can suggest merge, but merge requires human decision.
- Connector not configured
  - External execution mode shows setup guidance and blocks sync actions.
- External sync failure
  - Store retry state, idempotency key, error summary, and repair guidance.
- Workflow mismatch
  - If an external workflow state cannot map to SignalHub, show `Needs mapping` rather than silently changing status.
- Low-confidence AI estimate
  - AI parameter values with weak evidence cannot become final values without reviewer confirmation.
- Resource conflict
  - Portfolio overview flags conflict but does not automatically reassign resources.

## 18. Testing And Verification Requirements

Domain tests:

- Project channel stage transitions.
- BRD fixed template cannot remove required sections.
- BRD readiness check flags missing goals, missing evidence, missing milestones, missing resource estimate, and vague completion criteria.
- Submission creates immutable snapshots and preserves BRD version.
- Revision creates a new submission snapshot and keeps prior decision history.
- Vote aggregation handles numeric averages and grade-to-score nearest grade mapping.
- Priority publication creates a version and project receipts.
- Requirement completion calculates completed requirements divided by total requirements.
- Execution mode config blocks external sync when connector mapping is missing.

UI tests:

- Business domain channel can create a project channel.
- Project channel shows stage and BRD Canvas tab.
- BRD Canvas shows fixed sections and no delete action for required blocks.
- `申请立项` opens submission modal and creates an initiation snapshot.
- Project management default page opens Project Overview.
- Initiation Pool shows submitted projects.
- Review Room supports comment, vote, approve, reject, and request revision.
- Revision receipt appears in the project channel.
- Priority Review shows AI suggested values, reviewer votes, final score, and grade.
- Published priority appears in project channel receipts and published priority history.
- Requirements List uses the tenant template fields.
- Execution settings show SignalHub Basic PM, external managed, and hybrid modes.

Verification before merge:

- Targeted domain and UI tests for the implemented slice.
- Existing channel workspace integration tests.
- `npm run build`.
- `npm run lint`.
- Browser screenshot of project channel BRD, project management overview, initiation pool, and priority review.

## 19. Permissions

Project channel permissions:

- Create project channel.
- Edit project BRD.
- Accept AI BRD suggestion.
- Add evidence.
- Submit initiation.
- Edit requirements.
- Decompose stories.
- Transition requirement/story workflow state.
- Close project channel.

Project management permissions:

- View initiation pool.
- Create committee review room.
- Comment as reviewer.
- Vote as reviewer.
- Approve initiation.
- Request revision.
- Reject initiation.
- Configure priority model.
- Edit final scoring parameter.
- Publish priority version.
- Configure tenant execution mode.
- Configure external connector.
- Manage resource categories.

High-risk actions require explicit audit and rationale:

- Submit initiation.
- Approve initiation.
- Reject initiation.
- Close project after committee rejection.
- Override AI/model score.
- Publish priority.
- Change priority model formula.
- Change execution mode.
- Push requirements/stories to external system.

## 20. P0 Scope

P0 should focus on the end-to-end user journey with local deterministic AI simulation.

Required P0:

- Project channel stage model and visible stage label.
- Create project channel from a business domain channel.
- BRD Canvas inside the project channel with fixed non-deletable blocks.
- AI-assisted BRD block quality panel using deterministic local rules.
- `申请立项` action from BRD Canvas header.
- Project initiation snapshot creation.
- Project management channel default page changed to Project Overview.
- Initiation Pool that consumes project initiation snapshots.
- Review Room with comments, reviewer votes, AI summary, and decision actions.
- Revision requested flow writes committee conclusion back to the project channel.
- Approved flow moves project into Priority Review.
- Priority Review supports at least RICE and one custom weighted scorecard.
- AI parameter suggestions are locally simulated and labeled as suggestions.
- Vote aggregation for numeric and grade fields.
- Priority publication creates a local published version and project channel receipts.
- Requirements List inside project channel using tenant template fields.
- SignalHub Basic PM mode as the default tenant execution mode.
- Governance page shows execution mode and external connector configuration as settings, with Jira/DeliveryHub as selectable external targets.

P0 should not perform live external writes unless an existing connector flow is already configured and explicitly invoked by the user.

## 21. P1 Scope

- Live governed AI via OntoCore/model gateway.
- External Jira/Linear/Plane/DeliveryHub sync for requirements and stories.
- Resource capacity planning with team calendars or capacity tables.
- Committee meeting mode with agenda, live voting, and auto-generated minutes.
- Weighted project completion.
- Dependency graph across projects.
- Scenario planning for resource constraints.
- Portfolio risk forecast.
- Outcome learning and priority model calibration.
- OntoCore decision sync.

## 22. Non-Goals

- SignalHub should not become a full Jira clone with sprint planning, release management, incident management, or engineering board depth.
- Project management channel should not edit BRDs, run project-specific daily discussion, or decompose project requirements.
- AI must not silently approve initiation, publish priority, or mutate external execution systems.
- External sync must not occur without tenant configuration, human confirmation, idempotency, and audit.
- SignalHub must not replace OntoCore as official enterprise decision or policy truth.

## 23. Acceptance Criteria

- A user can create a project channel from a business domain channel.
- The project channel shows its project stage.
- The project team can write a BRD in a fixed Canvas template whose required blocks cannot be deleted.
- AI can assist each BRD block with draft suggestions, evidence gaps, quality status, and risk flags.
- The Owner can submit the BRD for initiation from the project channel.
- The submission creates a snapshot and sends it to the project management channel Initiation Pool.
- The project management committee can review, comment, vote, approve, reject, or request revision.
- Revision results return to the project channel for Owner action.
- Approved projects enter Priority Review.
- Committee members can use AI-suggested model parameters, adjust or vote on values, and produce final scores and grades.
- Admins can publish a priority version and broadcast it back to project/domain channels.
- Project Management default page shows portfolio overview, S-level progress, risks, status distribution, and resource pressure.
- Clicking a project from the project management overview opens the corresponding project channel.
- Project channels contain requirement Lists with tenant-level fields and basic workflow states.
- Tenant admins can choose SignalHub Basic PM, external managed, or hybrid execution mode.
- SignalHub Basic PM keeps users inside SignalHub for lightweight requirement/story tracking.
- External mode preserves Jira/DeliveryHub-style execution ownership through configured connectors and projections.
