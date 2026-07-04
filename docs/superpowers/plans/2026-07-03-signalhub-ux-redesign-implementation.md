# SignalHub UX Redesign Implementation Plan

> **For agentic workers:** implement task-by-task with TDD. Steps use checkbox (`- [ ]`) syntax for tracking. Run targeted tests per task; run `npm test && npm run build && npm run lint` from `apps/cognitive-os` before merging to `main`.

**Goal:** Land the accepted UX redesign (validated via interactive prototype v8) into the production codebase: Notion-grade document editing, real AI confirm flow, Slack-style navigation with compact top bar, and the project-management-first governance page.

**Design source of truth:**

- Interactive prototype (accepted): claude.ai artifact `signalhub-nextgen-demo` v8
- Figma: https://www.figma.com/design/lhfVZIPrH7kNac4Ed1wFLh （左侧导航双配色 + 顶部导航 + 文档场景 + 定稿说明）
- Gap research: 6-agent audit (2026-07-03) — 差距矩阵 P0：块编辑手感 / 六件套 / AI 融合 / 布局利用率

## Accepted Design Decisions (2026-07-03)

1. **导航 · Slack 风格**：40px 全局顶栏（← → 历史 / ⌘K 搜索 / ⚡AI 事件）+ 68px 深色 rail（主页/私信/活动/文档/更多▾ + 新建 + 头像）+ 264px 深色频道树侧栏（快捷区 → **项目管理** → 项目频道/领域频道/部门频道 → 私信含 Agent ✦ 徽标 → 工具）。**双配色用户可选**：SignalHub 深蓝（默认，rail `#0D2036` side `#14304F`）/ Slack 经典茄紫（rail `#1A0D1E` side `#3F0F3F`）；选中行 `#1164A3`、提及角标 `#CD2553` 两主题共用。侧栏 ⌘\ 可折叠。
2. **单行频道头 44px**：频道名 + 类型 pill + 话题（截断）+ tabs（讨论/文档/Lists/阶段▾/项目管理/⋯溢出）+ 成员头像组 + 邀请，取代原三行头部（~120px→84px）。
3. **文档排版定稿**：风格 A（Notion 极简：无边界白纸、editor 居中 max-width 820/超宽 1120、正文 14.5px lh1.78、标题 30/19/15.5、角标悬停现身、锁标悬停提示）+ 风格 B 的章节蓝标（h1 前 4×17px 圆角 accent 竖条）。
4. **编辑器核心交互（P0）**：回车分裂块、块首退格合并、↑↓ 跨块光标、行首 Markdown 快捷转块（`# ` `- ` `[] ` `> `）、正文内 `/`（兼容中文「、」）锚定光标 slash 菜单带键盘导航、选区浮动工具栏（B/I/S/高亮/转换/评论/AI）、⋮⋮ 拖拽蓝线排序。
5. **AI 确认流（P0）**：一切 AI 写入先以预览块流式呈现（原文不动），确认条「替换/插入下方/重写/丢弃」；取代现状 `useChannelCanvasAgentChat` 直接追加 + `confirmationState:'confirmed'` 假确认。行动包（create_list_item / handoff_deliveryhub / propose_opportunity / query_ontocore）走行内 HITL 卡：权限披露 + 确认/逐项/拒绝 + 回执。
6. **右栏互斥单开 ≤330px**：评论 / 证据 / 版本 / Agent 四选一，默认关闭；评论默认未解决队列；证据工作台含缺口→请 Agent 检索；版本逐块 diff + 恢复。
7. **数据模型迁移（P0 前置）**：评论、版本快照、讨论消息**迁出 `canvas.sourceRefs`** 到独立字段/资源；类型不再靠 body 正则嗅探。
8. **项目管理页**（原「项目治理」，全局改名）：侧栏入口位于快捷区之下、项目频道之上；首屏 7 列排序表 + 行内展开决策包 + 右侧评审投票抽屉；生命周期 spine 全局唯一（页头，可点过滤）；**四象限判断图保留图形化矩阵形式**（价值×成本散点、象限着色、阈值虚线、默认展开，点色 light `#0B5CAD` / dark `#4C8FD2`）；BRD/评审/频道每行直达（闭环 ≤3 下）。
9. **文档可靠性**：⋯ 菜单含导出 PDF/Word(.docx)/Markdown/长图（jspdf+docx 已在依赖）、分享与权限、收藏/设默认、块链接、全屏；断网离线编辑：本地快照持续写入 + 待同步计数 + 重连自动合并（现有 localStorage snapshot 机制 + backend 双写）。
10. **必保功能**（重设计不减）：BRD 固定块守卫（补防转类型/改标题）、回链、来源汇总/未溯源定位、OntoCore 引用悬浮实体卡（接 `server/ontocoreClient.ts`）、多 List 切换 + 保存视图、文件夹、工作流、每日洞察、知识资产、频道治理、Agent 输出卡评价/推荐/权限披露、飞轮总览（一人公司十阶段人机分工）。

