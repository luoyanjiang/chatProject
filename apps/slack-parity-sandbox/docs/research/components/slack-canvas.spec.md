# SlackCanvas Specification

## Overview

- **Target file:** `src/components/slack/SlackApp.tsx`
- **Interaction model:** click-driven, local editor state.
- **Reference:** authenticated Slack channel at `https://app.slack.com/client/T0B7FLHJ1MW` with the `我的画板` tab selected.

## DOM Structure

- Sticky canvas toolbar with title, comment button, share button, full-screen button, and more menu.
- Paid-feature trial banner.
- Cover image region with `编辑` and `重新调整位置` controls.
- Editable document area:
  - H1 title input.
  - Textarea body/intro.
  - Heading block.
  - Paragraph block.
  - Workflow card block.
  - Checklist card block.
  - Canvas-link preview block.
  - Slash/add-block menu.
- Optional comments drawer.
- Optional full-screen overlay that preserves the same editor state.

## States & Behaviors

### Channel View Tabs

- **Trigger:** Click `消息`, `我的画板`, `项目待办`, `项目文档`, or `工作流程`.
- **State A:** Previous tab selected.
- **State B:** New tab selected; main pane swaps content while top workspace shell remains.

### Cover Menu

- **Trigger:** Click `编辑` on the cover.
- **State A:** Menu hidden.
- **State B:** Menu with upload/illustration/reposition/remove options.

### Share Menu

- **Trigger:** Click `分享`.
- **State B:** Popover with invite field, workspace permission row, and copy-link button.

### Full-Screen Canvas

- **Trigger:** Click full-screen icon or right-panel canvas card.
- **State B:** Full viewport canvas overlay with toolbar and editable content.
- **Exit:** `返回频道` or close icon.

### Slash Menu

- **Trigger:** Click add-block row.
- **State B:** Menu with title/list/checklist/workflow/file choices.
- **Checklist action:** Adds a local checklist block.

### Text Selection Toolbar

- **Trigger:** Select text in the canvas title or intro/body textarea.
- **State B:** Floating toolbar appears with bold, link, comment, and copy actions.
- **Mutation:** Bold/link/comment actions rewrite the selected local title/body text; copy closes the toolbar without touching the OS clipboard.

### Block Selection Toolbar

- **Trigger:** Click a canvas block.
- **State B:** Block receives a blue focus outline and toolbar with edit, insert, duplicate, copy link, comment, and delete controls.
- **Insert path:** `Select block > + > slash component > inserted directly after selected block`.
- **Edit path:** `Select block > pen > inline editor`; text, headings, workflow title/subtitle, canvas link title/subtitle, checklist title/items, and table title/cells are editable.

### Checklist

- **Trigger:** Click checklist row.
- **State B:** Row toggles done/undone with check icon and line-through text.
- **Edit:** In edit mode, checklist labels can be typed directly and a new checklist item can be added.

### Workflow

- **Trigger:** Click `开始工作流程`.
- **State sequence:** `ready` → `running` → `done`.

### Table

- **Trigger:** Select table block, then click edit.
- **State B:** Header and cells become editable inputs.
- **Mutation:** Add row and add column buttons append local table structure.

## Responsive Behavior

- Desktop shows the canvas within the main pane and can open a full-screen overlay.
- Tablet/mobile keep the editor scrollable and hide the right panel by inherited app-shell rules.
