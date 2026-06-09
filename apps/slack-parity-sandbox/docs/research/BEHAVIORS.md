# Slack App Behaviors

## Observed Live Interactions

- **Search:** The top rail search input opens Slack's global search surface.
- **Workspace switcher:** Workspace name has a popup menu affordance.
- **Sidebar rows:** Home, DMs, Activity, Files, More, and Admin expose tab-like selected states.
- **Channel rows:** Channel rows switch the main channel context. The selected channel uses a bright purple pill.
- **Channel header:** Channel title, invite, huddle, notification, search, and more actions are icon buttons.
- **View tabs:** Messages is selected; Add canvas and Files are secondary tabs.
- **Feed cards:** Message/file cards expose reaction and overflow controls.
- **Composer:** Formatting controls are toggles; send is disabled until content is present.
- **Composer formatting detail:** Live Slack exposes bold/italic/underline/strike/link/list/code controls as editor toggles above the text area. Activating a control keeps focus in the editor and changes subsequent/selected input.
- **Right panel:** Canvas/detail panel can be closed from the top right.
- **Notification banner:** Bottom banner has enable and close actions.
- **Canvas tab:** Channel tabs can switch from messages to canvas/list/docs/workflow surfaces without leaving the workspace shell.
- **Canvas editor:** Canvas exposes a sticky toolbar, paid-feature banner, cover image controls, editable title/body, embedded workflow blocks, checklist blocks, link preview blocks, comments, share menu, and more menu.
- **Canvas message card:** A channel canvas named `ww` appears as a message card in the feed. The channel does not default-open the canvas; it is opened from the message/card context and can then be shown in an adjacent details panel.
- **Add channel tab:** The plus button after the channel tabs is exposed as `添加和编辑频道标签` and opens options for adding related content surfaces such as canvas/list/files/workflows.
- **List tab:** `项目待办` opens a Slack List surface with a title field, view selector, search, edit-view/filter controls, add-field button, table columns, row checkboxes, due-date cells, and add-item actions.
- **Slash input:** In the live Slack message composer, `/` should trigger shortcuts. With the current Chinese input method, the same key first produced `、`, so the clone supports both `/` and `、` as slash-menu triggers.

## Implemented Clone Interactions

- Top search modal with recents and selectable suggestions.
- Workspace/nav active-state switching.
- Channel and DM selection with feed updates.
- Channel details panel open/close.
- Right canvas panel open/close with selected card details.
- Reaction toggles on feed items.
- Formatting toolbar applies markup to selected text or inserts editable placeholder text at the cursor, then returns focus to the composer.
- Composer draft input with enabled send state and local append.
- Add/menu popovers for composer actions and more actions.
- Notification banner close.
- Channel tab switching for `消息`, `我的画板`, `项目待办`, `项目文档`, and `工作流程`.
- Canvas cover edit menu, share popover, more menu, comments drawer, full-screen canvas mode, editable title/body, slash-style add-block menu, checklist toggles, and workflow run status.
- Slack List table for `项目待办`: view selector, search field, edit view, add field, completion checkboxes, assignee/date cells, and add item.
- Message composer slash menu: actual typed `/` or `、` opens selectable components such as canvas, list, workflow, reminder, and poll.
- Canvas editor input: typing ordinary text and pressing Enter inserts a paragraph block; typing `/` or `、` opens selectable blocks such as text, heading, checklist, table/list, workflow, and file/link; choosing table/list inserts a structured table block.
- Channel-tab plus menu opens an add-content menu for canvas, list, folder, and workflow.
- Right-side `ww` canvas panel is closed by default and opens only from a feed card interaction.

## Known Limitations

- The clone uses anonymized mock content rather than private workspace message text.
- It does not implement real Slack backend behavior, authentication, real-time events, huddles, file storage, or notifications.
- Pixel values are based on the inspected Slack desktop screen and accessibility tree where direct computed-style extraction was blocked by a Chrome extension prompt.
- Canvas edits are kept in local React state and reset on page reload.
