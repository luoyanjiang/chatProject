# Slack Interaction Crawl - 4-Level Drilldown

Captured on 2026-06-08 15:51 CST from the authenticated Slack workspace in Chrome.

## Safety Rule

- Open menus, popovers, drawers, tabs, and confirmation dialogs.
- Do not complete destructive, billing, invite, delete, publish, or send-message actions.
- When a flow reaches a final submit/destructive action, record the dialog and stop at that layer.

## Crawl Format

- Path: `L1 > L2 > L3 > L4`
- Trigger: click, type, hover, focus, keyboard.
- Observed: visible state, labels, controls, and follow-on affordances.
- Clone action: implemented, todo, or not applicable.

## Root: Slack Workspace Shell

Status: first visible-channel sweep complete; deeper modal sweeps in progress.

## Visible Clickable Inventory: `#自营收车项目`

### Top Rail

- Path: `Workspace > History nav > Back/Forward/History`
  - Trigger: click.
  - Observed: browser-like Slack history controls; forward can be disabled; history opens a recent-location menu.
  - Clone action: add history popover/state.
- Path: `Workspace > Search > Search field > Results`
  - Trigger: click search.
  - Observed: global search overlay/field; results include recent/suggested Slack destinations.
  - Clone action: already has search overlay; deepen with filters and recent results.
- Path: `Workspace > Slackbot AI > AI panel > prompt suggestions`
  - Trigger: click Slackbot AI.
  - Observed: AI assistant entry in top rail.
  - Clone action: add assistant popover.
- Path: `Workspace > Help > help menu > docs/contact/shortcuts`
  - Trigger: click help.
  - Observed: help icon opens support resources.
  - Clone action: add help menu.

### Left Navigation

- Path: `Workspace nav > Home > Sidebar section > Channel row`
  - Observed: selected home state; sidebar shows `消息列`, `抱团`, `目录`, `已加星标`, `频道`, `私信`, `代理与应用`.
  - Clone action: expand nav destinations beyond active-state only.
- Path: `Workspace header > guazi dropdown > workspace menu > preferences/settings`
  - Trigger: left-click workspace name.
  - Observed: workspace switch/action affordance beside workspace name.
  - Clone action: sidebar workspace menu added.
- Path: `Workspace header > guazi dropdown > context menu > copy/settings/more`
  - Trigger: right-click workspace name.
  - Observed: context behavior expected for Slack side items.
  - Clone action: sidebar context menu added.
- Path: `Workspace header > Manage sidebar > sidebar settings > nested confirmation`
  - Trigger: click gear.
  - Observed: manage/sidebar customization affordance.
  - Clone action: sidebar drilldown menu added.
- Path: `Workspace header > New message > compose target > message composer`
  - Trigger: click pencil.
  - Observed: new message shortcut.
  - Clone action: sidebar drilldown menu added.
- Path: `Trial card > plan details > invite/benefits/contact sales > confirm-before-action`
  - Trigger: click trial card and right-click card.
  - Observed: plan/trial surface in screenshot.
  - Clone action: trial drilldown and context menu added.
- Path: `Left rail > Home/DM/Activity/Files/More/Admin > destination surface > nested row`
  - Trigger: click left rail icons.
  - Observed: icon rail switches major Slack destinations.
  - Clone action: active-state exists; deeper destination panels still todo.
- Path: `Utility rows > 抱团/目录 > open utility > recent/items/settings`
  - Trigger: click or right-click utility row.
  - Observed: rows are first-class navigation items.
  - Clone action: left-click now navigates to the matching utility detail page (`抱团` or `目录`); right-click opens the 4-layer context drilldown menu.
- Path: `Utility rows > 抱团 > Huddles page > paid info / DM suggestions / channel suggestions`
  - Trigger: left-click `抱团`.
  - Observed: main view title is `抱团`; top-right action is `+ 新抱团`; content has a professional-plan notice (`支持 AI 笔记的群会议是付费功能... 6 月 26 日... 了解更多`), a `私信` section with a large DM card (`輪囬`, offline status, `发起抱团`), and a `频道` section with rows `#社交`, `#所有-guazi`, `#新频道`, each exposing `发起抱团`.
  - Clone action: implemented as the default huddles detail page with left-click entry from the sidebar.
