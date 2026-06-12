# NexaOS Platform Boundary And Naming

## 1. Naming Decision

The overall platform name is `NexaOS`.

```text
NexaOS
  - SignalHub
  - OntoCore
  - DeliveryHub
```

The current repository represents `SignalHub`: the enterprise communication, signal discovery, and opportunity recognition product surface in NexaOS.

`Cognitive OS` remains a legacy working name in older docs, code paths, package names, and environment variables until a dedicated rename migration is completed. Product-facing language should use `SignalHub` from this point forward.

## 2. System Roles

| System | Product Role | Owns | Does Not Own |
| --- | --- | --- | --- |
| `SignalHub` | Enterprise communication, signal discovery, opportunity recognition, and AI-native organizational context hub | Channels, threads, messages, AI coworker participation, source governance, topic/domain context projections, external-system context surfacing, SignalCandidate review surface, opportunity workspace projections, canvas/argument/decision drafts, scanner intake UI, agent usage and feedback surfaces, OntoCore and DeliveryHub receipts | Official semantic truth, enterprise ontology, final Decision truth, action permission model, canonical agent registry/runtime/evaluation truth, project execution truth |
| `OntoCore` | Ontology, knowledge, decision, action, context, memory, and governance core | ReviewedSignal, Opportunity, BusinessCase, Decision, OntologyObject, OntologyLink, KnowledgePage, Memory, ActionType, ActionRequest, Policy, ContextPlan, Agent, Evaluation, Lineage, evidence/source refs, audit, integration contracts | Raw chat UX, channel notification behavior, project board execution |
| `DeliveryHub` | Project execution, R&D/production interface, delivery feedback ledger | Projects, issues, cycles, modules, milestones, tasks, assignees, due dates, release records, incidents, execution comments, delivery status, production feedback | Final semantic definition of Opportunity, official enterprise knowledge, action governance, ontology lifecycle |

Short rule:

```text
SignalHub discovers.
OntoCore decides and governs.
DeliveryHub commits, executes, and feeds back.
```

## 3. Operating Loop

```text
Conversation / scan / callback
  -> SignalCandidate in SignalHub
  -> ReviewedSignal in OntoCore
  -> Opportunity in OntoCore, displayed and worked through SignalHub
  -> Canvas / argument / business case drafts in SignalHub
  -> BusinessCase and Decision in OntoCore
  -> Project brief / action request through OntoCore policy
  -> Project and execution state in DeliveryHub
  -> release, outcome, retrospective, and learning feedback
  -> OntoCore knowledge, memory, lineage, and evaluation updates
```

The loop is one operating system, not three tightly coupled apps. Cross-system writes must go through stable contracts, policy checks, action requests, receipts, callbacks, and audit trails.

## 4. SignalHub Boundary

SignalHub owns communication and discovery work:

- Channel, thread, message, direct message, reaction, mention, attachment, notification, and bot command surfaces.
- AI coworker participation, slash commands, channel summaries, channel Canvas, channel Lists, and discussion tools.
- AI-native organization context hub surfaces that connect conversations, documents, Lists, scanner outputs, DeliveryHub callbacks, OntoCore refs, and external system records by topic, domain, opportunity, person, and workflow context.
- User-facing agent usage surfaces, including invoking internal or external agents inside channels, documents, threads, Lists, and opportunity workspaces.
- Group interaction surfaces for agent evaluation, improvement suggestions, recommendations, and usage feedback.
- Friendly personal-agent-workflow creation surfaces that help users describe, test, and submit agent ideas or workflows.
- SignalCandidate creation from messages, external scanner callbacks, knowledge callbacks, manual marks, and daily diffs.
- Review queues, duplicate/cluster suggestions, permission-scoped previews, and human confirmation flows.
- Opportunity workspace projections that let users frame, argue, and prepare decisions around OntoCore Opportunity refs.
- Draft artifacts such as canvas sections, claim drafts, business case drafts, decision drafts, knowledge proposals, ontology proposals, and action request intents.
- Receipts and callbacks from OntoCore, DeliveryHub, scanners, and external services.

SignalHub must not become the canonical owner of:

- ReviewedSignal, Opportunity, BusinessCase, or Decision as enterprise semantic truth.
- Ontology object types, ontology objects, ontology links, official wiki pages, or durable enterprise memory.
- Agent execution permissions, model routing policy, action validation, action apply/rollback, or company-level governance.
- Canonical agent registry, agent runtime credentials, model routing policy, evaluation truth, agent version lifecycle, or organization-wide agent recommendation authority.
- Project, issue, cycle, release, incident, or delivery status as execution truth.

## 5. OntoCore Boundary

OntoCore is both the business center and the technical core boundary for NexaOS. It should be independently deployable from SignalHub and DeliveryHub.

Core service responsibilities:

- Tenant, organization, user, group, service account, identity, SSO, and SCIM/OIDC/SAML integration.
- Authorization and policy decisions across messages, sources, objects, projects, memory, actions, agents, and releases.
- Ontology object types, objects, links, lifecycle, object views, functions, and governed actions.
- Evidence and source references to messages, documents, files, code, issues, metrics, and external records.
- Immutable event/audit log, lineage, impact analysis, workflow state, retries, timeouts, and durable action execution.
- Permission-aware search/retrieval, context engineering, memory promotion/invalidation, model gateway, agent registry/runtime, integration hub, evaluation, and observability.
- Agent lifecycle governance, including canonical agent definitions, external agent onboarding, runtime authorization, evaluation records, improvement acceptance, versioning, and deprecation.

OntoCore can expose product surfaces for ontology, knowledge, decisions, action governance, and context, but those surfaces should still consume the independent core service layer rather than depending on SignalHub or DeliveryHub internals.

## 6. DeliveryHub Boundary

DeliveryHub owns execution and production feedback:

- Project, issue, milestone, module, cycle, task, assignment, due date, status, project docs, and execution comments.
- Requirement decomposition, issue creation, delivery risk, dependency tracking, release linkage, incident linkage, and retrospective capture.
- Synchronization with Jira, Plane, Linear, GitHub, GitLab, CI/CD, observability, and production systems.

DeliveryHub calls OntoCore for:

```text
ApprovedOpportunity -> project brief
Decision -> implementation commitment
Requirement -> issue/epic proposal
IssueStatusChanged -> ontology project status update
Release -> outcome metric update
Retrospective -> learning / KnowledgePR / MemoryObservation proposal
```

DeliveryHub does not define what an Opportunity means. It implements an approved decision and reports what happened.

## 7. Current Repo Naming Rule

For implementation continuity:

- Keep `apps/cognitive-os`, `VITE_COGNITIVE_OS_*`, existing API routes, and package names until a planned rename migration.
- Use `SignalHub` in new product docs, UI copy, design plans, and architecture decisions.
- When older docs say `Cognitive OS`, interpret it as the previous name for `SignalHub` unless the text is describing the broader NexaOS operating loop.
- New boundaries must use `OntoCore` for ontology, knowledge, decision, action, memory, governance, and policy truth.
- New boundaries must use `DeliveryHub` for project execution, delivery status, release, incident, and production feedback truth.
