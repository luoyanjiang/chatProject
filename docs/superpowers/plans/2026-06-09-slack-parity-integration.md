# Slack Parity Integration Plan

**Goal:** Start integrating Slack-specific interaction behavior from `apps/slack-parity-sandbox` into the existing SignalHub app without replacing product-owned state or removing current advanced SignalHub capabilities.

**First slice:** Add Slack-style interaction chrome to the channel discussion surface:

- Composer formatting toolbar.
- Emoji, mention, shortcut, and clip panels.
- Channel search overlay.
- Notification banner.
- Toggleable right-side detail panel.

**Boundary:** Reuse existing SignalHub actions and state for messages, canvases, lists, workflow templates, huddle notes, and audit-backed behavior. Do not import Slack sandbox data as canonical product state.

## Tasks

- [x] Add Slack-style composer tool panels to `ChannelsView`.
- [x] Add channel search, notification, and right detail interactions to `ChannelsView`.
- [x] Add scoped CSS for the new interaction layer.
- [x] Add a UI regression test for the first integrated Slack interaction slice.
- [x] Run targeted tests, build, lint, and `git diff --check`.
- [x] Add Slack-style Workflow Builder trigger, step, variable, and publish review interactions.
- [x] Add Slack-style Huddle launcher with target picking, screen-source selection, and note generation handoff.
- [x] Add UI regression tests for Workflow Builder and Huddle launcher integration.
- [x] Add Slack-style Canvas share, comment dock, and document more-action entry layer.
- [x] Add Slack-style List action strip and field/view configuration side panel.
- [x] Add UI regression tests for Canvas and List integration.
- [x] Add Slack-style floating message toolbar for reactions, reply/thread, saved, later, and more actions.
- [x] Preserve SignalHub advanced message actions for discussion, document, List, signal, and audit-backed workflows.
- [x] Add UI regression tests for message toolbar integration.
- [x] Add Slack-style channel files/directory panel for attachments, shared links, canvases, Lists, and folders.
- [x] Add file-directory search, type filters, and detail preview without introducing a new canonical file store.
- [x] Add UI regression tests for file/directory integration.
- [x] Add Slack-style top command/search overlay wired to the existing SignalHub search index.
- [x] Support click and `/` keyboard opening with quick navigation to channels, DMs, activity/inbox, files/search, and Agent workspaces.
- [x] Add UI regression tests for command search query transfer and navigation.
- [x] Add Slack-style channel-header Huddle start and more-options entry points.
- [x] Add safe Huddle preview with mic/video/device/screen choices and handoff to existing meeting-note generation.
- [x] Add UI regression tests for header Huddle preview, options, and generated note status.
- [x] Add Slack-style member profile cards from the channel participants roster.
- [x] Add profile actions for DM draft, Huddle start intent, and member ID copy while preserving governance controls.
- [x] Add UI regression tests for member profile actions and existing permission profile access.
- [x] Add Slack-style channel-header more menu for details, notifications, links, files, tab management, move, and leave intents.
- [x] Wire safe channel-header menu actions to existing SignalHub detail, notification, files, Canvas, and Lists state.
- [x] Add UI regression tests for channel-header more menu actions and safe intent statuses.
- [x] Add Slack-style sidebar channel and group context menus.
- [x] Wire safe sidebar menu actions to existing channel selection, tree expansion, and governance status behavior.
- [x] Add UI regression tests for sidebar context menu actions.
- [x] Add Slack-style standalone Huddles primary workspace entry.
- [x] Reuse existing SignalHub Huddle note generation, List item generation, and opportunity draft actions from the standalone Huddles page.
- [x] Add UI regression tests for standalone Huddles launch and note creation.
- [x] Add Slack-style standalone Directory primary workspace entry for people, channels, and apps.
- [x] Reuse existing SignalHub channel, member, Agent, and governance state from the standalone Directory page.
- [x] Add UI regression tests for Directory filtering, detail preview, and channel navigation.
- [x] Add Slack-style clip recorder composer panel with video/audio safe preflight.
- [x] Support video mode selection, local screen-source confirmation, discard, upload intent, and draft insertion without calling browser media APIs.
- [x] Add UI regression tests for clip recorder mode, screen picker, audio preflight, and composer draft insertion.
- [x] Add Slack-style Send later composer menu with preset date/time selection.
- [x] Keep scheduled composer drafts local so they do not enter the channel message stream before user-controlled send semantics exist.
- [x] Add UI regression tests for schedule menu, draft clearing, scheduled preview, and cancel scheduling.
- [x] Add Slack-style composer Add menu for upload, Canvas, Workflow, and code snippet entry points.
- [x] Reuse existing SignalHub attachment, Canvas, and Workflow draft paths instead of introducing a parallel Slack store.
- [x] Add UI regression tests for the composer Add menu and snippet/Canvas draft insertion.
- [x] Add Slack-style workspace history controls for back, forward, and recent locations.
- [x] Reuse existing SignalHub workspace and channel-tab navigation state when restoring history entries.
- [x] Add UI regression tests for workspace back/forward and recent-location navigation.
- [x] Add Slackbot-style AI assistant popover in the top rail.
- [x] Wire assistant prompt suggestions to existing channel summary, inbox, and AI event surfaces.
- [x] Add UI regression tests for assistant prompt actions while preserving the existing AI event drawer.
- [x] Add Slack-style Help menu with docs, contact, and keyboard shortcut resources.
- [x] Keep Help, assistant, command search, and recent-location popovers mutually exclusive.
- [x] Add UI regression tests for Help menu resources and top-rail popover coexistence.
- [x] Add Slack-style channel notification menu with frequency, mentions, digest, and mute choices.
- [x] Preserve existing notification reminder copy while avoiding browser permission prompts.
- [x] Add UI regression tests for channel notification preference selection and close behavior.
- [x] Upgrade Slack-style channel detail panel with About, Members, Tabs, Integrations, and Settings sections.
- [x] Reuse existing SignalHub member governance, Canvas, List, Workflow, search, notification, and governance routes from detail tabs.
- [x] Add UI regression tests for channel detail tabs and Workflow draft routing.
- [x] Add Slack-style message emoji reaction picker with search, categories, and emoji reaction persistence.
- [x] Preserve existing semantic reactions such as like, seen, question, idea, and risk while supporting pure emoji keys.
- [x] Add UI regression tests for emoji reaction search, selection, and persistence.
