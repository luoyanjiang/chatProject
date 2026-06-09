# Slack List And Slash Input Specification

## Overview

- **Target file:** `src/components/slack/SlackApp.tsx`
- **Interaction model:** click and typed-command driven.
- **Reference:** Slack channel `新频道` at `https://app.slack.com/client/T0B7FLHJ1MW`, with `项目待办` selected.

## Slack List Structure

Observed accessibility tree:

- Container label: `项目待办 列表`
- Toolbar: channel actions and channel tabs.
- List actions: `更多列表操作`.
- List content:
  - Text field: `列表标题`, value `项目待办`
  - View toolbar:
    - `选择视图：所有项目`
    - `搜索`
    - `编辑视图`
  - `添加字段`
  - Table: `项目待办`
    - Columns: `已完成`, `名称`, `被分派人`, `截止日期`
    - Rows: checkbox state, name, assignee, due date
    - Sample row names: `无标题项目`, `q前期`
    - Sample due date: `2026/05/29`
  - Actions: `添加项目`, `添加项目至列表`

## Implemented List Behaviors

- Search filters list rows by name.
- Completion checkboxes toggle row done/undone.
- Add item creates a new `无标题项目` row.
- Due date cell uses a red pill when a date is present.
- Add field and edit view are present as visual controls.

## Slash Input: Message Composer

### Trigger

- Typing `/` opens a Slack-style shortcut menu.
- Typing `、` also opens it to mirror the observed Chinese input-method behavior.

### Menu Items

- `创建画板`
- `创建列表`
- `运行工作流程`
- `提醒`
- `投票`

### Selection Behavior

- Selecting an item inserts an appropriate draft command.
- A selected component preview appears above the composer controls.

## Slash Input: Canvas Editor

### Trigger

- The add-block row is now an actual input.
- Typing `/` or `、` opens the canvas block component menu.

### Menu Items

- `文本`
- `标题`
- `待办事项列表`
- `列表/表格`
- `工作流程`
- `文件或链接`

### Selection Behavior

- Selected blocks are inserted into the canvas content.
- Checklist blocks are interactive.
- Workflow blocks preserve ready/running/done state.
