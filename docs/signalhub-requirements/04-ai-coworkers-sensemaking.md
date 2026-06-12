# 04 AI Coworkers And Sensemaking Requirements

## 1. Module Goal

Provide active AI coworkers that help members catch up, understand context, detect signals, and prepare high-quality drafts while preserving source refs, permissions, and human accountability.

This module also defines SignalHub as the user-facing AI-native organizational context hub. Users should be able to bring internal and external agents into shared work contexts, use them against topic/domain/opportunity context, evaluate their usefulness through group interaction, recommend them to other teams, and create personal agent workflow proposals without directly owning canonical agent management.

## 2. Slack Reference

Slack AI is the closest interaction reference:

- Conversation summaries for channels, DMs, and threads.
- Search answers with citations to source messages or files.
- Daily recaps for channels the user wants to monitor.
- File summaries, translations, message explanations, canvas generation, and huddle notes.
- AI output is limited to information available to the user.

Relevant Slack docs:

- [Guide to Slack AI features](https://slack.com/help/articles/25076892548883-Guide-to-AI-features-in-Slack)
- [Use AI to take huddle notes in Slack](https://slack.com/help/articles/31377193680019-Use-AI-to-take-huddle-notes-in-Slack)

## 3. SignalHub Differentiation

Slack AI helps users catch up and search. SignalHub AI coworkers go further by participating in the Signal -> Opportunity -> Decision prep loop while staying below OntoCore canonical authority.

AI coworkers can:

- Summarize conversation.
- Explain messages.
- Identify SignalCandidates.
- Draft Canvas/List/BusinessCase/Decision content.
- Connect scattered records by topic, domain, opportunity, person, source, and workflow context.
- Invoke approved external AI agents from channel, document, thread, List, or opportunity surfaces.
- Collect user ratings, critiques, improvement suggestions, and recommendations for agents after real use.
- Help users create personal agent workflow proposals from repeated work patterns.
- Recommend OntoCore queries.
- Recommend DeliveryHub follow-up review.

They cannot:

- Approve official opportunities or decisions.
- Mutate ontology or knowledge truth.
- Create project tasks directly.
- Register, version, publish, deprecate, or permission production agents directly.
- Override canonical agent evaluation or organization-wide recommendation policy.
- Override source permissions.

## 4. AI Roles

Required roles:

```text
Expert Coworker
Facilitator
Signal Scout
Opportunity Analyst
Decision Facilitator
Researcher
Risk Reviewer
OntoCore Liaison
Delivery Liaison
Governance Observer
```

Each role has:

```text
role id
display name
purpose
allowed actions
blocked actions
default channels
tool access
risk threshold
handoff target
audit actor id
```

## 5. Organization Context Hub And Agent Evolution Surface

SignalHub should make organizational context usable by humans and agents without becoming the source of truth for every connected system.

Context hub requirements:

- Connect messages, threads, documents, Lists, external scanner records, OntoCore refs, DeliveryHub callbacks, files, and external tool records by shared topics, domains, opportunities, people, and workflows.
- Show context as permission-scoped projections with source refs, not copied canonical truth.
- Let users open a topic or domain context and see related conversations, documents, Lists, decisions, delivery feedback, and active agents.
- Let AI agents consume only the context the user and channel are allowed to see.
- Preserve enough provenance for every answer, draft, or action suggestion to be traced back to original sources.

External agent usage requirements:

- Let users invoke approved external agents inside channels, documents, threads, Lists, opportunity workspaces, and workflow steps.
- Show an agent's owner, source system, permissions, allowed actions, risk level, last evaluation state, and data-access scope before use.
- Route tool use, memory access, model access, and cross-system writes through OntoCore or the dedicated agent management system.
- Store SignalHub-side interaction records, user feedback, recommendations, and source refs.

Agent evaluation and improvement requirements:

- Allow users to rate an agent response as useful, incorrect, unsafe, incomplete, or reusable.
- Allow group discussions to attach improvement suggestions to a specific agent run.
- Allow teams to recommend an agent to a channel, topic, domain, or workflow template.
- Convert repeated user corrections into improvement proposals for the canonical agent management system.
- Keep evaluation truth, benchmark results, version approval, and rollout governance outside SignalHub.

Personal agent creation requirements:

- Let users describe a repeated workflow and turn it into a draft personal agent or agent workflow proposal.
- Support guided setup: purpose, trigger, context sources, allowed actions, output format, human approval points, and evaluation criteria.
- Provide a test surface using SignalHub context before submitting the agent proposal.
- Submit the resulting proposal to OntoCore or the agent management system for policy review, runtime setup, versioning, and publication.

## 6. Sensemaking Surfaces

### 6.1 Channel Summary

Options:

```text
unread only
last 24 hours
last 7 days
custom range
thread-only
source-filtered
```

Output:

```text
what changed
open questions
disagreements
decisions mentioned
possible SignalCandidates
source refs
```

### 6.2 Daily Diff

Purpose:

```text
compare today with channel history
detect changed assumptions
detect topic heat
detect unresolved questions
suggest low-risk follow-up actions
```

### 6.3 AI Search And Answers

Requirements:

- Natural language query.
- Permission-aware result set.
- Answer with citations.
- Option to share answer into channel after review.
- Option to turn answer into a Canvas block, List item, or SignalCandidate.

### 6.4 Recap Queue

Users can subscribe to channels/topics for a daily recap. Recaps should:

- Avoid interrupting the main channel.
- Show sources.
- Allow removing channels from future recaps.
- Suggest SignalCandidates only as reviewable proposals.

## 7. AI Output Quality Rules

Every AI output must classify content:

```text
directly sourced
AI inference
missing evidence
human supplied
OntoCore returned
DeliveryHub returned
```

Every recommendation must include:

```text
why this matters
source refs
confidence
risk level
recommended next action
human checkpoint
```

## 8. Acceptance Criteria

- User can summarize a channel/thread and inspect sources.
- User can ask a question and see cited sources.
- User can add a channel to Daily Diff/recap.
- AI can propose SignalCandidates without promoting them.
- AI role permissions are visible and auditable.
- AI output respects channel, private thread, and cross-channel permissions.
- User can open a topic/domain context and see connected records across conversations, documents, Lists, external source results, OntoCore refs, and DeliveryHub feedback.
- User can invoke an approved external agent from a work context and see its source, owner, permissions, risk level, and data-access scope.
- Users can rate an agent run, discuss improvement suggestions, and recommend an agent to a channel/topic/domain/workflow.
- User can draft a personal agent workflow proposal, test it against permitted SignalHub context, and submit it to the canonical agent management path.
