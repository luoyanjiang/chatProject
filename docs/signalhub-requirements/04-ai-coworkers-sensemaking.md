# 04 AI Coworkers And Sensemaking Requirements

## 1. Module Goal

Provide active AI coworkers that help members catch up, understand context, detect signals, and prepare high-quality drafts while preserving source refs, permissions, and human accountability.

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
- Recommend OntoCore queries.
- Recommend DeliveryHub follow-up review.

They cannot:

- Approve official opportunities or decisions.
- Mutate ontology or knowledge truth.
- Create project tasks directly.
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

## 5. Sensemaking Surfaces

### 5.1 Channel Summary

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

### 5.2 Daily Diff

Purpose:

```text
compare today with channel history
detect changed assumptions
detect topic heat
detect unresolved questions
suggest low-risk follow-up actions
```

### 5.3 AI Search And Answers

Requirements:

- Natural language query.
- Permission-aware result set.
- Answer with citations.
- Option to share answer into channel after review.
- Option to turn answer into a Canvas block, List item, or SignalCandidate.

### 5.4 Recap Queue

Users can subscribe to channels/topics for a daily recap. Recaps should:

- Avoid interrupting the main channel.
- Show sources.
- Allow removing channels from future recaps.
- Suggest SignalCandidates only as reviewable proposals.

## 6. AI Output Quality Rules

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

## 7. Acceptance Criteria

- User can summarize a channel/thread and inspect sources.
- User can ask a question and see cited sources.
- User can add a channel to Daily Diff/recap.
- AI can propose SignalCandidates without promoting them.
- AI role permissions are visible and auditable.
- AI output respects channel, private thread, and cross-channel permissions.
