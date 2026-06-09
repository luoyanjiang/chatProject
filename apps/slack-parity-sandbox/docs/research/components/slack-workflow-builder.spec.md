# Slack Workflow Builder Interaction Spec

## Scope

Target: `https://app.slack.com/client/T0B7FLHJ1MW/platform`

Captured on 2026-06-09 from the real Slack web app in Chrome. This spec covers the platform automation area and the new workflow builder interactions beyond the landing page.

## Platform Shell

- Left rail remains the Slack workspace rail.
- Automation sidebar title: `工具`.
- Sidebar entries: `代理`, `工作流程`, `应用`, `频道模板`.
- Recent edited items: `无标题的工作流程`, `新销售交易跟踪列表`.
- Main workflow editor header:
  - Editable workflow identity button with title `无标题的工作流程` and subtitle `全新工作流程`.
  - Status text `从未发布`.
  - `结束` button, disabled until workflow is publishable.
  - `工作流程操作` overflow menu.
- Trial banner: `发布和建立工作流程是一项付费功能，在 6 月 25 日 前你可在免费试用时使用。了解更多`.

## Trigger Picker

Clicking `选择事件` opens a centered modal:

- Search field: `搜索触发条件...`.
- Left categories: `Slack`, `Asana`, `Basecamp`, `Bitbucket`, `ClickUp`, `GitHub`, `GitHub Enterprise Server`, `Linear`, `Monday`, `PagerDuty`, `Wrike`.
- Right heading: `Slack 中的事件`.
- Trigger rows:
  - `按时间表`
  - `从 webhook`, subtitle `从第三方活动启动`
  - `当含有关键字的消息被发布时`, subtitle `当发布的消息符合特定条件时启动`
  - `来自 Slack 中的链接`, subtitle `点击时启动`
  - `有人加入频道时`
  - `在更新列表项目时`
  - `在使用表情回复时`, subtitle `在成员回复消息后启动`

## Trigger Detail Layers

### From Webhook

- Title: `从 webhook`.
- Body explains that third-party apps/services can send a web request to a URL.
- Section `数据变量` with `设置变量`.
- `设置变量` opens a nested variable-definition layer with variable name, key/path, sample value, and `添加变量`.
- Warning panel: anyone with the URL can trigger the workflow.
- Section `网络请求网址`; URL is created after saving.
- Footer buttons: `取消`, `继续`.

### Slack Link

- Title: `来自 Slack 中的链接`.
- Section `工作流程链接` with a generated `https://slack.com/shortcuts/...` URL and `复制链接`.
- Copy explains the link can be pasted into messages, channels, canvases, and bookmarks, and can also be found via Search or `/` commands.
- Footer buttons: `更改触发器`, `取消`, `保存`.

### Scheduled

- Start fields: date button `明天` / `选择日期`, start time combobox such as `早上 8:00`.
- Timezone field: `(UTC+08:00) 北京、重庆、香港特别行政区、乌鲁木齐`.
- Frequency options captured:
  - `每次`
  - `每日`
  - `每周 星期三`
  - `每个工作日（周一到周五）`
  - `每月 第二 星期三`
  - `每年在 6 月 10 日`
  - `自定义`
- Selecting `自定义` reveals:
  - `重复频率`, default `1`.
  - Unit selector, default `天`.
  - End radio group: `从不`, `在特定的日期之后`, `在设定的发生次数后`.
- Footer buttons: `取消`, `继续`.

### Keyword Message Trigger

- Title: `当含有关键字的消息被发布时`.
- Required `频道` combobox with placeholder `选择要监控的频道`, max 20 public channels.
- Empty field validates with `此字段为必填。`.
- `关键字组` explains that all keywords inside a group must match, and any group can trigger.
- `关键字组 1` includes:
  - `包含所有这些关键字`.
  - Input `添加字词或短语`.
  - Hint: `输入回车、Tab 键或逗号来分隔关键字。`
  - `添加排除的关键字`.
  - `删除`.
- `添加关键字组` remains disabled until the first group is valid.
- `显示高级筛选条件` opens another configuration layer.

### Join Channel Trigger

- Title: `有人加入频道时`.
- Required `频道` combobox, placeholder `选择频道`.
- `继续` remains disabled until a channel is selected.

### List Item Updated Trigger

