# SlackAppShell Specification

## Overview

- **Target file:** `src/components/slack/SlackApp.tsx`
- **Screenshot:** visual reference captured from Chrome foreground inspection; programmatic image save was blocked by an extension prompt.
- **Interaction model:** click-driven app shell with local state.

## DOM Structure

- Root full-height app container.
- Top command rail with navigation icon buttons, search trigger, AI/help/user buttons.
- Body grid containing workspace rail, sidebar, main channel pane, optional right panel.
- Workspace rail contains workspace avatar, primary nav icon buttons, spacer, admin/add/theme/profile controls.
- Sidebar contains workspace header, trial card, grouped nav rows, channels, DMs, apps, invite CTA.
- Main pane contains sticky channel header, view tabs, scrollable feed, and composer.
- Right panel contains detail header, trial notice, canvas title, tags, workflow/list cards.
- Search overlay and popovers render conditionally inside the app root.

## Computed Style Targets

### App Container
- height: `100vh`
- background: `#1a1d21`
- color: `#f8f8f8`
- font-family: system/Geist stack

### Top Rail
- height: `44px`
- background: purple gradient near `#4a154b`
- display: flex
- align-items: center
- padding: `0 12px`

### Workspace Rail
- width: `68px`
- background: `#2b0631`
- display: flex
- flex-direction: column
- align-items: center

### Sidebar
- width: `312px`
- background: `#3f0f3f`
- border-right: `1px solid rgba(255,255,255,0.12)`

### Main Pane
- background: `#1a1d21`
- min-width: `0`
- display: flex column

### Right Panel
- width: `390px`
- background: `#1a1d21`
- border-left: `1px solid #3a3d42`

## States & Behaviors

### Search Overlay
- Trigger: click top search field or `/` key when not typing.
- State A: overlay hidden.
- State B: centered command/search modal visible with dim backdrop.
- Transition: opacity/scale 150ms ease-out.

### Channel Selection
- Trigger: click channel or DM row.
- State A: previous channel row selected.
- State B: clicked row selected and main header/feed updates.
- Transition: background-color 150ms ease-out.

### Right Panel
- Trigger: channel detail/canvas click opens; close icon closes.
- State A: panel present at desktop width.
- State B: panel hidden; main pane expands.

### Composer
- Trigger: typing draft text.
- State A: send button disabled.
- State B: send button enabled; click appends local message.

## Text Content

Uses anonymized examples:
- Workspace: `guazi`
- Channel: `# 自营收车项目`
- Trial CTA: `试用期还剩 18 天`
- Navigation: `主页`, `私信`, `活动`, `文件`, `更多`, `管理员`
- Composer placeholder: `消息 # 自营收车项目`

## Assets

- No private image assets are embedded.
- Icons are Lucide React equivalents for Slack-like controls.

## Responsive Behavior

- **Desktop >= 1180px:** show workspace rail, sidebar, main pane, right panel.
- **Tablet < 1180px:** hide right panel unless explicitly opened.
- **Mobile < 760px:** narrow sidebar, compact labels, hide nonessential header actions.