- Path: `抱团 > 了解更多 > 专业套餐权益 > compare/manage/features/help`
  - Trigger: click `了解更多`.
  - Observed: Slack navigates to `关于 专业套餐 的所有信息`; header actions include `比较套餐` and `管理套餐`; hero explains trial ending on `6 月 26 日`; feature cards include `无限量的消息和文件历史记录`, `AI 对话摘要`, `带 AI 笔记功能的群组会议`, and `与外部组织安全地开展合作`; article filters include `全部`, `AI`, `工作效率与协作`, `自动化`; final CTA is `还需要其他帮助吗？`.
  - Clone action: implemented as a safe in-app benefits detail surface; upgrade/manage/final billing actions stop at a confirmation/info layer.
- Path: `抱团 > 新抱团 > 发起抱团 modal > search results`
  - Trigger: click `+ 新抱团`, type in `按名称搜索`.
  - Observed: modal title `发起抱团`; subtitle `查找要进行抱团的人员或频道`; search combo placeholder `按名称搜索`; paid note `两人以上的抱团是一项付费功能，可在 6 月 26 日前免费试用。`; `频道` tab; footer buttons `取消` and disabled `发起抱团`. Typing a matching query shows selectable people/channels; typing a non-match eventually shows `项目不存在`.
  - Clone action: implemented with searchable suggestions, no-result state, and disabled submit until a target is selected.
- Path: `抱团 > 私信卡 发起抱团 > modal with member token > confirmation-before-start`
  - Trigger: click DM suggestion card/button.
  - Observed: same modal opens with a selected member token (`輪囬`, avatar, remove `x`); `发起抱团` becomes green/enabled.
  - Clone action: implemented; clicking the enabled button opens a safe pre-start layer instead of starting a real huddle.
- Path: `抱团 > 频道行 发起抱团 > modal with channel token > add more channels`
  - Trigger: click a channel suggestion row/button.
  - Observed: same modal opens with selected channel token (`# 社交`); the `频道` tab stays selected and lists additional channels such as `# 新频道` and `# 自营收车项目`; `发起抱团` is enabled.
  - Clone action: implemented with channel tokens, additional channel suggestions, and safe confirmation-before-start.
- Path: `抱团 content > right-click DM/channel suggestion > browser default menu`
  - Trigger: right-click content cards/rows.
  - Observed: no Slack custom context menu appeared; Chrome default menu opened.
  - Clone action: content suggestions intentionally use only left-click/focus/hover interactions; sidebar utility row still has Slack-style right-click drilldown.
- Path: `Starred > starred list > add current channel/manage/clear > confirm-before-action`
  - Trigger: click or right-click starred row.
  - Observed: starred area includes empty-state text/drop target.
  - Clone action: starred drilldown and right-click context menu added.
- Path: `Section header > 频道/私信/代理与应用 > fold/edit/sort/hide`
  - Trigger: click or right-click section label.
  - Observed: section headers are interactive and collapsible.
  - Clone action: section drilldown and context menu added.
- Path: `Sidebar > Channel group > Channel row > Channel page`
  - Observed: rows include `社交`, `所有-guazi`, `新频道`, `自营收车项目`; selected row uses purple highlight.
  - Clone action: implemented channel switching.
- Path: `Sidebar > Channel row right-click > channel context menu > details/notifications/copy/move`
  - Trigger: right-click channel row.
  - Observed: channel rows support context actions in Slack.
  - Clone action: channel right-click context menu added.
- Path: `Sidebar > 添加频道 > menu > create/browse channel`
  - Trigger: click `添加频道`.
  - Observed: popup entry for adding channels.
  - Clone action: add-channel drilldown and right-click context menu added.
- Path: `Sidebar > 私信 > invite people > invite modal > send/close`
  - Trigger: click `邀请人员`.
  - Observed: invite flow opens modal; stop before final send.
  - Clone action: invite drilldown added.
- Path: `Sidebar > DM row right-click > profile/huddle/notifications > confirm-before-action`
  - Trigger: right-click DM row.
  - Observed: DM rows expose member/profile actions.
  - Clone action: DM context menu added.