- Title: `在更新列表项目时`.
- Required `选择一个列表` combobox, placeholder `选择一个选项...`.
- After selecting a list, Slack is expected to reveal field-level filters such as status, assignee, date, or any-field updates.

### Reaction Trigger

- Title: `在使用表情回复时`.
- Required `表情回复` field with `添加表情`, which opens an emoji picker/search layer.
- Required `频道` combobox, placeholder `选择频道`.
- `继续` remains disabled until both emoji and channel are selected.

## Step Picker

Clicking `增加步骤` opens a modal:

- Search field: `搜索步骤...`.
- Left categories: `探索`, `表单`, `公用事业`, `画板`, `列表`, `频道`, `消息`, `用户`, `Salesforce`.
- External app list captured from the real picker includes:
  - Adobe Acrobat Sign, Airtable, Asana, Basecamp, Bitbucket, Box, Box Sign, Calendly, ClickUp, Deel, Dialpad, DocuSign, Dropbox, Dropbox Sign, FireHydrant, Giphy.
  - GitHub, GitHub Enterprise Server, GitLab, Google Calendar, Google Mail, Google Meet, Google Sheets, Google Tasks.
  - Greenhouse Onboarding, Greenhouse Recruiting, Guru, Intercom, JIRA Cloud, Jira Data Center, LaunchDarkly, Lever, Linear, Loopio, Lucid.
  - Mailchimp, Microsoft Excel, Microsoft OneDrive, Microsoft OneNote, Microsoft Outlook Calendar, Microsoft Outlook Email, Microsoft Teams Calls, Miro, Monday.
  - Notion, PagerDuty, Ramp, RingCentral, Rootly, Salesforce, ServiceNow, SmartRecruiters, Smartsheet, Snyk, SurveyMonkey, Travis CI, Twilio, Typeform, Webex, Workast, Wrangle, Wrike, Zendesk, Zoom.
- Explore content:
  - Favorites cards: `销售`, `会议`, `客户支持`, plus `查看更多`.
  - Quick steps: `向频道发送消息`, `在表单中收集信息`, disabled `添加分支` with enterprise badge, `向某人发送消息`.

## Step Categories And Deeper Creation Layers

Every non-destructive step row should open a draft configuration modal. Publishing, inviting, sending live messages, deleting, or connecting third-party accounts should remain modeled but not executed.

- `公用事业`:
  - `添加分支`: enterprise/plan gated state.
  - `延迟这个工作流程`: pauses the workflow at this step.
    - Detail layer fields: numeric stepper `延迟`, default `1`; unit combobox, default `分钟`; footer `取消` / `保存`.
- `画板`:
  - `创建画板`.
    - Detail fields: `画板名称` text area with variable insertion, `从头开始建立` / `根据模板建立` radio group, `画板拥有者` combobox placeholder `人员`, optional `添加内容` rich editor.
    - Rich editor toolbar: paragraph, bold, italic, strikethrough, code, link, ordered list, bullet list, checklist, block quote, code block, divider, format toggle, emoji, variable insertion.
  - `更新画板`.
  - `共享画板`.
  - `向频道添加画板标签`.
  - `Share canvas in thread`.
- `列表`:
  - `发送通知`.
  - `复制列表`: subtitle `复制列表的字段和项目。共享权限未重复。`
  - `更新列表项目`: list selector, matching item rule, field updates.
  - `基于截止日期建立项目摘要`.
  - `将截止日期通知发送给被分派人`.
  - `删除列表项目`.
  - `选择一个列表项目`: subtitle `从列表项获取字段数据，以便在后续步骤中使用`.
  - `与人员共享列表`.
  - `在列表中添加一个项目`.
    - Opens an intermediate choice layer titled `Choose how to configure this step`.
    - Options: `添加带表单的步骤` (default selected) and `仅添加步骤`.
    - Footer: `取消`, `设置`.
- `频道`:
  - `创建频道`.
  - `钉选消息`.
  - `对一个频道取消归档`.
  - `更新频道主题`: subtitle `你或使用工作流程的人员必须是频道的成员`.
  - `归档频道`.
  - `获取频道信息`.
  - `取消钉选消息`.
  - `添加书签`.
  - `向频道添加人员`: subtitle `你或使用工作流程的人员必须具有邀请其他人加入这个频道的权限`.