## Phases

### Phase 1 · 编辑器内核（week 1-2）
- [x] 1.1 Enter 分裂块 / Backspace 块首合并（RichTextBlockEditor + block operations，TDD）
- [x] 1.2 ↑↓ 跨块光标移动
- [x] 1.3 行首 Markdown 快捷转块（映射取舍：块类型无 h1/h2，`#`/`##` 转为正文内 `<h3>`/`<h4>`，`>` 转 `<blockquote>`（sanitize 白名单已扩），`-`/`*` 转 `<ul><li>`，`[]` 转 todo 伪类型 body；另支持 `*`）
- [x] 1.4 正文内 slash 菜单（锚定光标、键盘导航、中文「、」触发；`channelCanvasInlineSlashModel` 纯 reducer/过滤/定位 + RichTextBlockEditor 内嵌菜单，行首或空白后 `/`「、」触发、IME 组合不触发、视口下缘向上翻转、空 note 原地转换否则下插；底部 QuickInsert 行暂保留，后续任务收敛）
- [x] 1.5 选区浮动工具栏（B/I/S/高亮四件套，actions 数组渲染预留扩展槽位；`channelCanvasSelectionToolbarModel` 纯 model 判定出现/隐藏/翻转 + 选区矩形薄封装；mouseup/keyup/selectionchange 防抖触发、IME 组合不弹、视口上缘翻到选区下方、滚出视口隐藏、工具栏 mousedown preventDefault 保选区；移除「无选区→全选整块再 execCommand」降级路径，「⋮」菜单删去重复的加粗/斜体/删除线，保留项目符号/文字颜色（改为仅作用当前选区）/批注（无选区仍锚定整块，非格式化路径）；高亮固定产出 `<mark>` 以兼容 sanitize 白名单）
- [x] 1.6 评论/版本/讨论迁出 sourceRefs（domain 迁移 + snapshot normalize 升级 v7 + 兼容读取；`ChannelCanvas` 新增 `comments`/`versionSnapshots`/`discussionMessages`/`discussionParticipants` 字段，v6 快照加载时由 `channelCanvasSourceRefMigration` 幂等迁移并从 canvas/block sourceRefs 剥离遗留序列化引用）
- [x] 1.7 todo/表格类型显式化（去 body 正则嗅探；`ChannelCanvasBlock`/版本快照块新增 `noteFormat?: 'rich_text' | 'todo' | 'table'`（缺省 rich_text，kind 契约不变），渲染分派 / 模型入口 / 导出全部改判显式字段；slash 菜单、行内转换、Markdown `[]` 快捷、复制粘贴/删除恢复、版本保存/恢复显式落字段；快照 v7→v8（闸门加 v7），normalize / backendResourceHydration 用迁移专用嗅探（`channelCanvasNoteFormatMigration`，@deprecated）幂等 stamping，与 1.6 sourceRefs 迁移可叠加；表格样式 meta 仍存 body HTML 注释但不再影响类型判定）