- Path: `Sidebar > 代理与应用 > app row > app conversation`
  - Observed: apps include Forms, Slackbot, workflow/list app.
  - Clone action: implemented app rows; app context menu added.
- Path: `Invite team card > invite members > email/link/guest/default channel > final send`
  - Trigger: click bottom invite CTA.
  - Observed: invite card appears at bottom of sidebar.
  - Clone action: invite drilldown added; final send not executed.
- Path: `Unread mentions > next unread > filters > mark read/settings`
  - Trigger: click or right-click unread mentions bar.
  - Observed: bottom unread mention shortcut.
  - Clone action: unread drilldown and context menu added.

### Channel Header

- Path: `Channel header > Channel title/details > Details panel > About/Members/Tabs`
  - Trigger: click `#自营收车项目` details button.
  - Observed: details affordance visible in main toolbar.
  - Clone action: add details drawer, not just right panel toggle.
- Path: `Channel header > Invite team members > Invite modal > email/channel/final send`
  - Trigger: click invite.
  - Observed: invite entry in header; stop before final send.
  - Clone action: add invite modal.
- Path: `Channel header > Huddle > Huddle popover > start/options`
  - Trigger: click huddle start or options.
  - Observed: huddle controls in header include `开始在 新频道 中抱团` and `更多抱团选项`; start is a live action, do not execute.
  - Real capture update: clicking start opens a separate `Slack - 抱团预览` window with `麦克风`, `视频`, device selectors, `取消`, and `发起抱团`.
  - Clone action: huddle start should model preview, live huddle controls, and post-huddle system message.
- Path: `Channel header > Huddle preview/live huddle > 共享屏幕 > screen/window/tab picker`
  - Trigger: click `共享屏幕设置`.
  - Observed: this is a permission-sensitive live action in Slack; stop before browser or OS share prompt.
  - Real capture update: Chrome dialog is titled `选择要与“app.slack.com”分享的内容`; tabs are `Chrome 标签页`, `窗口`, `整个屏幕`; tab sharing includes `同时分享标签页中的音频`, full-screen sharing includes `同时分享系统音频`.
  - Clone action: implemented a safe picker with matching source tabs and audio-sharing toggles.
- Path: `Channel header > Notifications > notification menu > mute/frequency`
  - Trigger: click notification.
  - Observed: notification button opens channel notification preferences.
  - Clone action: add notification menu.
- Path: `Channel header > Search in channel > search overlay > scoped filters`
  - Trigger: click channel search.
  - Observed: scoped channel search.
  - Clone action: search overlay should reflect scoped channel.
- Path: `Channel header > More actions > channel menu > edit/copy/move/leave`
  - Trigger: click more.
  - Observed: overflow menu for channel actions.
  - Clone action: deepen current `more` menu.

### Channel Tabs

- Path: `Tabs > Messages > message feed > composer`
  - Observed: default view with messages and composer.
  - Clone action: implemented.
- Path: `Tabs > 添加画板 / 文件 / plus > add/edit channel tabs > content surfaces`
  - Observed: Slack exposes add/edit tabs as a popover; visible surfaces include canvas/list/folder/file.
  - Clone action: implemented plus menu; continue deepening.

### Message Feed

- Path: `Message card > ww canvas card > document link > canvas detail`
  - Trigger: click `ww` card or document link.
  - Observed: `ww` appears as a feed canvas card; it is not open by default.
  - Clone action: implemented default-closed right panel; card opens panel.
- Path: `Message card > reactions > reaction button > toggled reaction`
  - Trigger: click existing reaction.
  - Observed: existing emoji reactions are toggle buttons.
  - Clone action: implemented reaction toggles.
- Path: `Message card > add reaction > emoji picker > emoji category/search`
  - Trigger: click `添加表情回复...`.
  - Observed: opens emoji picker.
  - Clone action: add emoji picker for feed and composer.
- Path: `Message card > replies count > message thread > thread composer`
  - Trigger: click `2 条回复`.
  - Observed: opens message thread/side panel; includes reply list and reply composer.
  - Clone action: add thread panel.
- Path: `File/image card > collapse image > open image > more actions`
  - Trigger: click image collapse/open/more.
  - Observed: Slack file card has collapse/open/more controls.
  - Clone action: add file-card popover state.