- `消息`:
  - `从消息中移除回复`.
  - `发送“仅对你可见”的消息`: subtitle `在频道中向某人发送只有其能看到的临时消息`.
  - `为消息添加回复`.
  - `向某人发送消息`.
  - `向频道发送消息`: dedicated rich message editor.
  - `在消息列中回复消息`.
- `用户`:
  - `创建用户组`: subtitle `可能需要其他权限`.
  - `从用户组中移除人员`: subtitle `可能需要其他权限`.
  - `向用户组添加人员`: subtitle `可能需要其他权限`.

## Message Step

`向频道发送消息` opens a configuration modal:

- `选择频道` combobox.
- Channel options include `使用工作流程的频道`, `# 新频道`, `# 自营收车项目`, `# 所有-guazi`, `# 社交`.
- `添加消息` rich text editor:
  - Format toolbar: bold, italic, strikethrough, inline code, link, ordered list, bullet list, block quote, code block.
  - Editor actions: `显示格式`, emoji.
- Variable menu:
  - Trigger: `{}` `插入一个变量`.
  - Description: variables insert previous step data into workflow text.
  - Variables: `插入所有数据`, `工作流程启动的时间`, `使用工作流程的频道`, `使用这个工作流程的人员`, `运行工作流程的画板`.
- `交互式按钮` section:
  - Badge `新建`.
  - Copy: users can continue the current workflow, jump to a specific step, or open a link.
  - Button: `添加交互式按钮`.
- Canceling a dirty step shows `放弃更改？你的工作将不会保存。` with `继续编辑` and `关闭并放弃`.

## Interactive Button Detail

`添加交互式按钮` opens `添加按钮`:

- Message preview card shows workflow name and a preview button.
- Fields:
  - `按钮标签`, default `继续`.
  - `颜色`: `边框`, `主要（绿色）`, `危险（红色）`.
  - `行为`: `继续当前工作流程或新建分支`, `打开链接`.
  - `单击` toggle: button can only be clicked once.
  - `高级选项`.
- If behavior is `打开链接`, a URL input appears with placeholder `http://www.example.com`, and `完成` / `添加另一个按钮` remain disabled until valid.
- Dirty close shows `放弃更改？你做出的更改无法保存。`.

## Form Step

`在表单中收集信息` opens a form builder modal:

- Tabs:
  - `构建你自己的`
  - `从另一个步骤获取字段`, badge `新`
- Build-your-own fields:
  - `表单标题`, placeholder `例如：请求表单`.
  - Typing a title shows remaining-character counter, for example `还剩 20 个字符`.
  - `问题`.
  - `添加问题`.
  - Disabled `预览表单`.
  - Footer: `取消`, `保存`.
- With a valid title but no questions, `保存` remains disabled.
- After adding a question, the question row appears as `你的 简短回答` with inline actions:
  - `编辑 你的`
  - `删除 你的`
  - `适用于 你的 的更多操作`
- Closing a dirty form shows `放弃更改？你的工作将不会保存。` with `继续编辑` and `关闭并放弃`.

### Form Question Detail

`添加问题` opens `问题 1`:

- `你的问题` text field, remaining-character counter such as `还剩 122 个字符`.
- Empty state validates with `问题为必填项。`.
- `问题类型` menu:
  - `简短回答`
  - `段落`
  - `富文本编辑器`
  - `下拉菜单`, badge/copy `现已加入 @提及`
  - `多项选择`
  - `复选框`
  - `文件上传`
  - `Slack 用户`
  - `多个 Slack 用户`
  - `Slack 频道`
  - `多个 Slack 频道`
  - `日期`
  - `日期/时间`
  - `编号`
- `提示（选填）`, placeholder `用一两个句子回答`.
- Checkbox `使其成为必填`.
- Footer: `添加另一个问题`, `完成`.

## Publish And Actions

- `结束` opens a publish review/checklist flow.
- Expected checklist states:
  - Trigger selected.
  - At least one step required.
  - Trial/paid availability.
  - Channel/member permissions.
- Overflow menu should expose safe action stubs:
  - edit title/description/avatar
  - activity log
  - copy workflow link
  - duplicate
  - export run history
  - delete workflow

## Safety Notes

The clone should open and model destructive/publishing confirmations, but should not actually publish, invite users, delete real data, or send live messages.