### Phase 2 · AI 确认流（week 2-3）
- [x] 2.1 AI 预览块组件（流式、来源 chips、替换/插入/重写/丢弃；`channelCanvasAiPreviewModel` 纯 reducer 状态机 `generating → ready → applied | discarded`（`regenerate` 回 generating，`appendDraftText` 支持流式追加）+ `ChannelCanvasAiPreviewCard` 预览卡（进行中态/草案正文/来源 chips/操作条「替换原文（仅当有目标块）/插入下方/重写/丢弃」+「确认前不会写入文档 · 写入将记录来源与审计」提示）；预览是临时 UI 态存 hook state 不落快照，经 `ChannelCanvasDocumentBlockList.renderAiPreviewCard` 定位渲染在目标/锚点块下方、无锚点挂文档末尾。生成方式以现实为准：本地规则同步生成直接进 ready，后端 ChatGPT 单次响应期间停留 generating（无真流式 API，未做分帧假流式））
- [x] 2.2 AgentChat 写入改走预览流，删除假确认（`useChannelCanvasAgentChat` 生成只产出预览态，点「插入下方/替换」才走 `onCreateBlock`/`onUpdateBlock` 写入，块 sourceRefs 带 `agent:document-agent-<role>` + `agent-draft:<id>` 标记（source summary 归入 Agent 组）；写入经 `appChannelArtifactActions.handleRecordChannelCanvasAgentDraftApplied` 记 `channel_canvas.agent_draft_applied` 审计并双写 audit_events（原 canvas 块变更无审计路径，本次补齐）；AgentChatPanel 的 AgentOutputCard `confirmationState` 反映真实状态（预览=pending_human_confirmation/确认=confirmed/丢弃=rejected），`onConfirmAction` 接真实「插入下方」确认，聊天里「已写入文档」只在真正写入后出现；讨论面板 `ChannelCanvasDocumentActionConfirmation` 路径未动，2.4 再深化）
- [x] 2.3 选区→AI 改写、空行空格唤起（浮栏 `channelCanvasSelectionToolbarActions` 末尾追加 `ai_rewrite` AI 动作（判别联合 `kind: 'ai' | 'format'`，AI 紫文字按钮与四件套视觉区分），点击取选区纯文本→`useChannelCanvasAgentChat.handleRewriteAgentDocumentSelection`（prompt=改写指令+选中文本+所在块标题/全文上下文，角色用默认文档 Agent `channelCanvasDefaultDocumentAgentKey`=清单首位 product_manager）→复用 2.1/2.2 预览流（`targetBlockId` 锚定所在块，确认「替换原文」=整块替换），触发后浮栏隐藏；空行空格唤起：note 块正文为空（无文本、无 br 以外元素，`channelCanvasAskAiModel`）时按空格吞掉空格并弹出行内 Ask AI 输入（复用 inline slash 菜单锚定，Esc 关闭还原焦点、Enter 提交→`handleAskAgentInEmptyBlock`，选空块原地替换 targetBlockId=当前块而非 insertAfter——不留空块且保留「插入下方」选项），IME 组合中不触发；键位互斥：slash 菜单打开时优先消费、Ask AI 输入内 Enter/Backspace 不触发分裂/合并/块删除（块级捷径已有 input 守卫），均有测试断言；生成主干抽为 `runAgentDraftGeneration`，AgentChat 面板/选区改写/Ask AI 三入口共用（新入口显式传会话上下文，同角色复用会话）。**遗留**：选区级（非整块）替换未做——现有 `onUpdateBlock` 为块粒度，确认「替换原文」替换整块）
- [x] 2.4 行动包行内 HITL 卡（四类动作 + 回执 + 审计；`channelCanvasActionPacketModel` 纯 reducer 状态机 `pending →（逐项勾选确认）executed | partially_executed | rejected`（确认但零回执保持 pending，已决定的包锁定不可再变更）+ `ChannelCanvasActionPacketCard` 行内卡（头部 Agent 名 + 「行动包草案」+ 状态 pill「需人工确认/已执行/已拒绝/部分执行」；四类动作中文名（新建 List 条目/交接 DeliveryHub/提议机会/查询 OntoCore）+ 摘要 + 单项勾选默认全选；固定权限披露「权限披露：Agent 仅有草案权 · 写入需你确认 · 全程审计」；query_ontocore 标「只读 · 无需确认」不计入需确认项 N、只选查询时按钮变「执行只读查询」；操作条「确认执行 N 项/拒绝」；执行后回执区逐项结果摘要 + 回执 id），渲染在讨论面板 Agent 消息下方；状态与回执持久化在 `canvas.discussionMessages` 消息新增 `actionPacket` 字段（走既有讨论 patch 路径；旧消息 per-action status 由 `getChannelCanvasDocumentDiscussionActionPacket` 幂等派生为包状态，不会重新变成可确认）；执行沿用既有逻辑：create_list_item 真创建 List 项（回执 id=项 id，产物 sourceRefs 带 `agent:document-agent-<role>`/`agent:managed-agent-<id>` 来源标记——讨论消息新增 `authorAgentRef` 字段，`ChannelListItemPatch` 扩展 sourceRefs），其余三类沿用「仅在 SignalHub 记录请求意图」语义（回执 id=`intent-<kind>-<ts>`）；审计新增 `channel_canvas.action_packet_confirmed` / `_rejected`（`handleRecordChannelCanvasActionPacketDecision` 对齐 2.2 的 addAuditEvent + audit_events 双写，回执 id 入 metadata），经 Surface `onRecordCanvasActionPacketDecision` 接线；旧对话框 `ChannelCanvasDocumentActionConfirmation` 仅服务此路径，已随对话框式确认一并删除）

