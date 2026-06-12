# 11 Integrations: Scanner, OntoCore, DeliveryHub, And External Agents Requirements

## 1. Module Goal

Define how SignalHub integrates with external scanner services, OntoCore, DeliveryHub, external AI agents, and commercial platforms without tightly coupling product surfaces or owning external truth.

## 2. Slack Reference

Slack references are indirect:

- Workflow Builder can trigger actions and include connector steps.
- Slack apps and workflows let teams automate work without leaving the collaboration surface.
- Slack AI Enterprise Search can include external sources in search results when enabled by admins.

Relevant Slack docs:

- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)
- [Guide to Slack AI features](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack)

## 3. Integration Principles

```text
contracts over direct calls
idempotency over best effort
receipts over silent success
callbacks over polling when possible
polling fallback for unreliable systems
source refs on every boundary crossing
policy checks before external writes
```

## 4. External Scanner Integration

SignalHub owns:

```text
source governance
compliance gate
scanner job contract
webhook result intake
digest review
audit records
SignalCandidate creation
```

Scanner owns:

```text
crawl
parse
extract metadata
dedupe at source
fetch schedule
external source compliance metadata
```

Required states:

```text
draft_source
pending_policy_review
approved
blocked
scan_queued
scan_running
result_received
result_rejected
signal_candidate_created
```

## 5. OntoCore Integration

SignalHub sends:

```text
ReviewedSignal request
Opportunity creation/link request
BusinessCase draft submission
Decision draft submission
KnowledgePR proposal
OntologyProposal
ActionRequestIntent
Learning proposal
```

OntoCore returns:

```text
accepted/rejected receipt
canonical object id
policy decision
missing evidence
conflict
similar case
knowledge gap
action status
lineage refs
```

Required behavior:

- All submissions use idempotency keys.
- Rejected submissions remain visible and actionable.
- OntoCore refs are displayed, not locally mutated.
- Source permissions are included in every request envelope.

## 6. DeliveryHub Integration

SignalHub sends:

```text
handoff intent
project package draft
project brief payload
accepted assumptions
success metrics
evidence refs
risk refs
```

DeliveryHub returns:

```text
project id
issue summary
cycle/milestone status
blockers
scope change
release status
incident refs
outcome metrics
retrospective refs
```

SignalHub displays DeliveryHub results as projections and alerts only.

## 7. External AI Agent Integration

SignalHub provides the user-facing surface for using internal or external AI agents in organizational context. It does not own canonical agent lifecycle or runtime governance.

SignalHub owns:

```text
agent discovery UI
agent invocation entry points
context selection and preview
user consent and human confirmation
run conversation transcript
user rating and critique
team recommendation
improvement proposal capture
source refs and audit records
```

Agent management system / OntoCore owns:

```text
canonical agent registry
agent owner and version lifecycle
runtime credentials
tool and memory permissions
model routing
policy checks
evaluation truth
deployment and deprecation
organization-wide recommendation policy
```

Required states:

```text
agent_available
agent_invocation_draft
pending_context_review
run_requested
run_streaming
run_completed
run_failed
action_pending_confirmation
feedback_collected
improvement_proposed
recommendation_proposed
submitted_to_agent_management
```

External agent requirements:

- Users can invoke approved external agents from a channel, thread, document, List item, opportunity workspace, or workflow step.
- Before invocation, users can inspect agent owner, source system, purpose, permissions, data-access scope, allowed actions, risk level, and last evaluation summary.
- The agent can only receive context that the invoking user and current workspace are permitted to access.
- Agent output must retain source refs, run id, model/agent id, tool-use receipts, and human confirmation state.
- Ratings, critiques, recommendations, and improvement suggestions are captured in SignalHub and submitted to the canonical agent management path when they affect lifecycle or quality governance.
- Personal agent creation flows produce draft agent/workflow proposals rather than production agents.

## 8. External Commercial Platform Compatibility

Adapters should remain compatible with:

```text
Slack / Teams / Mattermost / Rocket.Chat
Jira / Plane / Linear / Feishu
GitHub / GitLab / CI/CD
Google Drive / Microsoft 365
observability systems
CRM / support systems
external agent marketplaces / internal agent catalogs
```

Adapter contract requirements:

```text
targetSystem
operation
actor/serviceAccount
permissionScope
payload schema version
sourceRefs
idempotencyKey
receipt
retry policy
callback signature
audit event
```

## 9. Acceptance Criteria

- Scanner result can become SignalCandidate with source refs and audit.
- OntoCore submission produces accepted/rejected sync receipt.
- DeliveryHub callback updates delivery projection without mutating project truth.
- External agent invocation is permission-scoped, auditable, and traceable to selected context.
- User feedback, recommendation, and improvement proposal records can be routed to the canonical agent management system.
- Adapter failures enter retry, blocked, or dead-letter states.
- Every integration call can be traced from UI artifact to source event and back.
