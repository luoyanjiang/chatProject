# 01 Workspace, Channels, Threads, And Tabs Requirements

## 1. Module Goal

Provide the Slack-like collaboration foundation for SignalHub: channels, threads, messages, participants, AI coworkers, tabs, pinned resources, and channel templates. The module exists to capture work context and weak signals, not to become the semantic source of truth.

## 2. Slack Reference

Slack’s channel model is the primary reference:

- Channels organize conversations around topics, projects, teams, or workstreams.
- Threads keep related replies attached to a source message.
- Tabs in the conversation header expose canvases, lists, workflows, messages, links, and files.
- Channel templates can pre-create canvases, lists, and workflows for a specific purpose.

Relevant Slack docs:

- [Create a channel](https://slack.com/help/articles/201402297-Create-a-channel)
- [Use threads to organize discussions](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions)
- [Add and manage tabs in channels and direct messages](https://slack.com/help/articles/32562841868307-Add-and-manage-tabs-in-channels-and-direct-messages)
- [Guide to Slack channel templates](https://slack.com/help/articles/33223290843667-Guide-to-Slack-channel-templates)

## 3. SignalHub Interpretation

SignalHub should borrow Slack’s interaction shape, then add opportunity-discovery structure:

- A channel is a conversation space and source boundary.
- A thread is the smallest discussion unit that can produce a SignalCandidate.
- A tab is the channel-level tool entry, not a lifecycle stage.
- A channel template can bundle channel Canvas, Lists, workflows, AI roles, and SignalHub review rules.
- Cross-channel evidence must remain permission scoped.

## 4. Primary Users

- Member: discuss, reply in threads, share links/files, mark messages as SignalCandidates.
- Channel manager: create channels, configure tabs, invite members and AI roles, manage templates.
- Business owner: monitor channel-derived opportunities and approve promotions.
- AI coworker: summarize, explain, suggest threads, detect possible SignalCandidates.
- Org admin: govern channel policies, default templates, retention, data access, and audit.

## 5. Core Requirements

### 5.1 Channel Creation

Fields:

```text
name
type: domain | topic | project | review | external-collab
description
default visibility
source sensitivity
channel manager ids
default AI participation mode
default template id
linked OntoCore domain refs
archive condition
```

Rules:

- AI may suggest a channel but cannot create a governed channel without human confirmation.
- Private channels must not expose raw messages outside their member scope.
- External collaboration channels require explicit source policy and guest visibility flags.
- Creating a channel from a template should instantiate tabs, default lists, default canvases, and default workflows.

### 5.2 Message And Thread Capture

Requirements:

- Every message keeps author, channel, optional thread root, source type, attachments, mentions, reactions, and created time.
- Threads can be opened in a side panel or focused view.
- A thread can be linked to a SignalCandidate, discussion, Canvas block, List item, decision draft, or source ref.
- AI summaries of a thread must show source messages or source refs.

### 5.3 Tabs And Channel Tools

Required tab types:

```text
Messages
Canvas
Lists
Workflows
Pins
Files/Links
Signal Radar
Opportunity Workspace
```

Rules:

- Tabs are tools, not lifecycle stages.
- Channel managers can restrict who can add, remove, reorder, and hide tabs.
- A tab may point to an existing artifact or create a new artifact.
- Hiding a tab does not delete the underlying artifact.
- Deleting a tab requires confirmation and must not bypass artifact-level deletion policy.

### 5.4 Channel Template

Template contents:

```text
default channel purpose
required tabs
canvas templates
list schemas and views
workflow shortcuts
default AI roles
SignalCandidate review policy
OntoCore sync policy
DeliveryHub callback policy
```

## 6. AI Behavior

Allowed:

- Suggest channel creation and naming.
- Suggest channel templates.
- Summarize active threads.
- Suggest message-to-thread cleanup.
- Suggest SignalCandidates from messages or threads.

Not allowed:

- Create or delete governed channels without approval.
- Grant itself channel access.
- Reveal cross-channel raw evidence without permission.
- Promote a thread to OntoCore semantic truth.

## 7. Data Objects

Existing compatible objects:

```text
Channel
ChannelMember
ChannelMessage
ChannelThread
ChannelDiscussion
ChannelPinnedItem
ChannelCanvas
ChannelList
AuditEvent
```

New or strengthened fields:

```text
Channel.defaultTemplateId
Channel.tabEditPolicy
Channel.sourceSensitivity
Channel.linkedOntoCoreRefs
ChannelThread.linkedSignalCandidateIds
ChannelThread.summarySourceRefs
ChannelTab.kind
ChannelTab.artifactRef
ChannelTab.visibility
ChannelTab.order
```

## 8. Permissions And Audit

- Channel create, archive, delete, member management, AI role management, tab management, and template application require audit events.
- Private channel management tools must not expose message/file contents to admins who lack channel access.
- Tab edits require either channel manager permission or an explicit channel setting that allows all members to edit.
- Message-to-SignalCandidate actions must record actor, message id, channel id, and idempotency key.

## 9. Acceptance Criteria

- User can create a channel from a template and see default tabs.
- User can reply in a thread and mark the thread or a message as a SignalCandidate.
- Channel manager can add, reorder, hide, or remove a tab without deleting the underlying artifact.
- Channel manager can restrict tab editing to managers.
- AI can summarize a channel/thread with source refs.
- Cross-channel users see only permission-safe summaries unless source access is approved.
