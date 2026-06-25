# Project Priority Channel Design

Date: 2026-06-23
Product: SignalHub
Status: Approved for P0 implementation

## Goal

Add a project management channel experience in SignalHub that lets teams evaluate proposed projects with configurable priority models, submit lightweight project charters, receive local AI-style quality review guidance, and manage a ranked project priority table plus a labeled value/effort matrix.

SignalHub owns the intake, scoring projection, evidence references, draft quality review, and channel collaboration surface. DeliveryHub or external project systems continue to own execution truth after an approved handoff.

## Research Summary

Mainstream product prioritization tools converge on five patterns:

- Field-based scorecards: Jira Product Discovery uses fields and custom formula fields to compare, categorize, sort, and prioritize ideas.
- Multiple views over the same records: Jira Product Discovery uses list and matrix views for scanning, sorting, and plotting two fields such as effort vs impact.
- Configurable model metrics and formulas: Aha! Product Value Score supports custom scorecard terminology, metrics, weights, and formulas across record types.
- Canonical preset models: RICE uses reach, impact, confidence, and effort; WSJF sequences work by relative cost of delay divided by relative job duration.
- Portfolio matrix judgment: airfocus emphasizes priority matrices for quick wins, strategic bets, and work that drains resources without moving outcomes.

Sources:

- https://www.atlassian.com/software/jira/product-discovery/guides/fields/overview
- https://www.atlassian.com/software/jira/product-discovery/guides/views/overview
- https://support.aha.io/aha-software/overview/product-value-score-introduction
- https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/
- https://framework.scaledagile.com/wsjf/
- https://airfocus.com/product/prioritization/

## Chosen Approach

Implement a dedicated `优先级` tab inside channel workspaces, with demo data available in the project management channel. This is larger than a pure List formula enhancement, but still bounded: it gives managers a real workbench while preserving SignalHub's boundary as a context, drafting, and prioritization surface.

Alternatives rejected for P0:

- List-only formula extension: fastest, but weak for charter editing, quality review, and model-specific templates.
- Full DeliveryHub/Jira handoff pipeline: too broad for this slice and risks making SignalHub look like the execution system of record.

## P0 Scope

### Channel Navigation

- Add `priority` to `ChannelWorkspaceTabKey`.
- Show a `优先级` tab in channel workspaces.
- Route the tab to a Project Priority workbench component.
- Seed or expose at least one project management channel using existing `项目型` channel semantics.

### Priority Models

Support three preset models:

1. RICE
   - Fields: reach, impact, confidence, effort.
   - Score: `reach * impact * confidence / effort`.
   - Matrix: value axis uses `reach * impact * confidence`; effort axis uses `effort`.
2. WSJF
   - Fields: user/business value, time criticality, risk reduction/opportunity enablement, job size.
   - Score: `(businessValue + timeCriticality + riskReduction) / jobSize`.
   - Matrix: value axis uses cost of delay; effort axis uses job size.
3. Cost-benefit
   - Fields: expected benefit, implementation cost, strategic alignment, confidence.
   - Score: `(benefit + strategicAlignment - implementationCost) * confidence`.
   - Matrix: value axis uses benefit plus strategic alignment; effort axis uses implementation cost.

Each model definition includes:

- Label and description.
- Enabled status.
- Field definitions with labels, descriptions, units, min/max guidance, and template prompt text.
- Formula metadata.
- Matrix axis mapping.

P0 can keep model configuration local to the component or a focused domain module. Persistence can be added later when backend resource contracts are introduced.

### Project Charter Records

Each project priority item stores:

- Identity: id, title, owner, status, model id.
- Charter fields: problem, goal, target users, expected outcome, assumptions, implementation strategy, completion criteria, evidence refs.
- Model-specific numeric inputs.
- Review metadata: quality status, warnings, recommended improvements.
- Derived score and matrix position from the active model.

P0 uses seeded local records and editable client state. The workbench must be shaped so later persistence can map records into channel resources or ProjectInitiationPackage drafts without changing the user flow.