### Phase 3 · 导航与布局（week 3-4）
- [x] 3.1 全局顶栏 + 深色 rail + 频道树侧栏（双配色 token + 用户偏好持久化；40px 全局顶栏跨全宽（← → 历史/🕘 最近位置复用既有 workspaceHistory action、搜索胶囊「搜索 SignalHub · 频道、文档、项目、Agent…」+⌘K、⚡AI 事件红点计数、配色切换、帮助），68px rail 收敛为 主页/私信/活动/文档 + 更多▾（搜索/抱团/目录/机会雷达/Agent/设置——9 个一级入口全保留）+ ＋新建 + 头像在线点，264px 侧栏 = 工作区头（✏️ 新建私信 + 折叠⟨⟨，⌘\\ 保留）→ 快捷区（收件箱/AI 事件/线程/稍后处理，后两项跳收件箱对应筛选）→ 项目管理入口（项目频道分组之上，跳 overview 场景）→ 项目/领域/部门/个人频道分组（现有 channelNavigation 数据与右键菜单不变）→ 私信（`directMessageConversations` 抽为 domain，Agent 会话带 ✦）→ 工具（频道管理）；双配色 `appNavThemeModel`（深蓝 #0D2036/#14304F/#3B6BA5 默认、茄紫 #1A0D1E/#3F0F3F/#A73DAA，选中 #1164A3 / 角标 #CD2553 共用）经 CSS 变量 `--nav-rail/--nav-side/--nav-me` 注入壳层，偏好持久化走快照 `uiState.navigationTheme`（normalize 幂等回退默认）；浅色主区不变）
- [x] 3.2 单行频道头 + tab 收敛（阶段▾ 下拉 + ⋯溢出；`ChannelHeaderPanel` 收敛为 44px 单行：频道名⌄（点开频道详情）+ 类型 pill + 话题截断 + tabs 同行 + 右侧成员头像组/抱团/邀请/AI 角色/⋯（aiMode/状态 pill 移入 ⋯ 菜单标题区，快捷图标经 extraActions 并入同行）；`ChannelWorkspaceTabs` 按 `channelHeaderTabsModel`（纯 model，TDD）分组：讨论 + 工具组（文档/Lists，保留「频道工具」region）直接可见，阶段▾ 下拉收纳「项目阶段」组（可见性沿用现状：仅项目频道、项目频道不含每日洞察、项目管理频道不显示；trigger 显示当前阶段），⋯溢出收纳 工作台/文件夹/频道治理/＋添加工具（原添加工具菜单二级打开），全部 tab 目的地一个不丢；原三行头部（ChannelHeaderPanel + channel-utility-bar + ChannelWorkspaceTabs 双份渲染）收敛为单组件单行——ChannelsView 与 AppWorkspaceChrome（模块视图 ideas/package/handoff/workOrders/review/knowledge 也换成完整单行头，参与人动作走 App 级 channelWorkspaceActions）共用同一 `ChannelHeaderPanel(tabs=...)`；attention rail（我的未读/我关注的线程/待我处理/收藏）迁入侧栏快捷区（region「频道关注事项」保留），不再占频道内一行；壳层高度 offset 88→84px（40 顶栏 + 44 频道头））
- [x] 3.3 右栏互斥单开容器（评论/证据/版本/Agent 迁入；`channelCanvasCollaborationPanelModel` 纯 reducer（openTab/toggleTab/close，默认关闭）+ 计数徽标派生（评论未解决数 / 来源数=canvas+块 sourceRefs 去重、与证据工作台口径一致 / 版本数）+ Esc 守卫（焦点在输入框/contentEditable 内不关闭）；`ChannelCanvasCollaborationPanel` 容器（≤330px，header + 四 tab 徽标 + body，Esc 收起）挂 `slack-canvas-library-layout` 第三列——打开画布自适应收窄、关闭回收全宽，maximized 路径经 `ChannelCanvasMaximizedDocumentLayer` 新增 actions/sideRail 槽位同样支持；四面板布局级迁移、业务 hook 未动：评论=既有评论抽屉原样迁入（默认未解决队列/过滤/解决/重开/回复/点引用定位全保留），证据=`ChannelCanvasEvidenceWorkbench` 三视图整体迁入，版本=新 `ChannelCanvasCollaborationVersionsPanel`（版本列表 + 选中版本对当前版本逐块 diff + 恢复 + 保存当前版本；330px 内放不下对话框的双列勾选对比，保留「在对话框中对比」次级入口打开原对话框），Agent=`ChannelCanvasAgentChatPanel` 迁入（预览卡仍渲染在文档流内；/ 菜单邀请、证据缺口「请 Agent 审阅」、选区 AI 改写、空行 Ask AI 均自动切到 Agent tab，入口无会话时自动启用默认文档 Agent）；入口=文档工具区（action strip）四按钮带计数徽标，最大化顶栏复用同组；旧分散入口收敛：浮层文档辅助栏只剩讨论/权限、strip 更多菜单删去「版本历史」、文档更多操作菜单「版本历史」改为打开右栏版本 tab、文档下方 AgentChat 移除；讨论面板入口与行为不变（不并入本次））
- [x] 3.4 文档排版定稿样式落地（风格 A + 章节蓝标；**无边界白纸**：`.slack-canvas-document` 去边框/投影/圆角、背景 `var(--surface)`、内容列居中 `width-standard` max-width 820 / `width-wide` 1120（适合表格），「宽度」切换按钮加在文档工具 strip（现状无宽度概念，原 `wide` class 为硬编码 1280 已移除），偏好走快照 `uiState.documentCanvasWidth`（新 `channelCanvasDocumentWidthModel` 纯 model：resolve 幂等回退 standard + 循环切换 + className/toggle title，对齐 3.1 navigationTheme 模式；文档路径与最大化路径共用同一偏好，右栏打开画布收窄时居中列在收窄容器内仍居中）；**字阶映射（demo v8→仓库）**：文档题 30px→`.slack-canvas-title-input`（30px 已有，weight 850→900）、h1 章节 19px→块 title 行 `.slack-canvas-block-title-field input`（16→19px）、h2 15.5px→body 内 `<h4>`（1.3 落地时已 15.5px，保持）、body 内 `<h3>` 已 19px 对齐章节级、正文→`.slack-canvas-block-body` 14/1.42→**14.5px/1.78**；章节呼吸感：`chapter-block` 上方 margin 18px（首块除外）+ body 内 h3/h4 非首元素上方留白；**章节蓝标**：渲染标题行且标题非空的块承担章节语义（`channelCanvasDocumentTypographyModel.isChannelCanvasChapterHeadingBlock`，list_ref/媒体块除外），块 shell 加 `chapter-block`，标题行与 body 内 `<h3>` 文字前 4×17px 圆角竖条（CSS `::before`，色取 `--accent` = 导航选中蓝 `var(--nav-selected)` #1164A3，仅 scoped 到 `.slack-canvas-surface`）；**角标降噪**：块的来源数/评论数/BRD 固定块锁标收敛为块右上角页边低调角标（`buildChannelCanvasBlockMarginBadges` 纯 model 产出 className：来源/评论 `hover-reveal` 默认 opacity 0、块 hover/选中/聚焦 transition 现身；锁标 `lock-muted` 默认 0.45 弱化、hover 恢复 + 原生 title 展开「项目立项模板固定块…」提示），评论数按 `canvas.comments` 的 blockId 聚合、锁标沿用 `evaluateChannelCanvasBlockDeletion` 守卫，文档/最大化两变体共用；块编辑/AI 流/右栏逻辑未动，暗色适配经既有 token（surface/text/selected-bg））
- [ ] 3.5 导出/离线/分享菜单

### Phase 4 · 项目管理页重构（week 4-5）
- [ ] 4.1 排序表首屏化 + 行内展开决策包（ProjectPriorityWorkbench 拆分：module helpers → model 文件）
- [ ] 4.2 评审投票右侧抽屉
- [ ] 4.3 spine 唯一化（去三处重复渲染）
- [ ] 4.4 四象限图组件化（保留图形矩阵形式）
- [ ] 4.5 改名项目治理→项目管理 + 侧栏入口上移

## Rules

- 每个 task 独立提交；提交信息 `feat(ux): ...` / `refactor(ux): ...`。
- 开发分支：`claude/signalhub-onboarding-a6r8p7`（本轮统一在此分支推进）。
- 保持既有测试绿色；新交互一律先写失败测试。
- UI 文案中文优先；「文档」不称 Canvas；渐变/卡片套卡片禁止；圆角 ≤8px。
