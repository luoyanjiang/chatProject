# Slack App Page Topology

Target: `https://app.slack.com/`

Inspection source: Chrome with an authenticated Slack workspace. Programmatic DOM extraction was partially blocked by an open Chrome extension prompt, so the topology combines Chrome accessibility-tree output with visual inspection of the live Slack channel screen.

## Top-Level Layout

- **Browser app shell:** Slack renders a single-page application with a full-height fixed viewport.
- **Top history/search rail:** 44px tall purple rail with back/forward/history controls, global search input, Slackbot AI/help controls, and user status.
- **Workspace rail:** 68px fixed left rail, dark purple, vertical workspace switcher and primary destinations.
- **Navigation sidebar:** 312px resizable sidebar, dark purple, workspace title, trial CTA, navigation rows, channel groups, DMs, apps, invite CTA, and unread mention pill.
- **Main channel view:** Flexible center pane with sticky channel header, tabs, scrollable message/file feed, and fixed composer.
- **Right details pane:** 390px right split pane showing selected canvas/file detail. It can be closed.
- **Bottom notification banner:** Fixed blue notification permission banner with enable and close actions.

## Section Order

1. Top command rail
2. Left workspace rail
3. Sidebar navigation and channel list
4. Channel header and tab strip
5. Message/file feed
6. Composer with formatting toolbar and send controls
7. Right canvas/details panel
8. Notification banner

## Interaction Models

- **Top search:** click-driven modal overlay with search suggestions and recents.
- **Primary nav:** click-driven active state switching for Home, DMs, Activity, Files, More, Admin.
- **Channel list:** click-driven selected channel state and message feed content swap.
- **Header details:** click-driven right detail panel open/close.
- **Message actions:** hover-revealed toolbar in Slack; clone keeps controls visible on hover-capable cards and supports reaction toggles.
- **Composer:** click/typing-driven draft state; formatting buttons toggle active state; send enables when draft has content.
- **Right panel:** close button hides split pane; canvas cards are selectable.
- **Bottom notification:** click closes banner.

## Responsive Behavior

- **Desktop:** full multi-pane Slack app shell.
- **Tablet:** right details pane hides by default and can be opened from channel detail controls.
- **Mobile:** workspace rail remains narrow, sidebar becomes horizontally compact, right panel is hidden, and main content occupies the remaining width.
