# 02 Channel Tools: Canvas And Lists Requirements

## 1. Module Goal

Provide Slack-like channel tools for durable context and lightweight structured work. Canvas and Lists are tools inside channels and opportunity workspaces; they are not lifecycle stages and they are not OntoCore semantic truth.

## 2. Slack Reference

Slack Canvas is the reference for rich, shareable, fully formatted working documents that can be added to a channel or DM tab. Slack Lists is the reference for lightweight task/work tracking with items, fields, views, filters, table/board layouts, comments, subtasks, and message-to-list capture.

Relevant Slack docs:

- [Use a canvas in Slack](https://slack.com/help/articles/203950418-Use-a-canvas-in-Slack)
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack)
- [Discover ways to use lists in Slack](https://slack.com/help/articles/29269916669331-Discover-ways-to-use-lists-in-Slack)
- [Add and manage tabs in channels and direct messages](https://slack.com/help/articles/32562841868307-Add-and-manage-tabs-in-channels-and-direct-messages)
- [Guide to Slack channel templates](https://slack.com/help/articles/33223290843667-Guide-to-Slack-channel-templates)

## 3. Product Positioning

Canvas answers: “What durable context should people read and edit together?”

Lists answer: “What lightweight structured rows should people collect, triage, and discuss?”

SignalHub adds:

- Source refs from messages, threads, signals, opportunities, OntoCore refs, and DeliveryHub callbacks.
- Slash command insertion using `/`.
- AI-assisted drafts with source visibility.
- Human checkpoints before anything becomes OntoCore canonical truth.

## 4. Canvas Requirements

### 4.1 Canvas Types

```text
Channel Canvas
Opportunity Canvas Draft
Decision Memo Draft
Review/Learning Canvas
Huddle Notes Canvas
```

### 4.2 Canvas Blocks

Supported blocks:

```text
text
heading_1
heading_2
bullet_list
numbered_list
todo
quote
divider_hidden_by_default
table_reference
list_reference
message_reference
source_ref
decision_draft_ref
ontocore_ref
delivery_ref
```

Rules:

- Block insertion uses `/` command menu, aligned with Slack/Notion/Feishu behavior.
- The UI should not show artificial numbered phase separators.
- Source refs should be visible as compact chips, not repeated metadata blocks.
- AI-drafted content must label whether it is evidence-backed, inferred, missing evidence, or human supplied.

### 4.3 Canvas Sharing And Permissions

- A Canvas can be channel-bound, workspace-visible, private, or linked to an Opportunity workspace.
- Sharing into a channel creates a message with preview and permission summary.
- A Canvas added to a channel tab should review permissions before sharing.
- Deleting a Canvas requires confirmation and keeps audit records.

## 5. Lists Requirements

### 5.1 List Components

Use Slack’s mental model:

```text
Items
Subtasks
Fields
Views
Filters
Table layout
Board layout
Item thread
Version history
Archive / restore
```

### 5.2 Field Management

Required field types:

```text
text
long_text
single_select
multi_select
people
date
checkbox
number
url
source_ref
ontocore_ref
delivery_ref
```

Interactions:

- Add field from the right side of the header row inside the dark editing region.
- Click a field name to open a menu with edit, type, hide, and delete actions.
- Deleting a field must require confirmation.
- Date fields open a calendar picker and allow clearing the value.
- Field menus close when clicking elsewhere.
- Field schema changes write audit events and version history.

### 5.3 Item Management

Requirements:

- Add item at bottom or through message action.
- Add message to selected list, because a channel can own multiple lists.
- Every item can open a detail panel with fields, source refs, and item thread.
- Item deletion and archive are separate actions.
- Deleting an item requires confirmation; archiving can be reversible.
- Subtasks inherit parent schema but can have distinct assignee and due date.

### 5.4 Views

Required views:

```text
All items
My items
By status
By owner
Board by status
Archived
Custom saved view
```

Rules:

- Views store filters, sort, hidden fields, layout, and grouping.
- A list owner can set the default view.
- Users can switch views without changing underlying data.

### 5.5 Workflow And Automation

Slack allows forms/workflows to submit list items. SignalHub should support:

```text
message action -> add to list
/list -> create item
workflow form -> create item
SignalCandidate review -> create item
Delivery callback -> create item
```

Automation must remain an intent until permission and policy checks pass.

## 6. Boundary Rules

- Lists are lightweight coordination surfaces, not DeliveryHub task truth.
- Canvas content is draft/context, not OntoCore official knowledge.
- Source refs must be preserved when content moves between message, Canvas, List, and Opportunity workspace.
- OntoCore refs are displayed and cited, not locally mutated.

## 7. Acceptance Criteria

- User can create a Canvas or List from a channel tab.
- User can insert Canvas blocks with `/`.
- User can add/delete List fields with confirmation and audit.
- Date field opens a calendar picker and can be cleared.
- User can add a channel message to one selected list among multiple lists.
- Item thread preserves discussion around the item.
- Canvas/List permissions are reviewed before channel sharing.