### Local AI-Style Review

P0 implements a deterministic local reviewer, not a real LLM call. It flags issues that a large model should later help with:

- Goal is too short or lacks measurable target.
- Problem statement is missing.
- Core assumptions are missing.
- Implementation strategy is vague.
- Completion criteria are missing or not measurable.
- Effort/cost is high while confidence or evidence quality is low.
- Benefits or impact are high but evidence refs are missing.

The review returns:

- Overall status: `ready`, `needs_review`, or `blocked`.
- Findings with severity, field, title, and guidance.
- Suggested next action text.

This keeps P0 deterministic, testable, and governance-friendly while preserving the future API boundary for a real governed agent review.

### Workbench UI

The workbench has three operator zones:

- Left/main top: priority table sorted by score descending, then confidence descending.
- Left/main bottom: labeled matrix showing project names directly next to points.
- Right: detail inspector for the selected project.

Required interactions:

- Click a table row to select a project.
- Click a matrix point or project label to select the same project.
- Right inspector opens the selected project charter and scoring inputs.
- Editing any scoring or charter field updates client state immediately.
- Score, rank, review status, table order, and matrix placement update immediately after edits.
- The selected project remains selected across reorder changes.
- Matrix points must show project names, not anonymous dots only.
- Empty state explains that project proposals will appear after creating or importing charters.

### Product Boundary

The workbench can reference existing project package and handoff concepts, but P0 does not:

- Create canonical DeliveryHub projects.
- Mutate external Jira/Plane/Linear issues.
- Claim final decision truth.
- Store enterprise-wide action permissions.
- Call unmanaged model credentials.

## Architecture

### Domain Module

Create a focused project priority domain module responsible for:

- Model definitions.
- Score calculation.
- Project sorting.
- Matrix point derivation.
- Local quality review.
- Patch/update helpers.

This keeps deterministic behavior outside the React component and makes TDD practical.

### React Component

Create a `ProjectPriorityWorkbench` component responsible for:

- Local state for editable demo records and active model toggles.
- Rendering the table, matrix, model summary, and inspector.
- Calling domain helpers after edits.
- Keeping selected project state stable by id.

### Navigation Integration

Update workspace navigation and channel tab rendering:

- Add `priority` tab metadata.
- Add an icon mapping.
- Render `ProjectPriorityWorkbench` when `activeTab === 'priority'`.

### Styling

Use the existing SignalHub channel/workbench visual language:

- Dense but legible table.
- Restrained enterprise colors.
- Right-side inspector rather than card sprawl.
- Matrix quadrants as low-noise bands with labels.
- Stable dimensions for matrix plotting.

## Testing

Use TDD for implementation.

Domain tests:

- RICE score calculation and sorting.
- WSJF score calculation.
- Cost-benefit score calculation.
- Local reviewer flags missing goal, assumptions, strategy, completion criteria, weak evidence, and high uncertainty.
- Editing a project input through the helper recalculates derived score and review findings.
- Matrix labels and coordinates are derived for every ranked project.

UI tests:

- The `优先级` channel tab is visible.
- The workbench renders priority table, matrix, and detail inspector.
- Selecting a row opens that project in the inspector.
- Selecting a matrix label opens the same project.
- Editing a scoring field changes the displayed score/rank.
- Matrix labels include project names.

Final verification:

- Targeted tests for new domain and UI behavior.
- Existing channel integration test subset.
- `npm run build`.
- `npm run lint`.

## Acceptance Criteria

- Users can open a project management channel and access `优先级`.
- Users can compare projects in a ranked priority table.
- Users can see the same projects on a labeled matrix with project names.
- Users can click a project and edit detailed charter/scoring fields in the right inspector.
- Edits immediately update priority score, sort order, review status, and matrix placement.
- RICE, WSJF, and cost-benefit presets are represented and scored deterministically.
- Local AI-style review gives concrete improvement guidance for fuzzy or weak project proposals.
- No DeliveryHub or external PM execution truth is mutated.