### Composer

- Path: `Composer > Formatting toolbar > toggle button > selected text/editor state`
  - Observed: bold/italic/underline/strike/link/ordered-list/bullet-list/quote/code/code-block are toggles.
  - Clone action: partially implemented text markup; add ordered/bullet/quote/code-block variants.
- Path: `Composer > Add > attachment menu > file/canvas/workflow/snippet`
  - Observed: plus button opens attach/add menu.
  - Clone action: existing add menu; deepen nested options.
- Path: `Composer > Show formatting > toolbar visibility`
  - Observed: `Aa` toggles formatting toolbar.
  - Clone action: add toolbar visibility toggle.
- Path: `Composer > Emoji > emoji picker > choose/search/category`
  - Observed: emoji button opens picker.
  - Clone action: add emoji picker.
- Path: `Composer > Mention > people/channel suggestions`
  - Observed: mention button opens member/channel suggestion flow.
  - Clone action: add mention menu.
- Path: `Composer > Video/audio clip > recorder modal > stop/discard`
  - Observed: recorder buttons exist; avoid starting real recording.
  - Real capture update: video clip modal title is `录制视频片段`; controls include `看看它们的工作原理`, `关闭摄像头`, `静音`, `效果`, `设置`, `上传视频`, `共享屏幕`, `录制`, and close.
  - Clone action: implemented recorder panels for `录制视频片段` and `录制音频片段`; video mode can open the same safe screen-share picker before insertion.
- Path: `Composer > 录制视频片段 > recorder > 相机 + 屏幕/仅相机/仅屏幕 > 插入片段`
  - Trigger: click video recorder, choose a mode, optionally open screen share, then insert.
  - Observed: real Slack would request camera/mic/screen permissions; clone stops at local preview.
  - Clone action: inserting creates a local draft token and keeps the send action under user control.
- Path: `Composer > 录制音频片段 > recorder > microphone preflight > 插入片段`
  - Trigger: click audio recorder and insert.
  - Observed: real Slack would request microphone permission; clone shows local preflight only.
  - Clone action: inserting creates an audio draft token.
- Path: `Composer > Run shortcut > shortcuts menu > workflow commands`
  - Observed: shortcut button opens workflow/shortcut menu.
  - Clone action: map to slash commands.
- Path: `Composer > Send later > schedule menu > date/time/final schedule`
  - Observed: schedule dropdown exists when content is present.
  - Clone action: add schedule menu.

### Canvas Editing Deep Dive

- Path: `Canvas > Select title/body text > floating toolbar > bold/link/comment/copy`
  - Trigger: select text in the title or body.
  - Observed: Slack canvas editing exposes contextual formatting controls.
  - Clone action: implemented a local text-selection toolbar.
- Path: `Canvas > Select block > block toolbar > 编辑内容 > inline editor`
  - Trigger: click a heading, paragraph, quote, checklist, table, workflow, or canvas-link block.
  - Observed: selected blocks surface block-level actions and can be edited in place.
  - Clone action: implemented selected block styling, block toolbar, inline editing, duplicate/delete/copy-link/comment actions.
- Path: `Canvas > Select block > 插入内容 > slash components > inserted after selected block`
  - Trigger: open insertion controls from the selected block toolbar.
  - Observed: Slack canvas insertions are contextual, not only appended at the bottom.
  - Clone action: insert menu can add text, heading, checklist, table, workflow, or file/link after the selected block.
- Path: `Canvas > Checklist block > item > toggle/edit/add item`
  - Trigger: click a checklist item or edit its label.
  - Clone action: checklist labels and additional items are editable local state.
- Path: `Canvas > Table block > cell > edit/add row/add column`
  - Trigger: select a table block, edit a cell, add row or column.
  - Clone action: table cells, rows, and columns mutate locally.

### Bottom Banner

- Path: `Notification banner > Enable notifications > browser permission prompt`
  - Trigger: click enable.
  - Observed: permission/action flow; stop before browser permission.
  - Clone action: show prompt state.
- Path: `Notification banner > Close > banner dismissed`
  - Trigger: click close.
  - Clone action: implemented close.
