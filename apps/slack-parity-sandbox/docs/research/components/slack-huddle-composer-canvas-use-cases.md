# Slack Huddle, Clip Recorder, And Canvas Editing Use Cases

Captured on 2026-06-08 from the authenticated Slack workspace in Chrome.

## Capture Boundary

- Confirmed through the Slack accessibility tree:
  - Channel header buttons: `开始在 新频道 中抱团`, `更多抱团选项`.
  - Composer actions: `添加`, `显示格式`, `表情`, `提及某个成员`, `录制视频片段`, `录制音频片段`, `运行捷径`.
  - Canvas tab: `我的画板`.
- Chrome/macOS automation blocked direct follow-up clicks in this turn, so implemented flows stop at safe confirmation, permission, picker, or insertion-preview layers.
- No real microphone, camera, screen-sharing, billing, invite, or message-send action is executed by the clone.

## Huddle Launch And Screen Share

- Path: `Channel header > 开始在 新频道 中抱团 > Slack - 抱团预览 > shared-screen picker`
  - Trigger: click huddle start, then choose screen-share settings.
  - Observed entry: header has a direct huddle start button and a separate `更多抱团选项` popover button.
  - Clone state: Slack-style huddle preview window with microphone, video, device selectors, cancel, and start controls.
  - Stop point: screen picker shows `整个屏幕`, `窗口`, and `Chrome 标签页`; final share button is safe and does not call browser capture APIs.
- Path: `Channel header > 更多抱团选项 > 仅音频/共享屏幕/更多选项 > confirmation layer`
  - Trigger: click the popover, open a nested row.
  - Clone state: huddle drilldown keeps nested controls and a confirmation note.
- Path: `Sidebar > 抱团 > + 新抱团 > target search > 发起抱团`
  - Trigger: select person/channel target and click enabled huddle start.
  - Clone state: target tokens and paid note are local-only; the old confirmation-before-start panel was removed after real huddle preview capture.

## Message Clip Recorder

- Path: `Composer > 录制视频片段 > recorder panel > mode > 共享屏幕`
  - Trigger: click the video clip button.
  - Observed entry: button label is `录制视频片段`.
  - Real state captured: Chrome title changes to indicate camera and microphone are active. Slack modal title is `录制视频片段`; controls include `看看它们的工作原理`, `关闭摄像头`, `静音`, `效果`, `设置`, `上传视频`, `共享屏幕`, and `录制`.
  - Screen picker captured: Chrome dialog title `选择要与“app.slack.com”分享的内容`; tabs `Chrome 标签页`, `窗口`, `整个屏幕`; bottom buttons `取消`, `分享`.
  - Desktop share captured: after selecting `整个屏幕`, Chrome shows `app.slack.com正在共享您的屏幕。` with `停止分享` and `隐藏`.
- Path: `Composer > 录制视频片段 > recorder panel > 插入片段`
  - Trigger: choose mode and click insert.
  - Clone state: inserts a local draft token (`[视频片段草稿：...]`) into the message composer.
- Path: `Composer > 录制音频片段 > recorder panel > microphone preflight > 插入片段`
  - Trigger: click audio clip button.
  - Clone state: audio-only preflight shows microphone level and inserts an audio draft token.

## Canvas Detailed Editing

- Path: `Channel tab > 我的画板 > title/body > text selection > floating toolbar`
  - Trigger: select title/body text or focus a text area.
  - Clone state: selection toolbar exposes bold, link, comment, and copy affordances.
- Path: `Canvas > block click > block toolbar > 编辑内容 > inline editor`
  - Trigger: click a block, then edit.
  - Clone state: paragraph, heading, and quote blocks switch to inline text fields.
- Path: `Canvas > block click > block toolbar > 插入内容 > slash menu > component`
  - Trigger: open insert menu after selected block.
  - Clone state: slash components can be inserted after the selected block instead of only at the end.
- Path: `Canvas > checklist block > item > toggle/edit/add`
  - Trigger: click a checklist row or edit item text.
  - Clone state: rows toggle, editable labels persist, and new rows can be added.
- Path: `Canvas > table block > cell > edit > row/column insert`
  - Trigger: click table block, edit a cell, add row or column.
  - Clone state: cells become local inputs; row and column actions mutate the table.

## Huddle Video And Desktop Share

- Path: `Channel header > 开始在 新频道 中抱团 > Slack - 抱团预览`
  - Trigger: click `开始在 新频道 中抱团`.
  - Real state captured: a separate small Chrome window opens with title `Slack - 抱团预览`; content says `开始在 # 新频道 中抱团`.
  - Controls: `麦克风` toggle, `视频` toggle, microphone selector `MacBook Pro麦克风 (Built-in)（系统默认）（首选）`, speaker selector `MacBook Pro扬声器 (Built-in)（系统默认）（首选）`, camera selector `FaceTime高清相机`, `取消`, `发起抱团`.
- Path: `Huddle preview > 视频 toggle > video preview`
  - Trigger: turn on `视频`.
  - Real state captured: video preview replaces avatar tile and `视频背景` button appears; video toggle value changes to on.
- Path: `Huddle preview > 发起抱团 > live huddle window`
  - Trigger: click `发起抱团`.
  - Real state captured: window title becomes `抱团：#新频道 - guazi - Slack`; toolbar says `在 新频道 中抱团`.
  - Controls: `AI 笔记：关`, `打开故障排除面板`, `将麦克风静音`, `音频设置`, `关闭摄像头`, `视频设置`, `共享屏幕`, `举手`, `选择贴纸`, `添加回复`, `记录会议内容`, `显示/隐藏消息列`, `更多操作`, `退出抱团`.
- Path: `Live huddle > 共享屏幕 > Chrome picker > 整个屏幕 > 分享 > stop`
  - Trigger: click `共享屏幕`, choose `整个屏幕`, then `分享`.
  - Real state captured: Chrome picker includes `同时分享标签页中的音频` on the tab-share view; on the whole-screen view it includes `同时分享系统音频` off by default.
  - Stop point: sharing bar appears with `停止分享`; immediately stopped share.
- Path: `Live huddle > 退出抱团 > channel system message`
  - Trigger: click `退出抱团`.
  - Real state captured: channel header returns to `开始在 新频道 中抱团`; channel feed logs `进行了一次抱团 ... 抱团持续了 1 分钟`.
