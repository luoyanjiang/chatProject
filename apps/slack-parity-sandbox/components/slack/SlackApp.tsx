"use client";

import {
  AtSign,
  Bell,
  Bold,
  Bot,
  CalendarClock,
  CalendarDays,
  Camera,
  Check,
  CheckSquare2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Code2,
  Copy,
  Ellipsis,
  FileText,
  Folder,
  GripVertical,
  Hash,
  Headphones,
  Image as ImageIcon,
  Home,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Menu,
  MessageCircle,
  MessageSquareText,
  Mic,
  Minimize2,
  Moon,
  MoreHorizontal,
  MonitorUp,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  PenLine,
  Plus,
  Quote,
  Search,
  SendHorizontal,
  Share2,
  SlidersHorizontal,
  Settings,
  Smile,
  Sparkles,
  Square,
  Star,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  User,
  UserPlus,
  Video,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  SlackChannelId,
  SlackChannelViewId,
  SlackCanvasBlock,
  SlackDestinationId,
  SlackFeedItem,
  SlackListItem,
  SlackNavItem,
  SlackSidebarItem,
} from "@/types/slack";

const navItems: SlackNavItem[] = [
  { id: "home", label: "主页", icon: Home },
  { id: "dms", label: "私信", icon: MessageCircle },
  { id: "activity", label: "活动", icon: Bell },
  { id: "files", label: "文件", icon: FileText },
  { id: "more", label: "更多", icon: MoreHorizontal },
  { id: "admin", label: "管理员", icon: Settings },
];

const sidebarSections: Array<{
  title: string;
  items: SlackSidebarItem[];
}> = [
  {
    title: "频道",
    items: [
      { id: "social", label: "社交", kind: "channel" },
      { id: "all", label: "所有-guazi", kind: "channel" },
      { id: "new", label: "新频道", kind: "channel" },
      { id: "project", label: "自营收车项目", kind: "channel", unread: 1 },
    ],
  },
  {
    title: "私信",
    items: [{ id: "me", label: "罗燕江  你", kind: "dm", online: true }],
  },
  {
    title: "代理与应用",
    items: [
      { id: "forms", label: "Forms", kind: "app" },
      { id: "slackbot", label: "Slackbot", kind: "app" },
      { id: "deal-tracker", label: "新销售交易跟踪列表", kind: "app" },
    ],
  },
];

const baseFeed: SlackFeedItem[] = [
  {
    id: "intro",
    author: "Slack",
    time: "6 月 1 日",
    body: "你创建了这个频道。这是 # 自营收车项目 频道的开头。",
    kind: "system",
  },
  {
    id: "canvas",
    author: "罗燕江",
    time: "今天 中午 11:21",
    body: "整理一个轻量的项目工作区，用来跟踪收车专题、待办事项和交付状态。",
    kind: "canvas",
    tags: ["#自营收车项目", "#新频道"],
    title: "新销售交易跟踪列表",
    subtitle: "建立销售交易跟踪列表",
    reactions: [
      { emoji: "✅", count: 2 },
      { emoji: "👀", count: 1 },
      { emoji: "🙌", count: 1 },
    ],
  },
  {
    id: "status",
    author: "项目机器人",
    time: "下午 12:08",
    body: "今日更新：收车产研事项进入排期确认，销售交易跟踪列表已创建。",
    kind: "message",
    reactions: [{ emoji: "📌", count: 3 }],
  },
];

const feedByChannel: Record<SlackChannelId, SlackFeedItem[]> = {
  project: baseFeed,
  social: [
    {
      id: "social-1",
      author: "团队成员",
      time: "上午 10:16",
      body: "午间同步放在这里，看到的同学可以补充今天的重点。",
      kind: "message",
      reactions: [{ emoji: "☕", count: 4 }],
    },
  ],
  all: [
    {
      id: "all-1",
      author: "公告",
      time: "昨天",
      body: "这里汇总所有团队频道的关键通知和跨团队消息。",
      kind: "message",
    },
  ],
  new: [
    {
      id: "new-1",
      author: "Slackbot",
      time: "刚刚",
      body: "欢迎来到新频道。添加说明、邀请成员或选择一个模板来开始。",
      kind: "system",
    },
  ],
  me: [
    {
      id: "dm-1",
      author: "罗燕江",
      time: "今天",
      body: "这是你的个人草稿区，可以保存待办和链接。",
      kind: "message",
    },
  ],
  forms: [
    {
      id: "forms-1",
      author: "Forms",
      time: "今天",
      body: "表单工作流可以从这里发起。",
      kind: "message",
    },
  ],
  slackbot: [
    {
      id: "bot-1",
      author: "Slackbot",
      time: "今天",
      body: "需要帮助时可以在这里输入问题。",
      kind: "message",
    },
  ],
  "deal-tracker": [
    {
      id: "deal-1",
      author: "Workflow",
      time: "今天",
      body: "新销售交易跟踪列表已准备好。",
      kind: "canvas",
      title: "新销售交易跟踪列表",
      subtitle: "建立销售交易跟踪列表",
    },
  ],
};

const formatButtons = [
  { id: "bold", label: "粗体", icon: Bold },
  { id: "italic", label: "斜体", icon: Italic },
  { id: "underline", label: "下划线", icon: Underline },
  { id: "strike", label: "删除线", icon: Strikethrough },
  { id: "link", label: "链接", icon: Link2 },
  { id: "ordered", label: "排序列表", icon: ListOrdered },
  { id: "list", label: "项目符号列表", icon: List },
  { id: "quote", label: "块引用", icon: Quote },
  { id: "code", label: "代码", icon: Code2 },
  { id: "codeBlock", label: "代码块", icon: Code2 },
];

const channelViews: Array<{
  id: SlackChannelViewId;
  label: string;
  icon: typeof MessageCircle;
}> = [
  { id: "messages", label: "消息", icon: MessageCircle },
  { id: "canvas", label: "我的画板", icon: PenLine },
  { id: "todos", label: "项目待办", icon: CheckSquare2 },
  { id: "docs", label: "项目文档", icon: Folder },
  { id: "workflow", label: "工作流程", icon: Zap },
];

const initialCanvasBlocks: SlackCanvasBlock[] = [
  {
    id: "heading-terms",
    kind: "heading",
    text: "术语",
  },
  {
    id: "paragraph-terms",
    kind: "paragraph",
    text: "这里用于沉淀项目背景、交易跟踪口径和日常推进说明。",
  },
  {
    id: "workflow-block",
    kind: "workflow",
    title: "新销售交易跟踪列表",
    subtitle: "建立销售交易跟踪列表",
    status: "ready",
  },
  {
    id: "todo-block",
    kind: "checklist",
    title: "待办事项列表",
    items: [
      { id: "todo-1", label: "确认收车专题本周推进项", done: true },
      { id: "todo-2", label: "补齐销售交易跟踪字段", done: false },
      { id: "todo-3", label: "同步项目文档和频道说明", done: false },
    ],
  },
  {
    id: "canvas-link",
    kind: "canvas-link",
    title: "我的画板",
    subtitle: "画板",
  },
  {
    id: "list-table-block",
    kind: "table",
    title: "项目待办",
    columns: ["名称", "负责人", "截止日期"],
    rows: [["无标题项目", "罗燕江", "2026/05/29"]],
  },
];

const initialListItems: SlackListItem[] = [
  { id: "list-1", name: "无标题项目", done: false, dueDate: "2026/05/29" },
  { id: "list-2", name: "无标题项目", done: false },
  { id: "list-3", name: "无标题项目", done: false },
  { id: "list-4", name: "q前期", done: false },
  { id: "list-5", name: "无标题项目", done: false },
];

const messageSlashCommands = [
  {
    id: "canvas",
    label: "创建画板",
    description: "在频道里插入一个新的画板预览",
    icon: PenLine,
    draft: "创建画板：",
  },
  {
    id: "list",
    label: "创建列表",
    description: "把待办或表格列表发送到频道",
    icon: Table2,
    draft: "创建列表：项目待办",
  },
  {
    id: "workflow",
    label: "运行工作流程",
    description: "选择一个工作流程并发送入口",
    icon: Workflow,
    draft: "运行工作流程：新销售交易跟踪列表",
  },
  {
    id: "remind",
    label: "提醒",
    description: "设置一个频道提醒",
    icon: CalendarClock,
    draft: "提醒我：",
  },
  {
    id: "poll",
    label: "投票",
    description: "创建一个快速投票",
    icon: CheckSquare2,
    draft: "创建投票：",
  },
];

const canvasSlashCommands = [
  {
    id: "text",
    label: "文本",
    description: "添加一段普通正文",
    icon: MessageSquareText,
  },
  {
    id: "heading",
    label: "标题",
    description: "添加一个章节标题",
    icon: Bold,
  },
  {
    id: "checklist",
    label: "待办事项列表",
    description: "插入可以勾选的任务清单",
    icon: CheckSquare2,
  },
  {
    id: "table",
    label: "列表/表格",
    description: "插入 Slack List 样式的结构化表格",
    icon: Table2,
  },
  {
    id: "workflow",
    label: "工作流程",
    description: "嵌入一个可运行的工作流按钮",
    icon: Workflow,
  },
  {
    id: "file",
    label: "文件或链接",
    description: "添加文件、链接或画板预览",
    icon: Paperclip,
  },
];

const screenShareSources = [
  {
    id: "screen",
    label: "整个屏幕",
    description: "显示器 1 - 共享所有可见内容",
    icon: MonitorUp,
  },
  {
    id: "window",
    label: "窗口",
    description: "选择一个应用窗口",
    icon: Maximize2,
  },
  {
    id: "tab",
    label: "Chrome 标签页",
    description: "只共享当前浏览器标签",
    icon: FileText,
  },
] as const;

type ScreenShareSourceId = (typeof screenShareSources)[number]["id"];
type ClipRecorderKind = "video" | "audio";
type ClipVideoMode = "camera-screen" | "camera" | "screen";

export function SlackApp() {
  const [activeNav, setActiveNav] = useState<SlackDestinationId>("home");
  const [activeChannel, setActiveChannel] = useState<SlackChannelId>("project");
  const [activeView, setActiveView] = useState<SlackChannelViewId>("messages");
  const [sidebarPage, setSidebarPage] = useState<"huddles" | "directory" | null>(null);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [fullCanvasOpen, setFullCanvasOpen] = useState(false);
  const [canvasShareOpen, setCanvasShareOpen] = useState(false);
  const [canvasMoreOpen, setCanvasMoreOpen] = useState(false);
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [coverEditing, setCoverEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [canvasTitle, setCanvasTitle] = useState("我的画板");
  const [canvasNote, setCanvasNote] = useState("这里用于沉淀项目背景、交易跟踪口径和日常推进说明。");
  const [canvasBlocks, setCanvasBlocks] = useState<SlackCanvasBlock[]>(initialCanvasBlocks);
  const [listItems, setListItems] = useState<SlackListItem[]>(initialListItems);
  const [listSearch, setListSearch] = useState("");
  const [activeFormats, setActiveFormats] = useState<string[]>([]);
  const [localMessages, setLocalMessages] = useState<SlackFeedItem[]>([]);
  const [reactionState, setReactionState] = useState<Record<string, boolean>>({});
  const localMessageIdRef = useRef(0);

  const activeItem = useMemo(
    () =>
      sidebarSections
        .flatMap((section) => section.items)
        .find((item) => item.id === activeChannel),
    [activeChannel]
  );
  const feed = [...(feedByChannel[activeChannel] ?? baseFeed), ...localMessages];
  const channelTitle = activeItem?.kind === "channel" ? `# ${activeItem.label}` : activeItem?.label ?? "主页";

  function sendDraft() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setLocalMessages((messages) => [
      ...messages,
      {
        id: `local-${(localMessageIdRef.current += 1)}`,
        author: "罗燕江",
        time: "刚刚",
        body: trimmed,
        kind: "message",
      },
    ]);
    setDraft("");
  }

  function toggleFormat(id: string) {
    setActiveFormats((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id]
    );
  }

  return (
    <main className="slack-shell relative h-screen overflow-hidden bg-[#1a1d21] text-[#f8f8f8]">
      <TopRail onSearch={() => setSearchOpen(true)} />
      <div
        className={cn(
          "grid h-[calc(100vh-44px)] min-h-0 grid-cols-[68px_minmax(248px,312px)_minmax(0,1fr)]",
          bannerOpen && "pb-11",
          rightPanelOpen && "xl:grid-cols-[68px_minmax(286px,312px)_minmax(420px,1fr)_390px]"
        )}
      >
        <WorkspaceRail
          activeNav={activeNav}
          onNavChange={(id) => {
            setActiveNav(id);
            setSidebarPage(null);
          }}
        />
        <Sidebar
          activeChannel={activeChannel}
          activeNav={activeNav}
          activeUtility={sidebarPage}
          onUtilityChange={setSidebarPage}
          onChannelChange={(id) => {
            setActiveChannel(id);
            setActiveNav(id === "me" ? "dms" : "home");
            setActiveView("messages");
            setSidebarPage(null);
          }}
        />
        <section className="flex h-full max-h-full min-h-0 min-w-0 flex-col overflow-hidden border-l border-[#5f2465]/70 bg-[#1a1d21]">
          <ChannelHeader
            title={channelTitle}
            activeView={activeView}
            onViewChange={setActiveView}
            rightPanelOpen={rightPanelOpen}
            onTogglePanel={() => setRightPanelOpen((open) => !open)}
            onSearch={() => setSearchOpen(true)}
            moreOpen={moreOpen}
            setMoreOpen={setMoreOpen}
          />
          {sidebarPage ? (
            <SidebarUtilityView page={sidebarPage} />
          ) : activeView === "messages" ? (
            <div className="grid h-full max-h-full min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden">
              <Feed
                feed={feed}
                reactionState={reactionState}
                onToggleReaction={(id) =>
                  setReactionState((state) => ({ ...state, [id]: !state[id] }))
                }
                onOpenPanel={() => {
                  setRightPanelOpen(true);
                }}
              />
              <Composer
                title={channelTitle}
                draft={draft}
                setDraft={setDraft}
                onSend={sendDraft}
                popoverOpen={composerOpen}
                setPopoverOpen={setComposerOpen}
                activeFormats={activeFormats}
                onToggleFormat={toggleFormat}
              />
            </div>
          ) : activeView === "canvas" ? (
            <CanvasView
              title={canvasTitle}
              setTitle={setCanvasTitle}
              note={canvasNote}
              setNote={setCanvasNote}
              blocks={canvasBlocks}
              setBlocks={setCanvasBlocks}
              coverEditing={coverEditing}
              setCoverEditing={setCoverEditing}
              commentsOpen={commentsOpen}
              setCommentsOpen={setCommentsOpen}
              slashMenuOpen={slashMenuOpen}
              setSlashMenuOpen={setSlashMenuOpen}
              shareOpen={canvasShareOpen}
              setShareOpen={setCanvasShareOpen}
              moreOpen={canvasMoreOpen}
              setMoreOpen={setCanvasMoreOpen}
              onOpenFullCanvas={() => setFullCanvasOpen(true)}
            />
          ) : activeView === "todos" ? (
            <TodoListView
              items={listItems}
              setItems={setListItems}
              search={listSearch}
              setSearch={setListSearch}
            />
          ) : (
            <SecondaryView view={activeView} />
          )}
        </section>
        {rightPanelOpen ? (
          <RightPanel
            onClose={() => setRightPanelOpen(false)}
            onOpenCanvas={() => {
              setActiveView("canvas");
              setFullCanvasOpen(true);
            }}
          />
        ) : null}
      </div>
      {bannerOpen ? <NotificationBanner onClose={() => setBannerOpen(false)} /> : null}
      {searchOpen ? <SearchOverlay onClose={() => setSearchOpen(false)} /> : null}
      {fullCanvasOpen ? (
        <CanvasFullScreen
          title={canvasTitle}
          setTitle={setCanvasTitle}
          note={canvasNote}
          setNote={setCanvasNote}
          blocks={canvasBlocks}
          setBlocks={setCanvasBlocks}
          shareOpen={canvasShareOpen}
          setShareOpen={setCanvasShareOpen}
          moreOpen={canvasMoreOpen}
          setMoreOpen={setCanvasMoreOpen}
          commentsOpen={commentsOpen}
          setCommentsOpen={setCommentsOpen}
          slashMenuOpen={slashMenuOpen}
          setSlashMenuOpen={setSlashMenuOpen}
          onClose={() => setFullCanvasOpen(false)}
        />
      ) : null}
    </main>
  );
}

function TopRail({ onSearch }: { onSearch: () => void }) {
  return (
    <header className="flex h-11 items-center gap-2 bg-[linear-gradient(90deg,#3f0f3f,#611f69_52%,#4a154b)] px-3 text-white shadow-[0_1px_0_rgba(255,255,255,0.14)_inset]">
      <div className="flex items-center gap-1 text-white/70">
        <IconButton label="后退" icon={ChevronDown} rotate />
        <IconButton label="前进" icon={ChevronDown} rotateBack />
        <IconButton label="历史记录" icon={Clock3} />
      </div>
      <button
        className="mx-auto flex h-7 w-full max-w-[560px] items-center gap-2 rounded-md border border-white/15 bg-white/16 px-3 text-left text-[13px] text-white/80 shadow-[0_1px_0_rgba(255,255,255,0.12)_inset] transition hover:bg-white/22"
        type="button"
        onClick={onSearch}
      >
        <Search className="size-4" />
        <span>描述你想要查找的信息</span>
      </button>
      <div className="flex items-center gap-1">
        <IconButton label="Chat with Slackbot AI" icon={Sparkles} highlighted />
        <IconButton label="帮助" icon={CircleHelp} />
        <div className="grid size-7 place-items-center rounded-md bg-[#36c5f0] text-xs font-bold text-[#1d1c1d]">
          罗
        </div>
      </div>
    </header>
  );
}

function WorkspaceRail({
  activeNav,
  onNavChange,
}: {
  activeNav: SlackDestinationId;
  onNavChange: (id: SlackDestinationId) => void;
}) {
  return (
    <nav className="flex flex-col items-center gap-3 bg-[#2b0631] py-3 text-white/80">
      <button className="grid size-9 place-items-center rounded-xl bg-[#e8e0ff] text-lg font-bold text-[#3f0f3f]">
        G
      </button>
      <div className="flex w-full flex-col items-center gap-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={cn(
              "flex w-full flex-col items-center gap-1 border-l-2 border-transparent py-1.5 text-[11px] transition hover:bg-white/8",
              activeNav === item.id && "border-white text-white"
            )}
            type="button"
            onClick={() => onNavChange(item.id)}
          >
            <item.icon className="size-5" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div className="mt-auto flex flex-col items-center gap-3">
        <IconButton label="添加工作区" icon={Plus} large />
        <IconButton label="切换主题" icon={Moon} large />
        <div className="grid size-8 place-items-center rounded-md bg-[#7752c7] text-xs font-semibold">
          燕江
        </div>
      </div>
    </nav>
  );
}

function Sidebar({
  activeChannel,
  activeNav,
  activeUtility,
  onUtilityChange,
  onChannelChange,
}: {
  activeChannel: SlackChannelId;
  activeNav: SlackDestinationId;
  activeUtility: "huddles" | "directory" | null;
  onUtilityChange: (page: "huddles" | "directory") => void;
  onChannelChange: (id: SlackChannelId) => void;
}) {
  const [sidebarMenu, setSidebarMenu] = useState<{
    title: string;
    kind: "workspace" | "trial" | "utility" | "starred" | "section" | "channel" | "dm" | "app" | "invite" | "unread" | "context";
    nested?: string | null;
  } | null>(null);

  function openSidebarMenu(
    title: string,
    kind: NonNullable<typeof sidebarMenu>["kind"],
    event?: MouseEvent
  ) {
    event?.preventDefault();
    setSidebarMenu({ title, kind, nested: null });
  }

  return (
    <aside className="relative flex min-w-0 flex-col bg-[#3f0f3f] text-[#f8f8f8]">
      <div className="flex h-[54px] items-center justify-between px-4">
        <button
          className="flex min-w-0 items-center gap-1 text-[18px] font-bold"
          type="button"
          onClick={() => openSidebarMenu("guazi 工作区", "workspace")}
          onContextMenu={(event) => openSidebarMenu("guazi 工作区右键菜单", "context", event)}
        >
          <span className="truncate">guazi</span>
          <ChevronDown className="size-4 text-white/70" />
        </button>
        <div className="flex gap-1 text-white/70">
          <IconButton label="管理我的侧栏" icon={Settings} onClick={() => openSidebarMenu("管理我的侧栏", "workspace")} />
          <IconButton label="新消息" icon={PenLine} onClick={() => openSidebarMenu("新消息", "workspace")} />
        </div>
      </div>
      <div className="px-3">
        <button
          className="flex h-[52px] w-full items-center justify-between rounded-lg bg-white/18 px-3 text-sm font-semibold transition hover:bg-white/24"
          type="button"
          onClick={() => openSidebarMenu("试用期还剩 18 天", "trial")}
          onContextMenu={(event) => openSidebarMenu("试用卡片右键菜单", "context", event)}
        >
          <span className="flex items-center gap-2">
            <CalendarClock className="size-4" />
            试用期还剩 18 天
          </span>
          <ChevronDown className="size-4 -rotate-90" />
        </button>
      </div>
      <div className="mt-3 flex-1 overflow-y-auto px-2 pb-4 slack-scrollbar">
        <SidebarUtility
          activeNav={activeNav}
          activeUtility={activeUtility}
          onUtilityChange={onUtilityChange}
          onOpenMenu={openSidebarMenu}
        />
        <div className="my-3 h-px bg-white/12" />
        <button
          className="mb-2 flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm text-white/70 hover:bg-white/8"
          type="button"
          onClick={() => openSidebarMenu("已加星标", "starred")}
          onContextMenu={(event) => openSidebarMenu("已加星标右键菜单", "context", event)}
        >
          <Star className="size-4" />
          已加星标
        </button>
        <p className="px-3 pb-3 text-[13px] text-white/54">将重要的内容拖放到此处</p>
        {sidebarSections.map((section) => (
          <div key={section.title} className="mb-4">
            <button
              className="mb-1 flex w-full items-center gap-1 rounded px-3 py-1 text-sm text-white/80 hover:bg-white/8"
              type="button"
              onClick={() => openSidebarMenu(section.title, "section")}
              onContextMenu={(event) => openSidebarMenu(`${section.title} 分组右键菜单`, "context", event)}
            >
              <ChevronDown className="size-3" />
              {section.title}
            </button>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <button
                  key={item.id}
                  className={cn(
                    "flex h-7 w-full items-center gap-2 rounded-md px-3 text-left text-[14px] text-white/76 transition hover:bg-white/10",
                    activeChannel === item.id && "bg-[#a73daa] font-semibold text-white hover:bg-[#a73daa]"
                  )}
	                  type="button"
	                  onClick={() => onChannelChange(item.id)}
                    onContextMenu={(event) => openSidebarMenu(item.label, item.kind === "channel" ? "channel" : item.kind === "dm" ? "dm" : "app", event)}
	                >
                  {item.kind === "channel" ? <Hash className="size-4" /> : null}
                  {item.kind === "dm" ? (
                    <span className="relative grid size-4 place-items-center rounded bg-[#7752c7] text-[10px]">
                      罗
                      {item.online ? (
                        <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-[#3f0f3f] bg-[#2bac76]" />
                      ) : null}
                    </span>
                  ) : null}
                  {item.kind === "app" ? <Bot className="size-4" /> : null}
                  <span className="truncate">{item.label}</span>
                  {item.unread ? (
                    <span className="ml-auto rounded-full bg-white px-1.5 text-[10px] text-[#3f0f3f]">
                      {item.unread}
                    </span>
                  ) : null}
                </button>
              ))}
              {section.title === "频道" ? (
                <button
                  className="flex h-7 w-full items-center gap-2 rounded-md px-3 text-left text-[14px] text-white/70 hover:bg-white/10"
                  type="button"
                  onClick={() => openSidebarMenu("添加频道", "channel")}
                  onContextMenu={(event) => openSidebarMenu("添加频道右键菜单", "context", event)}
                >
                  <Plus className="size-4" />
                  添加频道
                </button>
              ) : null}
            </div>
          </div>
        ))}
        <div className="mt-4 rounded-lg border border-white/10 bg-black/12 p-3 text-[13px] text-white/70">
          <p>当大家一起使用时，Slack 的效果会更好。</p>
          <Button className="mt-3 h-7 w-full bg-[#f4b8ff] text-[#3f0f3f] hover:bg-[#fac7ff]" size="sm" onClick={() => openSidebarMenu("邀请团队成员", "invite")}>
            <UserPlus className="size-3.5" />
            邀请团队成员
          </Button>
        </div>
      </div>
      <button
        className="mx-3 mb-3 flex h-8 items-center justify-center rounded-md bg-[#1a1d21]/65 text-sm font-semibold text-[#f4b8ff]"
        type="button"
        onClick={() => openSidebarMenu("未读提及", "unread")}
        onContextMenu={(event) => openSidebarMenu("未读提及右键菜单", "context", event)}
      >
        ↓ 未读提及
      </button>
      {sidebarMenu ? (
        <SidebarDrilldownMenu
          menu={sidebarMenu}
          setNested={(nested) => setSidebarMenu((menu) => (menu ? { ...menu, nested } : menu))}
          onClose={() => setSidebarMenu(null)}
        />
      ) : null}
    </aside>
  );
}

function SidebarUtility({
  activeNav,
  activeUtility,
  onUtilityChange,
  onOpenMenu,
}: {
  activeNav: SlackDestinationId;
  activeUtility: "huddles" | "directory" | null;
  onUtilityChange: (page: "huddles" | "directory") => void;
  onOpenMenu: (title: string, kind: "utility" | "context", event?: MouseEvent) => void;
}) {
  const rows = [
    { id: "huddles", navId: "home", label: "抱团", icon: Headphones },
    { id: "directory", navId: "files", label: "目录", icon: FileText },
  ] as const;
  return (
    <div className="space-y-0.5">
      {rows.map((row) => (
        <button
              key={row.id}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-white/72 hover:bg-white/10",
            (activeUtility === row.id || (!activeUtility && activeNav === row.navId)) && "bg-white/12 text-white"
          )}
          type="button"
          onClick={() => onUtilityChange(row.id)}
          onContextMenu={(event) => onOpenMenu(`${row.label}右键菜单`, "context", event)}
        >
          <row.icon className="size-4" />
          {row.label}
        </button>
      ))}
    </div>
  );
}

function SidebarDrilldownMenu({
  menu,
  setNested,
  onClose,
}: {
  menu: {
    title: string;
    kind: "workspace" | "trial" | "utility" | "starred" | "section" | "channel" | "dm" | "app" | "invite" | "unread" | "context";
    nested?: string | null;
  };
  setNested: (nested: string | null) => void;
  onClose: () => void;
}) {
  const rowsByKind: Record<typeof menu.kind, string[]> = {
    workspace: ["切换工作区", "工作区设置", "管理侧栏", "新建消息", "偏好设置"],
    trial: ["查看套餐", "邀请成员延长试用", "查看试用权益", "联系销售"],
    utility: ["打开", "在侧栏中显示", "查看最近项目", "管理通知"],
    starred: ["查看已加星标", "添加当前频道", "管理星标", "清空无效项目"],
    section: ["折叠/展开", "编辑分组", "排序项目", "隐藏分组"],
    channel: ["打开频道", "频道详情", "通知设置", "复制链接", "移动到分组"],
    dm: ["打开私信", "查看个人资料", "开始抱团", "通知设置"],
    app: ["打开应用", "查看应用详情", "配置应用", "移除应用"],
    invite: ["按邮箱邀请", "复制邀请链接", "邀请访客", "选择默认频道"],
    unread: ["跳到下一个未读", "仅显示提及", "标记为已读", "通知设置"],
    context: ["打开", "在新窗口中打开", "复制链接", "更多选项", "隐藏/移除"],
  };
  const rows = rowsByKind[menu.kind];

  return (
    <div className="absolute left-[92px] top-16 z-50 w-80 overflow-hidden rounded-xl border border-[#3a3d42] bg-[#222529] text-sm text-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-[#3a3d42] px-4 py-3">
        <div>
          <p className="font-bold">{menu.title}</p>
          <p className="text-xs text-[#ababad]">左键/右键交互下钻</p>
        </div>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="p-2">
        {rows.map((row) => (
          <button
            key={row}
            className={cn("flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]", menu.nested === row && "bg-white/[0.08]")}
            type="button"
            onClick={() => setNested(menu.nested === row ? null : row)}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded bg-[#1a1d21]">
              {menu.kind === "channel" ? <Hash className="size-4 text-[#36c5f0]" /> : null}
              {menu.kind === "dm" ? <User className="size-4 text-[#36c5f0]" /> : null}
              {menu.kind === "app" ? <Bot className="size-4 text-[#36c5f0]" /> : null}
              {menu.kind !== "channel" && menu.kind !== "dm" && menu.kind !== "app" ? <Menu className="size-4 text-[#36c5f0]" /> : null}
            </span>
            <span className="min-w-0 flex-1">{row}</span>
            <ChevronDown className={cn("size-4 text-[#ababad] transition", menu.nested === row && "rotate-180")} />
          </button>
        ))}
      </div>
      {menu.nested ? (
        <div className="border-t border-[#3a3d42] bg-[#1a1d21] p-3">
          <p className="font-semibold">{menu.nested}</p>
          <div className="mt-2 grid gap-2">
            {["查看详情", "编辑设置", "快捷键", "打开帮助与设置"].map((row) => (
              <button key={row} className="flex items-center justify-between rounded-md border border-[#3a3d42] px-3 py-2 text-left hover:bg-white/6" type="button">
                <span>{row}</span>
                <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-md bg-[#08324f] px-3 py-2 text-xs text-[#d8f5ff]">
            第 4 层：已到确认/设置前层。真实邀请、退出、删除、付费、发送动作不会执行。
          </div>
        </div>
      ) : null}
    </div>
  );
}

type HuddleTarget = {
  kind: "dm" | "channel";
  label: string;
  detail: string;
  status?: "online" | "offline";
};

const huddlePeople: HuddleTarget[] = [
  { kind: "dm", label: "輪囬", detail: "离线，稍后提醒通知", status: "offline" },
  { kind: "dm", label: "罗燕江 你", detail: "在线，稍后提醒通知", status: "online" },
];

const huddleChannels: HuddleTarget[] = [
  { kind: "channel", label: "社交", detail: "频道" },
  { kind: "channel", label: "所有-guazi", detail: "频道" },
  { kind: "channel", label: "新频道", detail: "频道" },
  { kind: "channel", label: "自营收车项目", detail: "频道" },
];

const huddleTargets = [...huddlePeople, ...huddleChannels];

function huddleTargetLabel(target: HuddleTarget) {
  return target.kind === "channel" ? `# ${target.label}` : target.label;
}

function isSameHuddleTarget(a: HuddleTarget, b: HuddleTarget) {
  return a.kind === b.kind && a.label === b.label;
}

function SidebarUtilityView({ page }: { page: "huddles" | "directory" }) {
  const [huddleModalOpen, setHuddleModalOpen] = useState(false);
  const [huddleTargetsSelected, setHuddleTargetsSelected] = useState<HuddleTarget[]>([]);
  const [huddleQuery, setHuddleQuery] = useState("");
  const [huddlePanel, setHuddlePanel] = useState<"benefits" | null>(null);
  const [directoryPanel, setDirectoryPanel] = useState<string | null>(null);
  const isHuddles = page === "huddles";

  const openHuddleModal = (target?: HuddleTarget) => {
    setHuddleTargetsSelected(target ? [target] : []);
    setHuddleQuery("");
    setHuddleModalOpen(true);
  };

  if (isHuddles && huddlePanel === "benefits") {
    return <HuddleBenefitsView onBack={() => setHuddlePanel(null)} />;
  }

  if (isHuddles) {
    return (
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-[#1a1d21] slack-scrollbar">
        <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[#3a3d42] bg-[#1a1d21] px-7">
          <h2 className="text-xl font-bold">抱团</h2>
          <Button className="h-8 bg-[#2b2d31] text-white hover:bg-[#3a3d42]" size="sm" onClick={() => openHuddleModal()}>
            <Plus className="size-4" />
            新抱团
          </Button>
        </div>
        <div className="mx-auto max-w-[980px] px-8 py-5">
          <div className="mb-8 flex items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] px-4 py-3 text-sm">
            <span className="rounded bg-[#b36bd7] px-2 py-0.5 text-xs font-bold text-[#1a1d21]">专业</span>
            <span className="text-[#d1d2d3]">支持 AI 笔记的群会议是付费功能，你可以在 6 月 26 日之前免费试用。</span>
            <button className="font-semibold text-[#36c5f0] hover:underline" type="button" onClick={() => setHuddlePanel("benefits")}>
              了解更多
            </button>
          </div>

          <section>
            <p className="mb-3 text-[15px] font-bold">私信 <span className="font-normal text-[#ababad]">— 与某人进行一对一的私下交谈</span></p>
            <button
              className="group w-full max-w-[356px] overflow-hidden rounded-lg border border-[#3a3d42] bg-[#222529] text-left outline-none hover:border-[#696c71] focus:border-[#1d9bd1] focus:ring-2 focus:ring-[#1d9bd1]"
              type="button"
              onClick={() => openHuddleModal(huddlePeople[0])}
            >
              <div className="relative h-[132px] overflow-hidden bg-[#101820]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_68%,#e26131_0_12%,transparent_13%),radial-gradient(circle_at_70%_24%,#a17a55_0_14%,transparent_15%),linear-gradient(135deg,#101820,#29313f_52%,#171a21)]" />
                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2">
                  <span className="grid size-14 place-items-center rounded-xl bg-[#5b2aa8] text-xl font-bold">燕江</span>
                  <span className="grid size-12 place-items-center rounded-xl bg-[#8f7658] text-xl">猫</span>
                </div>
              </div>
              <div className="flex items-end justify-between px-4 py-3">
                <span>
                  <span className="block font-bold">輪囬 <span className="text-xs text-[#ababad]">↗</span></span>
                  <span className="block text-xs text-[#ababad]">离线，稍后提醒通知</span>
                </span>
                <span className="rounded border border-[#3a3d42] px-3 py-1 text-sm font-bold opacity-0 transition group-hover:opacity-100 group-focus:opacity-100">
                  发起抱团
                </span>
              </div>
            </button>
          </section>

          <section className="mt-8">
            <p className="mb-3 text-[15px] font-bold">频道 <span className="font-normal text-[#ababad]">— 与整个团队会面，还可以让大家加入和退出</span></p>
            <div className="divide-y divide-[#2f3237] overflow-hidden rounded-lg border border-transparent">
              {huddleChannels.slice(0, 3).map((channel) => (
                <button
                  key={channel.label}
                  className="group flex h-14 w-full items-center justify-between rounded px-3 text-left outline-none hover:bg-white/5 focus:bg-white/5"
                  type="button"
                  onClick={() => openHuddleModal(channel)}
                >
                  <span className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded bg-[#222529]">
                      <Hash className="size-5 text-[#d1d2d3]" />
                    </span>
                    <span className="font-bold">#{channel.label}</span>
                  </span>
                  <span className="rounded border border-[#3a3d42] px-3 py-1 text-sm font-bold opacity-0 transition group-hover:opacity-100 group-focus:opacity-100">
                    发起抱团
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
        {huddleModalOpen ? (
          <HuddleLaunchModal
            query={huddleQuery}
            selectedTargets={huddleTargetsSelected}
            onClose={() => setHuddleModalOpen(false)}
            onQueryChange={setHuddleQuery}
            onTargetsChange={setHuddleTargetsSelected}
          />
        ) : null}
      </div>
    );
  }

  const cards = [
    { title: "人员", detail: "浏览工作区成员、状态和个人资料。" },
    { title: "频道", detail: "查找公开频道、归档频道和最近访问。" },
    { title: "应用", detail: "查看 Forms、Slackbot 和工作流程应用。" },
  ];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#1a1d21] p-8 slack-scrollbar">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">目录</h2>
            <p className="mt-1 text-sm text-[#ababad]">浏览人员、频道、文件和应用。</p>
          </div>
          <Button className="h-8 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm" onClick={() => setDirectoryPanel("打开筛选器")}>
            打开筛选器
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {cards.map((card) => (
            <button
              key={card.title}
              className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left hover:border-[#696c71]"
              type="button"
              onClick={() => setDirectoryPanel(card.title)}
            >
              <div className="grid size-10 place-items-center rounded-lg bg-[#1a1d21]">
                <FileText className="size-5 text-[#36c5f0]" />
              </div>
              <p className="mt-3 font-bold">{card.title}</p>
              <p className="mt-1 text-sm text-[#ababad]">{card.detail}</p>
            </button>
          ))}
        </div>
        <div className="mt-6 rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
          <p className="font-bold">最近浏览</p>
          <div className="mt-3 space-y-2">
            {["自营收车项目", "新频道", "罗燕江 你"].map((row) => (
              <button key={row} className="flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-white/6" type="button">
                <span>{row}</span>
                <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
              </button>
            ))}
          </div>
        </div>
        {directoryPanel ? (
          <div className="mt-4 rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold">{directoryPanel}</p>
              <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={() => setDirectoryPanel(null)}>
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              {["筛选条件", "排序方式", "最近访问", "打开详情面板"].map((row) => (
                <button key={row} className="flex items-center justify-between rounded border border-[#3a3d42] px-3 py-2 text-left hover:bg-white/6" type="button">
                  <span>{row}</span>
                  <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ScreenSharePicker({
  context,
  onClose,
  onConfirm,
}: {
  context: "huddle" | "clip";
  onClose: () => void;
  onConfirm?: (source: ScreenShareSourceId) => void;
}) {
  const [source, setSource] = useState<ScreenShareSourceId>("screen");
  const [shareAudio, setShareAudio] = useState(context === "clip");
  const selectedSource = screenShareSources.find((item) => item.id === source) ?? screenShareSources[0];
  const audioLabel = source === "tab" ? "同时分享标签页中的音频" : "同时分享系统音频";

  return (
    <div className="rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3 text-sm text-white">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">选择要与“app.slack.com”分享的内容</p>
          <p className="mt-1 text-xs text-[#ababad]">该网站将能看到你屏幕上的内容。克隆停在确认层，不调用真实屏幕录制权限。</p>
        </div>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {screenShareSources.map((item) => (
          <button
            key={item.id}
            className={cn(
              "rounded-lg border border-[#3a3d42] bg-[#222529] p-3 text-left hover:border-[#8c8d91]",
              source === item.id && "border-[#36c5f0] bg-[#08324f]"
            )}
            type="button"
            onClick={() => setSource(item.id)}
          >
            <span className="grid size-9 place-items-center rounded bg-[#1a1d21]">
              <item.icon className="size-4 text-[#36c5f0]" />
            </span>
            <span className="mt-2 block font-semibold">{item.label}</span>
            <span className="mt-1 block text-xs text-[#ababad]">{item.description}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-lg border border-[#2f3237] bg-[#111315] p-3">
        <div className="grid h-24 place-items-center rounded-md border border-dashed border-[#56595e] bg-[#222529] text-center text-xs text-[#ababad]">
          <span>
            {selectedSource.label}
            <span className="block text-[#d1d2d3]">预览将在真实 Slack 权限面板前显示</span>
          </span>
        </div>
        <button className="mt-3 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-[#d1d2d3] hover:bg-white/6" type="button" onClick={() => setShareAudio((value) => !value)}>
          <span>{audioLabel}</span>
          <span className={cn("h-5 w-9 rounded-full p-0.5 transition", shareAudio ? "bg-[#1264a3]" : "bg-[#56595e]")}>
            <span className={cn("block size-4 rounded-full bg-white transition", shareAudio && "translate-x-4")} />
          </span>
        </button>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onClose}>
          取消
        </Button>
        <Button
          className="h-8 bg-[#007a5a] text-white hover:bg-[#148567]"
          size="sm"
          onClick={() => {
            onConfirm?.(source);
            onClose();
          }}
        >
          选择共享来源
        </Button>
      </div>
    </div>
  );
}

function HuddleLaunchModal({
  query,
  selectedTargets,
  onClose,
  onQueryChange,
  onTargetsChange,
}: {
  query: string;
  selectedTargets: HuddleTarget[];
  onClose: () => void;
  onQueryChange: (value: string) => void;
  onTargetsChange: (targets: HuddleTarget[]) => void;
}) {
  const normalizedQuery = query.trim().toLowerCase();
  const hasTargets = selectedTargets.length > 0;
  const selectedChannel = selectedTargets.some((target) => target.kind === "channel");
  const suggestions = normalizedQuery
    ? huddleTargets.filter((target) => huddleTargetLabel(target).toLowerCase().includes(normalizedQuery) || target.label.toLowerCase().includes(normalizedQuery))
    : [];
  const extraChannels = huddleChannels.filter((channel) => !selectedTargets.some((target) => isSameHuddleTarget(target, channel)));

  const addTarget = (target: HuddleTarget) => {
    if (selectedTargets.some((selected) => isSameHuddleTarget(selected, target))) {
      onQueryChange("");
      return;
    }
    onTargetsChange([...selectedTargets, target]);
    onQueryChange("");
  };

  const removeTarget = (target: HuddleTarget) => {
    const nextTargets = selectedTargets.filter((selected) => !isSameHuddleTarget(selected, target));
    onTargetsChange(nextTargets);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-4">
      <div className="w-full max-w-[520px] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#222529] text-sm text-white shadow-2xl">
        <div className="flex items-start justify-between px-7 pt-6">
          <div>
            <h3 className="text-xl font-bold">发起抱团</h3>
            <p className="mt-1 text-xs font-semibold text-[#ababad]">查找要进行抱团的人员或频道</p>
          </div>
          <button className="grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
            <X className="size-5" />
          </button>
        </div>
        <div className="px-7 pb-5 pt-4">
          <div className="relative">
            <div className="flex min-h-11 flex-wrap items-center gap-1 rounded-md border border-[#1d9bd1] bg-[#1a1d21] px-2 py-1 ring-2 ring-[#1d9bd1]/30">
              {selectedTargets.map((target) => (
                <span key={`${target.kind}-${target.label}`} className="inline-flex h-7 items-center gap-1 rounded bg-[#3a3d42] pl-2 pr-1 font-bold">
                  {target.kind === "dm" ? (
                    <span className="grid size-5 place-items-center rounded bg-[#8f7658] text-[10px]">猫</span>
                  ) : (
                    <Hash className="size-4 text-[#d1d2d3]" />
                  )}
                  <span>{huddleTargetLabel(target)}</span>
                  <button className="grid size-5 place-items-center rounded hover:bg-white/10" type="button" onClick={() => removeTarget(target)}>
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                autoFocus
                className="min-w-[150px] flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-[#ababad]"
                placeholder={hasTargets ? "" : "按名称搜索"}
                value={query}
                onChange={(event) => {
                  onQueryChange(event.target.value);
                }}
              />
            </div>
            {normalizedQuery ? (
              <div className="absolute left-0 right-0 top-[50px] z-10 overflow-hidden rounded-md border border-[#3a3d42] bg-[#2b2d31] shadow-xl">
                {suggestions.length > 0 ? (
                  suggestions.map((target) => (
                    <button
                      key={`${target.kind}-${target.label}`}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-[#1264a3]"
                      type="button"
                      onClick={() => addTarget(target)}
                    >
                      <span className="grid size-8 place-items-center rounded bg-[#1a1d21]">
                        {target.kind === "channel" ? <Hash className="size-4 text-[#d1d2d3]" /> : <User className="size-4 text-[#d1d2d3]" />}
                      </span>
                      <span>
                        <span className="block font-bold">{huddleTargetLabel(target)}</span>
                        <span className="block text-xs text-[#ababad]">{target.detail}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2 text-[#ababad]">项目不存在</div>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-3 rounded-md border border-[#3a3d42] bg-[#2b2d31] px-4 py-3 text-sm text-[#d1d2d3]">
            <span className="font-bold text-white">两人以上的抱团是一项付费功能</span>，可在 6 月 26 日前免费试用。
          </div>

          {selectedChannel || !hasTargets ? (
            <div className="mt-3">
              <div className="border-b border-[#3a3d42]">
                <button className="border-b-2 border-white px-0 pb-2 text-sm font-bold" type="button">
                  频道
                </button>
              </div>
              <div className="min-h-[80px] py-2">
                {selectedChannel ? (
                  extraChannels.map((channel) => (
                    <button
                      key={channel.label}
                      className="flex w-full items-center gap-3 rounded px-1 py-2 text-left hover:bg-white/6"
                      type="button"
                      onClick={() => addTarget(channel)}
                    >
                      <Hash className="size-4 text-[#d1d2d3]" />
                      <span className="font-bold"># {channel.label}</span>
                    </button>
                  ))
                ) : (
                  <p className="px-1 py-2 text-xs text-[#ababad]">输入名称搜索人员或频道。选择对象后，发起按钮才会启用。</p>
                )}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-3 border-t border-[#3a3d42] px-7 py-4">
          <Button className="border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button
            className={cn("text-white", hasTargets ? "bg-[#007a5a] hover:bg-[#148567]" : "bg-[#3a3d42]")}
            disabled={!hasTargets}
            size="sm"
            onClick={onClose}
          >
            发起抱团
          </Button>
        </div>
      </div>
    </div>
  );
}

function HuddleBenefitsView({ onBack }: { onBack: () => void }) {
  const [activeFilter, setActiveFilter] = useState("全部");
  const [topMenu, setTopMenu] = useState<"compare" | "manage" | null>(null);
  const [detailPanel, setDetailPanel] = useState<string | null>(null);
  const features = [
    { title: "无限量的消息和文件历史记录", detail: "此外，还可访问每个现有对话的归档", group: "工作效率与协作", icon: Clock3 },
    { title: "AI 对话摘要", detail: "一键快速了解任何频道或消息列的最新动态", group: "AI", icon: Sparkles },
    { title: "带 AI 笔记功能的群组会议", detail: "在频道中使用抱团功能，让整个团队步调一致", group: "AI", icon: Headphones },
    { title: "与外部组织安全地开展合作", detail: "在频道中与外部人员协作", group: "工作效率与协作", icon: Share2 },
  ];
  const helpArticles = [
    { title: "群抱团", detail: "在 Slack 中体验你在实体办公室内的小组讨论。", group: "工作效率与协作" },
    { title: "抱团笔记", detail: "专注于对话，让 Slack 为你记笔记。", group: "AI" },
    { title: "工作流程构建器", detail: "使用工作流程构建器自动执行日常任务和流程。", group: "自动化" },
    { title: "画板", detail: "使用无限量画板，轻松地查找、管理和共享知识。", group: "工作效率与协作" },
    { title: "列表", detail: "构建带有自定义字段、筛选条件和视图的列表。", group: "工作效率与协作" },
  ];
  const filteredArticles = activeFilter === "全部" ? helpArticles : helpArticles.filter((article) => article.group === activeFilter);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#1a1d21] slack-scrollbar">
      <div className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#3a3d42] bg-[#1a1d21] px-7">
        <div className="flex items-center gap-3">
          <button className="grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={onBack}>
            <ChevronDown className="size-5 rotate-90" />
          </button>
          <h2 className="text-lg font-bold">关于 专业套餐 的所有信息</h2>
        </div>
        <div className="relative flex items-center gap-2">
          <Button className="border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={() => setTopMenu(topMenu === "compare" ? null : "compare")}>
            比较套餐
          </Button>
          <Button className="border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={() => setTopMenu(topMenu === "manage" ? null : "manage")}>
            <Settings className="size-4" />
            管理套餐
            <ChevronDown className="size-4" />
          </Button>
          {topMenu ? (
            <div className="absolute right-0 top-10 z-30 w-72 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-2xl">
              {(topMenu === "compare"
                ? ["免费版", "专业套餐", "企业网格版", "功能差异"]
                : ["查看套餐详情", "计费联系人", "下载报价", "联系销售"]
              ).map((row) => (
                <button key={row} className="flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button" onClick={() => setDetailPanel(row)}>
                  <span>{row}</span>
                  <ChevronDown className="size-4 rotate-[-90deg]" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="bg-[#3f0f3f] px-8 py-12 text-center">
        <p className="text-3xl font-bold">探索专业套餐的功能</p>
        <p className="mx-auto mt-4 max-w-3xl text-[#d1d2d3]">
          你的组织正在免费试用专业套餐套餐，结束日期为 6 月 26 日。如果你的团队认为这些功能有帮助，你可以随时升级套餐。
        </p>
        <Button className="mt-6 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm" onClick={() => setDetailPanel("立即升级")}>
          立即升级
        </Button>
      </div>

      <div className="mx-auto max-w-5xl px-8 py-8">
        <div className="grid gap-3 md:grid-cols-2">
          {features.map((feature) => (
            <button
              key={feature.title}
              className="flex items-center gap-4 rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left hover:border-[#696c71]"
              type="button"
              onClick={() => setDetailPanel(feature.title)}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded bg-[#1a1d21]">
                <feature.icon className="size-5 text-[#36c5f0]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{feature.title}</span>
                <span className="mt-1 block text-sm text-[#ababad]">{feature.detail}</span>
              </span>
              <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
            </button>
          ))}
        </div>

        <div className="mt-8">
          <p className="text-lg font-bold">了解各项功能的更多信息</p>
          <p className="mt-1 text-sm text-[#ababad]">这些文章可以帮助你深入了解套餐中包含的各项功能。AI 功能是否可用将取决于管理员的配置。</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["全部", "AI", "工作效率与协作", "自动化"].map((filter) => (
              <button
                key={filter}
                className={cn("rounded-full border border-[#3a3d42] px-3 py-1 text-sm hover:bg-white/8", activeFilter === filter && "bg-white text-[#1a1d21]")}
                type="button"
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-2">
            {filteredArticles.map((article) => (
              <button key={article.title} className="flex items-center justify-between rounded border border-[#3a3d42] px-4 py-3 text-left hover:bg-white/6" type="button" onClick={() => setDetailPanel(article.title)}>
                <span>
                  <span className="block font-bold">{article.title}</span>
                  <span className="block text-sm text-[#ababad]">{article.detail}</span>
                </span>
                <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
              </button>
            ))}
          </div>
        </div>

        <button className="mt-6 flex w-full items-center justify-between rounded-lg border border-[#3a3d42] bg-[#222529] px-4 py-3 text-left hover:bg-white/6" type="button" onClick={() => setDetailPanel("还需要其他帮助吗？")}>
          <span className="font-bold">还需要其他帮助吗？</span>
          <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
        </button>

        {detailPanel ? (
          <div className="mt-5 rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold">{detailPanel}</p>
              <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={() => setDetailPanel(null)}>
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              {["查看详情", "打开帮助文章", "联系管理员", "权限与说明"].map((row) => (
                <button key={row} className="flex items-center justify-between rounded border border-[#3a3d42] px-3 py-2 text-left hover:bg-white/6" type="button">
                  <span>{row}</span>
                  <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-md bg-[#08324f] px-3 py-2 text-xs text-[#d8f5ff]">
              第 4 层：已到套餐、帮助或升级说明层。真实升级、计费和外部跳转不会执行。
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ChannelHeader({
  title,
  activeView,
  onViewChange,
  rightPanelOpen,
  onTogglePanel,
  onSearch,
  moreOpen,
  setMoreOpen,
}: {
  title: string;
  activeView: SlackChannelViewId;
  onViewChange: (view: SlackChannelViewId) => void;
  rightPanelOpen: boolean;
  onTogglePanel: () => void;
  onSearch: () => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [headerMenu, setHeaderMenu] = useState<
    "details" | "invite" | "huddle" | "notifications" | "more" | "help" | null
  >(null);
  const [nestedMenu, setNestedMenu] = useState<string | null>(null);
  const [huddlePreviewOpen, setHuddlePreviewOpen] = useState(false);

  return (
    <header className="relative border-b border-[#3a3d42] bg-[#1a1d21]">
      <div className="flex h-[52px] items-center gap-2 px-4">
        <button
          className="grid size-8 place-items-center rounded-md border border-[#3a3d42] text-white/72 hover:bg-white/8"
          type="button"
          onClick={() => setHeaderMenu(headerMenu === "details" ? null : "details")}
        >
          <Star className="size-4" />
        </button>
        <button
          className="flex min-w-0 items-center gap-2 text-[18px] font-bold"
          type="button"
          onClick={() => setHeaderMenu(headerMenu === "details" ? null : "details")}
        >
          <Hash className="size-5 text-white/72" />
          <span className="truncate">{title.replace("# ", "")}</span>
          <ChevronDown className="size-4 text-white/60" />
        </button>
        <div className="ml-auto hidden items-center gap-1 md:flex">
          <Button
            className="border-[#3a3d42] bg-transparent text-white hover:bg-white/8"
            size="sm"
            variant="outline"
            onClick={() => setHeaderMenu(headerMenu === "invite" ? null : "invite")}
          >
            <UserPlus className="size-4" />
            邀请团队成员
          </Button>
          <IconButton label="开始抱团" icon={Headphones} bordered onClick={() => setHuddlePreviewOpen(true)} />
          <IconButton label="更多抱团选项" icon={ChevronDown} bordered onClick={() => setHeaderMenu(headerMenu === "huddle" ? null : "huddle")} />
          <IconButton label="编辑通知" icon={Bell} bordered onClick={() => setHeaderMenu(headerMenu === "notifications" ? null : "notifications")} />
          <IconButton label="在频道中搜索" icon={Search} bordered onClick={onSearch} />
          <div className="relative">
            <IconButton
              label="更多频道操作"
              icon={Ellipsis}
              bordered
              onClick={() => {
                setMoreOpen(!moreOpen);
                setHeaderMenu(headerMenu === "more" ? null : "more");
              }}
            />
          </div>
          <IconButton
            label={rightPanelOpen ? "关闭详情栏" : "打开详情栏"}
            icon={rightPanelOpen ? PanelRightClose : PanelRightOpen}
            bordered
            onClick={onTogglePanel}
          />
        </div>
      </div>
      {headerMenu ? (
        <HeaderDrilldownPanel
          type={headerMenu}
          nestedMenu={nestedMenu}
          setNestedMenu={setNestedMenu}
          onClose={() => {
            setHeaderMenu(null);
            setNestedMenu(null);
            setMoreOpen(false);
          }}
        />
      ) : null}
      {huddlePreviewOpen ? <HuddlePreviewModal title={title} onClose={() => setHuddlePreviewOpen(false)} /> : null}
      <div className="flex h-[34px] items-center gap-4 overflow-x-auto px-5 text-sm text-white/68 slack-scrollbar">
        {channelViews.map((view) => (
          <button
            key={view.id}
            className={cn(
              "flex h-full shrink-0 items-center gap-1 border-b-2 border-transparent hover:text-white",
              activeView === view.id && "border-white font-semibold text-white"
            )}
            type="button"
            onClick={() => onViewChange(view.id)}
          >
            <view.icon className="size-4" />
            {view.label}
          </button>
        ))}
        <div className="relative">
          <button
            className={cn("grid size-6 place-items-center rounded hover:bg-white/8", addMenuOpen && "bg-white/12 text-white")}
            type="button"
            aria-label="添加和编辑频道标签"
            onClick={() => setAddMenuOpen((open) => !open)}
          >
            <Plus className="size-4" />
          </button>
          {addMenuOpen ? (
            <div className="absolute left-0 top-8 z-30 w-72 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm text-white shadow-2xl">
              <p className="px-3 pb-2 pt-1 text-xs font-semibold text-[#ababad]">添加到此频道</p>
              {[
                { id: "canvas", label: "画板", description: "沉淀背景、说明和项目资料", icon: PenLine },
                { id: "todos", label: "列表", description: "跟踪待办、负责人和截止日期", icon: Table2 },
                { id: "docs", label: "文件夹", description: "整理频道文档和附件", icon: Folder },
                { id: "workflow", label: "工作流程", description: "添加可运行的自动化入口", icon: Workflow },
              ].map((item) => (
                <button
                  key={item.id}
                  className="flex w-full items-start gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]"
                  type="button"
                  onClick={() => {
                    onViewChange(item.id as SlackChannelViewId);
                    setAddMenuOpen(false);
                  }}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded bg-[#1a1d21]">
                    <item.icon className="size-4 text-[#36c5f0]" />
                  </span>
                  <span>
                    <span className="block font-semibold">{item.label}</span>
                    <span className="block text-xs text-[#ababad]">{item.description}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function HuddleHeaderOptionPanel({
  option,
  onClose,
}: {
  option: string;
  onClose: () => void;
}) {
  if (option === "共享屏幕") {
    return <ScreenSharePicker context="huddle" onClose={onClose} />;
  }

  const rows = option === "立即发起抱团"
    ? ["检查麦克风", "打开视频选项", "邀请团队成员", "共享屏幕设置"]
    : option === "仅音频"
      ? ["麦克风输入", "扬声器输出", "入会静音", "复制抱团链接"]
      : ["设置默认设备", "查看快捷键", "管理通知", "打开故障排除面板"];

  return (
    <div className="rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3">
      <div className="flex items-center gap-2">
        <Headphones className="size-4 text-[#36c5f0]" />
        <p className="font-semibold">{option}</p>
      </div>
      <div className="mt-3 grid gap-2">
        {rows.map((row) => (
          <button key={row} className="flex w-full items-center justify-between rounded border border-[#3a3d42] px-3 py-2 text-left hover:bg-white/6" type="button">
            <span>{row}</span>
            <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-md bg-[#08324f] px-3 py-2 text-xs text-[#d8f5ff]">
        抱团的真实入口已改为频道头部的预览窗口；这里保留设备与通知设置。
      </p>
    </div>
  );
}

function HuddlePreviewModal({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  const channelName = title.replace("# ", "");
  const [videoOn, setVideoOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [started, setStarted] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [notesOn, setNotesOn] = useState(false);

  if (started) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 px-4">
        <div className="w-full max-w-[680px] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#1a1d21] text-sm text-white shadow-2xl">
          <div className="flex h-11 items-center justify-between border-b border-[#3a3d42] bg-[#3f0f3f] px-4">
            <span className="font-bold">在 {channelName} 中抱团</span>
            <div className="flex items-center gap-2">
              <Button className="h-7 bg-white text-[#1d1c1d] hover:bg-[#f8f8f8]" size="sm" onClick={() => setNotesOn((value) => !value)}>
                AI 笔记：{notesOn ? "开" : "关"}
              </Button>
              <IconButton label="打开故障排除面板" icon={SlidersHorizontal} bordered />
              <IconButton label="关闭" icon={X} bordered onClick={onClose} />
            </div>
          </div>
          <div className="relative min-h-[360px] bg-[radial-gradient(circle_at_15%_70%,#d76b4a_0_9%,transparent_10%),radial-gradient(circle_at_82%_26%,#efb15e_0_5%,transparent_6%),linear-gradient(135deg,#201936,#171a21_52%,#50243f)] p-6">
            <div className="mx-auto grid h-64 max-w-sm place-items-center overflow-hidden rounded-xl border border-white/25 bg-[#2b2d31] shadow-2xl">
              {videoOn ? (
                <div className="grid size-full place-items-center bg-[linear-gradient(180deg,#706d68,#27292d)] text-center text-sm text-white/80">
                  <span className="rounded bg-black/35 px-3 py-1">FaceTime高清相机</span>
                </div>
              ) : (
                <span className="grid size-28 place-items-center rounded-xl bg-[#5b2aa8] text-4xl font-bold">燕江</span>
              )}
            </div>
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-center gap-2">
              <div className="flex rounded-lg bg-[#222529] p-1">
                <button className={cn("grid size-10 place-items-center rounded-md hover:bg-white/8", !micOn && "bg-[#e01e5a]")} type="button" title={micOn ? "将麦克风静音" : "取消静音"} onClick={() => setMicOn((value) => !value)}>
                  <Mic className="size-5" />
                </button>
                <button className="grid size-10 place-items-center rounded-md hover:bg-white/8" type="button" title="音频设置">
                  <ChevronDown className="size-4" />
                </button>
              </div>
              <div className="flex rounded-lg bg-[#222529] p-1">
                <button className={cn("grid size-10 place-items-center rounded-md hover:bg-white/8", !videoOn && "bg-[#3a3d42]")} type="button" title={videoOn ? "关闭摄像头" : "打开摄像头"} onClick={() => setVideoOn((value) => !value)}>
                  <Video className="size-5" />
                </button>
                <button className="grid size-10 place-items-center rounded-md hover:bg-white/8" type="button" title="视频设置">
                  <ChevronDown className="size-4" />
                </button>
              </div>
              <button className={cn("grid size-11 place-items-center rounded-lg bg-[#222529] hover:bg-white/8", shareOpen && "bg-[#1264a3]")} type="button" title="共享屏幕" onClick={() => setShareOpen((open) => !open)}>
                <MonitorUp className="size-5" />
              </button>
              <button className="grid size-11 place-items-center rounded-lg bg-[#222529] hover:bg-white/8" type="button" title="举手">✋</button>
              <button className="grid size-11 place-items-center rounded-lg bg-[#222529] hover:bg-white/8" type="button" title="添加回复"><Smile className="size-5" /></button>
              <button className="grid size-11 place-items-center rounded-lg bg-[#222529] hover:bg-white/8" type="button" title="显示/隐藏消息列"><MessageSquareText className="size-5" /></button>
              <button className="grid size-11 place-items-center rounded-lg bg-[#222529] hover:bg-white/8" type="button" title="更多操作"><Ellipsis className="size-5" /></button>
              <Button className="h-11 bg-[#e01e5a] px-5 text-white hover:bg-[#c51e51]" size="sm" onClick={onClose}>
                退出抱团
              </Button>
            </div>
          </div>
          {shareOpen ? (
            <div className="border-t border-[#3a3d42] p-4">
              <ScreenSharePicker context="huddle" onClose={() => setShareOpen(false)} />
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 px-4">
      <div className="w-full max-w-[520px] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#3f0f3f] text-sm text-white shadow-2xl">
        <div className="px-5 py-4 text-center font-bold">开始在 {channelName} 中抱团</div>
        <div className="mx-5 rounded-xl border border-white/12 bg-white/12 p-4">
          <div className="relative grid h-72 place-items-center overflow-hidden rounded-lg bg-[#2b2d31]">
            {videoOn ? (
              <div className="grid size-full place-items-center bg-[linear-gradient(180deg,#706d68,#27292d)]">
                <button className="absolute right-4 top-4 grid size-10 place-items-center rounded-lg bg-[#3a3d42] hover:bg-[#56595e]" type="button" title="视频背景">
                  <ImageIcon className="size-5" />
                </button>
                <span className="rounded bg-black/35 px-3 py-1 text-xs">FaceTime高清相机</span>
              </div>
            ) : (
              <span className="grid size-32 place-items-center rounded-xl bg-[#5b2aa8] text-5xl font-bold">燕江</span>
            )}
            <div className="absolute bottom-3 flex gap-2">
              <button className={cn("grid size-9 place-items-center rounded-lg bg-[#1a1d21] hover:bg-[#3a3d42]", !micOn && "bg-[#e01e5a]")} type="button" title="麦克风" onClick={() => setMicOn((value) => !value)}>
                <Mic className="size-4" />
              </button>
              <button className={cn("grid size-9 place-items-center rounded-lg bg-[#1a1d21] hover:bg-[#3a3d42]", videoOn && "bg-[#1264a3]")} type="button" title="视频" onClick={() => setVideoOn((value) => !value)}>
                <Video className="size-4" />
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {["MacBook Pro麦克风 (Built-in)（系统默认）（首选）", "MacBook Pro扬声器 (Built-in)（系统默认）（首选）", "FaceTime高清相机"].map((item) => (
              <button key={item} className="flex min-w-0 items-center justify-between rounded-lg bg-[#1a1d21] px-3 py-2 text-left text-xs hover:bg-[#222529]" type="button">
                <span className="truncate">{item}</span>
                <ChevronDown className="size-4 shrink-0 text-[#ababad]" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-center gap-14 px-5 py-5">
          <button className="grid gap-2 text-center text-[#d1d2d3] hover:text-white" type="button" onClick={onClose}>
            <span className="grid size-12 place-items-center rounded-xl bg-white/12"><X className="size-5" /></span>
            <span>取消</span>
          </button>
          <button className="grid gap-2 text-center font-bold text-white" type="button" onClick={() => setStarted(true)}>
            <span className="grid size-12 place-items-center rounded-xl bg-[#7c5cff]"><Headphones className="size-5" /></span>
            <span>发起抱团</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function HeaderDrilldownPanel({
  type,
  nestedMenu,
  setNestedMenu,
  onClose,
}: {
  type: "details" | "invite" | "huddle" | "notifications" | "more" | "help";
  nestedMenu: string | null;
  setNestedMenu: (value: string | null) => void;
  onClose: () => void;
}) {
  const config = {
    details: {
      title: "频道详情",
      rows: ["关于", "成员", "标签页", "集成", "设置"],
    },
    invite: {
      title: "邀请团队成员",
      rows: ["按邮箱邀请", "复制邀请链接", "邀请访客或外部合作伙伴", "添加到频道"],
    },
    huddle: {
      title: "开始抱团",
      rows: ["立即发起抱团", "仅音频", "共享屏幕", "更多抱团选项"],
    },
    notifications: {
      title: "通知",
      rows: ["所有新消息", "仅提及", "静音频道", "自定义通知时间"],
    },
    more: {
      title: "更多频道操作",
      rows: ["频道详情", "复制频道链接", "管理标签页", "移动频道", "离开频道"],
    },
    help: {
      title: "帮助",
      rows: ["快捷键", "Slack 帮助中心", "联系支持", "查看更新"],
    },
  }[type];

  return (
    <div className="absolute right-4 top-12 z-40 w-[360px] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#222529] text-sm shadow-2xl">
      <div className="flex items-center justify-between border-b border-[#3a3d42] px-4 py-3">
        <p className="font-bold">{config.title}</p>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="p-2">
        {config.rows.map((row) => (
          <button
            key={row}
            className={cn(
              "flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]",
              nestedMenu === row && "bg-white/[0.08]"
            )}
            type="button"
            onClick={() => setNestedMenu(nestedMenu === row ? null : row)}
          >
            <span className="grid size-8 place-items-center rounded bg-[#1a1d21]">
              {type === "invite" ? <UserPlus className="size-4 text-[#36c5f0]" /> : null}
              {type === "huddle" ? <Headphones className="size-4 text-[#36c5f0]" /> : null}
              {type === "notifications" ? <Bell className="size-4 text-[#36c5f0]" /> : null}
              {type === "details" || type === "more" || type === "help" ? <CircleHelp className="size-4 text-[#36c5f0]" /> : null}
            </span>
            <span className="min-w-0 flex-1">{row}</span>
            <ChevronDown className={cn("size-4 text-[#ababad] transition", nestedMenu === row && "rotate-180")} />
          </button>
        ))}
      </div>
      {nestedMenu ? (
        <div className="border-t border-[#3a3d42] bg-[#1a1d21] p-3">
          {type === "huddle" ? (
            <HuddleHeaderOptionPanel option={nestedMenu} onClose={() => setNestedMenu(null)} />
          ) : (
            <>
              <p className="font-semibold">{nestedMenu}</p>
              <div className="mt-2 space-y-2">
                {["查看说明", "编辑设置", "复制链接", "打开详情面板"].map((item) => (
                  <button key={item} className="flex w-full items-center justify-between rounded border border-[#3a3d42] px-3 py-2 text-left hover:bg-white/6" type="button">
                    <span>{item}</span>
                    <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
                  </button>
                ))}
              </div>
              <p className="mt-3 rounded-md bg-[#08324f] px-3 py-2 text-xs text-[#d8f5ff]">
                已下钻到详情设置层；真实发送、删除、邀请或付费动作在克隆中不会执行。
              </p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Feed({
  feed,
  reactionState,
  onToggleReaction,
  onOpenPanel,
}: {
  feed: SlackFeedItem[];
  reactionState: Record<string, boolean>;
  onToggleReaction: (id: string) => void;
  onOpenPanel: () => void;
}) {
  const [feedMenu, setFeedMenu] = useState<{
    type: "profile" | "emoji" | "thread" | "more";
    itemId: string;
  } | null>(null);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 slack-scrollbar">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-xl border border-[#3a3d42] bg-[#222529] p-5">
          <h1 className="text-2xl font-bold">自营收车项目</h1>
          <p className="mt-2 text-sm text-[#ababad]">
            你于 6 月 1 日创建此频道。这是 # 自营收车项目频道的开头。
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {["将人员添加至频道", "添加频道说明", "向频道发送电子邮件", "选择一个模板"].map((item) => (
              <button
                key={item}
                className="rounded-lg border border-[#3a3d42] bg-[#1a1d21] px-3 py-2 text-left text-sm hover:bg-white/6"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-center">
          <button className="rounded-full border border-[#3a3d42] bg-[#222529] px-4 py-1 text-xs font-semibold">
            今天 <ChevronDown className="inline size-3" />
          </button>
        </div>
        {feed.map((item) => (
          <article
            key={item.id}
            className={cn(
              "group rounded-lg px-3 py-2 transition hover:bg-white/[0.04]",
              item.kind === "system" && "text-sm text-[#ababad]"
            )}
          >
            {item.kind === "system" ? (
              <p>{item.body}</p>
            ) : (
              <div className="flex gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-md bg-[#36c5f0] font-bold text-[#1d1c1d]">
                  {item.author.slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <button
                      className="font-bold hover:underline"
                      type="button"
                      onClick={() => setFeedMenu({ type: "profile", itemId: item.id })}
                    >
                      {item.author}
                    </button>
                    <span className="text-xs text-[#ababad]">{item.time}</span>
                  </div>
                  <p className="mt-1 text-[15px] leading-6 text-[#f8f8f8]">{item.body}</p>
                  {item.kind === "canvas" ? (
                    <button
                      className="mt-3 w-full max-w-[520px] rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3 text-left transition hover:border-[#696c71]"
                      type="button"
                      onClick={onOpenPanel}
                    >
                      <div className="mb-3 flex flex-wrap gap-1">
                        {item.tags?.map((tag) => (
                          <span key={tag} className="rounded bg-[#0b4c6d] px-1.5 py-0.5 text-xs text-[#8bd3f7]">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="grid size-9 place-items-center rounded-lg bg-[#ecb22e] text-lg">
                          🚀
                        </div>
                        <div>
                          <p className="font-bold">{item.title}</p>
                          <p className="mt-1 text-sm text-[#ababad]">{item.subtitle}</p>
                          <span className="mt-3 inline-flex items-center gap-1 rounded-md bg-[#007a5a] px-3 py-1.5 text-sm font-bold text-white">
                            <Workflow className="size-4" />
                            开始工作流程
                          </span>
                        </div>
                      </div>
                    </button>
                  ) : null}
                  {item.reactions ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.reactions.map((reaction) => (
                        <button
                          key={reaction.emoji}
                          className={cn(
                            "rounded-full border border-[#3a3d42] bg-[#222529] px-2 py-0.5 text-xs hover:border-[#1d9bd1]",
                            reactionState[`${item.id}-${reaction.emoji}`] && "border-[#1d9bd1] bg-[#0b4c6d]"
                          )}
                          type="button"
                          onClick={() => onToggleReaction(`${item.id}-${reaction.emoji}`)}
                        >
                          {reaction.emoji} {reaction.count + (reactionState[`${item.id}-${reaction.emoji}`] ? 1 : 0)}
                        </button>
                      ))}
                      <button
                        className="rounded-full border border-[#3a3d42] bg-[#222529] px-2 py-0.5 text-xs hover:border-[#1d9bd1]"
                        type="button"
                        onClick={() => setFeedMenu({ type: "emoji", itemId: item.id })}
                      >
                        +
                      </button>
                    </div>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#ababad]">
                    <button className="hover:text-white hover:underline" type="button" onClick={() => setFeedMenu({ type: "thread", itemId: item.id })}>
                      2 条回复
                    </button>
                    <button className="hover:text-white hover:underline" type="button" onClick={() => setFeedMenu({ type: "emoji", itemId: item.id })}>
                      添加表情回复
                    </button>
                    <button className="hover:text-white hover:underline" type="button" onClick={() => setFeedMenu({ type: "more", itemId: item.id })}>
                      更多操作
                    </button>
                  </div>
                  {feedMenu?.itemId === item.id ? (
                    <FeedDrilldown
                      type={feedMenu.type}
                      author={item.author}
                      onClose={() => setFeedMenu(null)}
                    />
                  ) : null}
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function FeedDrilldown({
  type,
  author,
  onClose,
}: {
  type: "profile" | "emoji" | "thread" | "more";
  author: string;
  onClose: () => void;
}) {
  const config = {
    profile: {
      title: `${author} 的个人资料`,
      rows: ["查看完整个人资料", "发送私信", "开始抱团", "复制成员 ID"],
    },
    emoji: {
      title: "添加表情回复",
      rows: ["✅ 完成", "👀 已查看", "🙌 收到", "📌 置顶关注"],
    },
    thread: {
      title: "消息列",
      rows: ["查看 2 条回复", "回复此消息", "关注消息列", "复制消息链接"],
    },
    more: {
      title: "更多消息操作",
      rows: ["复制链接", "保存以备稍后处理", "提醒我", "转发消息", "删除消息"],
    },
  }[type];

  return (
    <div className="relative mt-3 max-w-md rounded-xl border border-[#3a3d42] bg-[#222529] p-3 text-sm shadow-2xl">
      <div className="flex items-center justify-between">
        <p className="font-bold">{config.title}</p>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 space-y-1">
        {config.rows.map((row) => (
          <button key={row} className="flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button">
            <span>{row}</span>
            <ChevronDown className="size-4 rotate-[-90deg] text-[#ababad]" />
          </button>
        ))}
      </div>
      {type === "thread" ? (
        <div className="mt-3 rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3">
          <p className="text-xs text-[#ababad]">回复预览</p>
          <p className="mt-1">收到，我会继续跟进。</p>
          <textarea className="mt-3 min-h-16 w-full resize-none rounded-md border border-[#3a3d42] bg-[#222529] p-2 outline-none placeholder:text-[#696c71]" placeholder="回复消息列..." />
        </div>
      ) : null}
    </div>
  );
}

function CanvasView({
  title,
  setTitle,
  note,
  setNote,
  blocks,
  setBlocks,
  coverEditing,
  setCoverEditing,
  commentsOpen,
  setCommentsOpen,
  slashMenuOpen,
  setSlashMenuOpen,
  shareOpen,
  setShareOpen,
  moreOpen,
  setMoreOpen,
  onOpenFullCanvas,
}: {
  title: string;
  setTitle: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  blocks: SlackCanvasBlock[];
  setBlocks: (blocks: SlackCanvasBlock[]) => void;
  coverEditing: boolean;
  setCoverEditing: (open: boolean) => void;
  commentsOpen: boolean;
  setCommentsOpen: (open: boolean) => void;
  slashMenuOpen: boolean;
  setSlashMenuOpen: (open: boolean) => void;
  shareOpen: boolean;
  setShareOpen: (open: boolean) => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  onOpenFullCanvas: () => void;
}) {
  return (
    <div className="relative flex-1 overflow-y-auto bg-[#1a1d21] slack-scrollbar">
      <CanvasToolbar
        title={title}
        shareOpen={shareOpen}
        setShareOpen={setShareOpen}
        moreOpen={moreOpen}
        setMoreOpen={setMoreOpen}
        commentsOpen={commentsOpen}
        setCommentsOpen={setCommentsOpen}
        onOpenFullCanvas={onOpenFullCanvas}
      />
      <div className="mx-auto max-w-[760px] pb-16">
        <CanvasTrialBanner compact={false} />
        <CanvasCover editing={coverEditing} setEditing={setCoverEditing} />
        <CanvasEditor
          title={title}
          setTitle={setTitle}
          note={note}
          setNote={setNote}
          blocks={blocks}
          setBlocks={setBlocks}
          slashMenuOpen={slashMenuOpen}
          setSlashMenuOpen={setSlashMenuOpen}
        />
      </div>
      {commentsOpen ? <CanvasComments onClose={() => setCommentsOpen(false)} /> : null}
    </div>
  );
}

function CanvasToolbar({
  title,
  shareOpen,
  setShareOpen,
  moreOpen,
  setMoreOpen,
  commentsOpen,
  setCommentsOpen,
  onOpenFullCanvas,
}: {
  title: string;
  shareOpen: boolean;
  setShareOpen: (open: boolean) => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  commentsOpen: boolean;
  setCommentsOpen: (open: boolean) => void;
  onOpenFullCanvas: () => void;
}) {
  return (
    <div className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-[#3a3d42] bg-[#1a1d21]/95 px-4 backdrop-blur">
      <span className="truncate text-sm font-bold">{title}</span>
      <span className="rounded bg-[#4a154b] px-1.5 py-0.5 text-[11px] font-bold text-[#f4b8ff]">画板</span>
      <div className="ml-auto flex items-center gap-1">
        <IconButton label="评论" icon={MessageSquareText} bordered onClick={() => setCommentsOpen(!commentsOpen)} />
        <div className="relative">
          <Button
            className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8"
            size="sm"
            variant="outline"
            onClick={() => setShareOpen(!shareOpen)}
          >
            <Share2 className="size-4" />
            分享
          </Button>
          {shareOpen ? <SharePopover /> : null}
        </div>
        <IconButton label="打开全屏" icon={Maximize2} bordered onClick={onOpenFullCanvas} />
        <div className="relative">
          <IconButton label="更多选项" icon={Ellipsis} bordered onClick={() => setMoreOpen(!moreOpen)} />
          {moreOpen ? <CanvasMoreMenu /> : null}
        </div>
      </div>
    </div>
  );
}

function CanvasTrialBanner({ compact }: { compact: boolean }) {
  return (
    <div
      className={cn(
        "mx-4 mt-4 flex items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] text-sm",
        compact ? "p-3" : "p-4"
      )}
    >
      <span className="rounded bg-[#f4b8ff] px-1.5 py-0.5 text-[11px] font-bold text-[#3f0f3f]">专业</span>
      <p className="min-w-0 flex-1 text-[#e8e8e8]">
        单独建立画板是一项付费功能，可免费试用至 <strong>6 月 26 日</strong>。
      </p>
      <button className="font-semibold text-[#1d9bd1] hover:underline">了解更多</button>
    </div>
  );
}

function CanvasCover({
  editing,
  setEditing,
}: {
  editing: boolean;
  setEditing: (editing: boolean) => void;
}) {
  return (
    <div className="relative mx-4 mt-4 h-48 overflow-hidden rounded-t-lg border border-[#3a3d42] bg-[#efe4b8]">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#f7edc8,#e4d595)]" />
      <div className="absolute bottom-0 left-[18%] h-24 w-28 rounded-t-[48px] bg-[#5f9d54] shadow-[18px_10px_0_rgba(0,0,0,0.08)]">
        {Array.from({ length: 8 }).map((_, index) => (
          <span
            key={index}
            className="absolute size-2 rounded-full bg-[#c84b4b]"
            style={{
              left: `${16 + (index % 4) * 22}px`,
              top: `${12 + Math.floor(index / 4) * 28}px`,
            }}
          />
        ))}
      </div>
      <div className="absolute bottom-0 left-[48%] h-28 w-24 bg-[#c8a979]">
        <div className="absolute -top-10 left-0 h-0 w-0 border-b-[42px] border-l-[48px] border-r-[48px] border-b-[#b12d3b] border-l-transparent border-r-transparent" />
        <div className="absolute bottom-0 left-9 h-12 w-5 bg-[#1842b1]" />
      </div>
      <div className="absolute bottom-0 right-[16%] h-36 w-16 bg-[#4c9a73] [clip-path:polygon(50%_0,100%_100%,0_100%)]" />
      <div className="absolute right-4 top-4 flex gap-2">
        <Button className="h-8 bg-[#222529]/88 text-white hover:bg-[#222529]" size="sm" onClick={() => setEditing(!editing)}>
          <ImageIcon className="size-4" />
          编辑
        </Button>
        <Button className="h-8 bg-[#222529]/88 text-white hover:bg-[#222529]" size="sm">
          <GripVertical className="size-4" />
          重新调整位置
        </Button>
      </div>
      {editing ? (
        <div className="absolute right-4 top-14 w-64 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-2xl">
          {["上传封面", "选择 Slack 插图", "调整位置", "移除封面"].map((item) => (
            <button key={item} className="block w-full rounded px-3 py-2 text-left hover:bg-[#1264a3]">
              {item}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CanvasEditor({
  title,
  setTitle,
  note,
  setNote,
  blocks,
  setBlocks,
  slashMenuOpen,
  setSlashMenuOpen,
}: {
  title: string;
  setTitle: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  blocks: SlackCanvasBlock[];
  setBlocks: (blocks: SlackCanvasBlock[]) => void;
  slashMenuOpen: boolean;
  setSlashMenuOpen: (open: boolean) => void;
}) {
  const [blockCommand, setBlockCommand] = useState("");
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [insertionOpenFor, setInsertionOpenFor] = useState<string | null>(null);
  const canvasIdRef = useRef(0);
  const [selectedText, setSelectedText] = useState<{
    target: "title" | "note";
    label: string;
    value: string;
  } | null>(null);

  function nextCanvasId(prefix: string) {
    canvasIdRef.current += 1;
    return `${prefix}-${canvasIdRef.current}`;
  }

  function createCanvasBlock(commandId: string): SlackCanvasBlock {
    const nextId = nextCanvasId(commandId);
    if (commandId === "heading") {
      return { id: nextId, kind: "heading", text: "新的标题" };
    }
    if (commandId === "checklist") {
      return {
        id: nextId,
        kind: "checklist",
        title: "新的待办事项",
        items: [{ id: nextCanvasId("todo"), label: "输入待办事项", done: false }],
      };
    }
    if (commandId === "workflow") {
      return {
        id: nextId,
        kind: "workflow",
        title: "新销售交易跟踪列表",
        subtitle: "建立销售交易跟踪列表",
        status: "ready",
      };
    }
    if (commandId === "file") {
      return { id: nextId, kind: "canvas-link", title: "新的文件或链接", subtitle: "文件" };
    }
    if (commandId === "table") {
      return {
        id: nextId,
        kind: "table",
        title: "项目待办",
        columns: ["名称", "负责人", "截止日期"],
        rows: [["无标题项目", "未分派", "选择日期"]],
      };
    }
    return { id: nextId, kind: "paragraph", text: "新的文本块" };
  }

  function insertCanvasBlock(commandId: string, afterBlockId?: string) {
    const nextBlock = createCanvasBlock(commandId);
    const anchorIndex = afterBlockId ? blocks.findIndex((block) => block.id === afterBlockId) : -1;
    const nextBlocks = anchorIndex >= 0
      ? [...blocks.slice(0, anchorIndex + 1), nextBlock, ...blocks.slice(anchorIndex + 1)]
      : [...blocks, nextBlock];
    setBlocks(nextBlocks);
    setSelectedBlockId(nextBlock.id);
    setEditingBlockId(nextBlock.id);
    setInsertionOpenFor(null);
    setSlashMenuOpen(false);
    setBlockCommand("");
  }

  function cloneCanvasBlock(block: SlackCanvasBlock): SlackCanvasBlock {
    const suffix = nextCanvasId("copy");
    if (block.kind === "checklist") {
      return {
        ...block,
        id: `${block.id}-copy-${suffix}`,
        items: block.items.map((item, index) => ({ ...item, id: `${item.id}-copy-${suffix}-${index}` })),
      };
    }
    if (block.kind === "table") {
      return {
        ...block,
        id: `${block.id}-copy-${suffix}`,
        columns: [...block.columns],
        rows: block.rows.map((row) => [...row]),
      };
    }
    return { ...block, id: `${block.id}-copy-${suffix}` };
  }

  function duplicateBlock(blockId: string) {
    const block = blocks.find((item) => item.id === blockId);
    const index = blocks.findIndex((item) => item.id === blockId);
    if (!block || index < 0) return;
    const copy = cloneCanvasBlock(block);
    setBlocks([...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)]);
    setSelectedBlockId(copy.id);
    setEditingBlockId(null);
  }

  function deleteBlock(blockId: string) {
    setBlocks(blocks.filter((block) => block.id !== blockId));
    setSelectedBlockId(null);
    setEditingBlockId(null);
    setInsertionOpenFor(null);
  }

  function captureTextSelection(element: HTMLInputElement | HTMLTextAreaElement, target: "title" | "note", label: string) {
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    const value = element.value.slice(start, end).trim();
    setSelectedText(value ? { target, label, value } : null);
  }

  function applySelectionFormat(format: "bold" | "link" | "comment" | "copy") {
    if (!selectedText) return;
    if (format === "copy") {
      setSelectedText(null);
      return;
    }
    const nextValue = format === "bold"
      ? `**${selectedText.value}**`
      : format === "link"
        ? `[${selectedText.value}](https://)`
        : `${selectedText.value}（评论）`;
    if (selectedText.target === "title") {
      setTitle(title.replace(selectedText.value, nextValue));
    } else {
      setNote(note.replace(selectedText.value, nextValue));
    }
    setSelectedText(null);
  }

  function toggleChecklist(blockId: string, itemId: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "checklist" || block.id !== blockId) return block;
        return {
          ...block,
          items: block.items.map((item) =>
            item.id === itemId ? { ...item, done: !item.done } : item
          ),
        };
      })
    );
  }

  function updateTextBlock(blockId: string, text: string) {
    setBlocks(
      blocks.map((block) =>
        (block.kind === "heading" || block.kind === "paragraph" || block.kind === "quote") && block.id === blockId
          ? { ...block, text }
          : block
      )
    );
  }

  function updateWorkflowBlock(blockId: string, field: "title" | "subtitle", value: string) {
    setBlocks(
      blocks.map((block) =>
        block.kind === "workflow" && block.id === blockId ? { ...block, [field]: value } : block
      )
    );
  }

  function updateChecklistTitle(blockId: string, value: string) {
    setBlocks(
      blocks.map((block) =>
        block.kind === "checklist" && block.id === blockId ? { ...block, title: value } : block
      )
    );
  }

  function updateChecklistItem(blockId: string, itemId: string, value: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "checklist" || block.id !== blockId) return block;
        return {
          ...block,
          items: block.items.map((item) => (item.id === itemId ? { ...item, label: value } : item)),
        };
      })
    );
  }

  function addChecklistItem(blockId: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "checklist" || block.id !== blockId) return block;
        return {
          ...block,
          items: [...block.items, { id: nextCanvasId("todo"), label: "新的待办事项", done: false }],
        };
      })
    );
  }

  function updateCanvasLink(blockId: string, field: "title" | "subtitle", value: string) {
    setBlocks(
      blocks.map((block) =>
        block.kind === "canvas-link" && block.id === blockId ? { ...block, [field]: value } : block
      )
    );
  }

  function updateTableTitle(blockId: string, value: string) {
    setBlocks(
      blocks.map((block) =>
        block.kind === "table" && block.id === blockId ? { ...block, title: value } : block
      )
    );
  }

  function updateTableColumn(blockId: string, columnIndex: number, value: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "table" || block.id !== blockId) return block;
        return {
          ...block,
          columns: block.columns.map((column, index) => (index === columnIndex ? value : column)),
        };
      })
    );
  }

  function updateTableCell(blockId: string, rowIndex: number, cellIndex: number, value: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "table" || block.id !== blockId) return block;
        return {
          ...block,
          rows: block.rows.map((row, currentRowIndex) =>
            currentRowIndex === rowIndex
              ? block.columns.map((_, currentCellIndex) => (currentCellIndex === cellIndex ? value : row[currentCellIndex] ?? ""))
              : row
          ),
        };
      })
    );
  }

  function addTableRow(blockId: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "table" || block.id !== blockId) return block;
        return {
          ...block,
          rows: [...block.rows, block.columns.map(() => "")],
        };
      })
    );
  }

  function addTableColumn(blockId: string) {
    setBlocks(
      blocks.map((block) => {
        if (block.kind !== "table" || block.id !== blockId) return block;
        return {
          ...block,
          columns: [...block.columns, "新字段"],
          rows: block.rows.map((row) => [...row, ""]),
        };
      })
    );
  }

  function startWorkflow(blockId: string) {
    setBlocks(
      blocks.map((block) =>
        block.kind === "workflow" && block.id === blockId
          ? { ...block, status: block.status === "ready" ? "running" : "done" }
          : block
      )
    );
  }

  function submitTextBlock() {
    const text = blockCommand.trim();
    if (!text || text === "/" || text === "、") return;
    const nextBlock: SlackCanvasBlock = { id: nextCanvasId("paragraph"), kind: "paragraph", text };
    setBlocks([...blocks, nextBlock]);
    setSelectedBlockId(nextBlock.id);
    setBlockCommand("");
    setSlashMenuOpen(false);
  }

  function firstMatchingCanvasCommand() {
    const normalizedQuery = blockCommand.replace(/[、/]/g, "").trim().toLowerCase();
    return (
      canvasSlashCommands.find((command) =>
        `${command.label} ${command.description}`.toLowerCase().includes(normalizedQuery)
      ) ?? canvasSlashCommands[0]
    ).id;
  }

  return (
    <div className="mx-4 rounded-b-lg border-x border-b border-[#3a3d42] bg-[#1a1d21] px-14 py-8">
      {selectedText ? (
        <div className="sticky top-14 z-10 mb-3 flex items-center gap-1 rounded-lg border border-[#3a3d42] bg-[#222529] px-2 py-1 text-xs shadow-2xl">
          <span className="mr-1 text-[#ababad]">{selectedText.label}</span>
          <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" title="粗体" onClick={() => applySelectionFormat("bold")}>
            <Bold className="size-4" />
          </button>
          <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" title="链接" onClick={() => applySelectionFormat("link")}>
            <Link2 className="size-4" />
          </button>
          <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" title="评论" onClick={() => applySelectionFormat("comment")}>
            <MessageSquareText className="size-4" />
          </button>
          <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" title="复制" onClick={() => applySelectionFormat("copy")}>
            <Copy className="size-4" />
          </button>
          <span className="min-w-0 truncate px-2 text-[#d1d2d3]">{`"${selectedText.value}"`}</span>
        </div>
      ) : null}
      <input
        className="w-full bg-transparent text-4xl font-bold tracking-normal outline-none placeholder:text-[#696c71]"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onSelect={(event) => captureTextSelection(event.currentTarget, "title", "标题选择")}
        aria-label="画板标题"
      />
      <textarea
        className="mt-5 min-h-20 w-full resize-none bg-transparent text-[15px] leading-6 text-[#f8f8f8] outline-none placeholder:text-[#696c71]"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onSelect={(event) => captureTextSelection(event.currentTarget, "note", "正文选择")}
        aria-label="画板正文"
      />
      <div className="mt-3 space-y-3">
        {blocks.map((block) => (
          <CanvasBlock
            key={block.id}
            block={block}
            selected={selectedBlockId === block.id}
            editing={editingBlockId === block.id}
            insertionOpen={insertionOpenFor === block.id}
            onSelect={() => {
              setSelectedBlockId(block.id);
              setSelectedText(null);
            }}
            onEdit={() => setEditingBlockId(editingBlockId === block.id ? null : block.id)}
            onDoneEdit={() => setEditingBlockId(null)}
            onToggleInsert={() => setInsertionOpenFor(insertionOpenFor === block.id ? null : block.id)}
            onInsertAfter={(commandId) => insertCanvasBlock(commandId, block.id)}
            onDuplicate={() => duplicateBlock(block.id)}
            onDelete={() => deleteBlock(block.id)}
            onToggleChecklist={toggleChecklist}
            onStartWorkflow={startWorkflow}
            onUpdateTextBlock={updateTextBlock}
            onUpdateWorkflowBlock={updateWorkflowBlock}
            onUpdateChecklistTitle={updateChecklistTitle}
            onUpdateChecklistItem={updateChecklistItem}
            onAddChecklistItem={addChecklistItem}
            onUpdateCanvasLink={updateCanvasLink}
            onUpdateTableTitle={updateTableTitle}
            onUpdateTableColumn={updateTableColumn}
            onUpdateTableCell={updateTableCell}
            onAddTableRow={addTableRow}
            onAddTableColumn={addTableColumn}
          />
        ))}
      </div>
      <div className="relative mt-5">
        <div className="flex w-full items-center gap-2 rounded-md border border-dashed border-[#56595e] px-3 py-2 text-sm text-[#ababad] focus-within:border-[#8c8d91] focus-within:text-white hover:border-[#8c8d91] hover:text-white">
          <Plus className="size-4" />
          <input
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#ababad]"
            placeholder="输入 / 添加块、列表、工作流程或文件"
            value={blockCommand}
            onChange={(event) => {
              setBlockCommand(event.target.value);
              setSlashMenuOpen(
                event.target.value.trimStart().startsWith("/") ||
                  event.target.value.trimStart().startsWith("、")
              );
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && slashMenuOpen) {
                event.preventDefault();
                insertCanvasBlock(firstMatchingCanvasCommand());
              } else if (event.key === "Enter") {
                event.preventDefault();
                submitTextBlock();
              }
              if (event.key === "Escape") {
                setSlashMenuOpen(false);
                setBlockCommand("");
              }
            }}
            onFocus={() => {
              if (blockCommand.trimStart().startsWith("/") || blockCommand.trimStart().startsWith("、")) {
                setSlashMenuOpen(true);
              }
            }}
          />
        </div>
        {slashMenuOpen ? (
          <SlashCommandMenu
            title="画板块组件"
            query={blockCommand}
            commands={canvasSlashCommands}
            onSelect={insertCanvasBlock}
          />
        ) : null}
      </div>
    </div>
  );
}

function CanvasBlock({
  block,
  selected,
  editing,
  insertionOpen,
  onSelect,
  onEdit,
  onDoneEdit,
  onToggleInsert,
  onInsertAfter,
  onDuplicate,
  onDelete,
  onToggleChecklist,
  onStartWorkflow,
  onUpdateTextBlock,
  onUpdateWorkflowBlock,
  onUpdateChecklistTitle,
  onUpdateChecklistItem,
  onAddChecklistItem,
  onUpdateCanvasLink,
  onUpdateTableTitle,
  onUpdateTableColumn,
  onUpdateTableCell,
  onAddTableRow,
  onAddTableColumn,
}: {
  block: SlackCanvasBlock;
  selected: boolean;
  editing: boolean;
  insertionOpen: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDoneEdit: () => void;
  onToggleInsert: () => void;
  onInsertAfter: (commandId: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleChecklist: (blockId: string, itemId: string) => void;
  onStartWorkflow: (blockId: string) => void;
  onUpdateTextBlock: (blockId: string, text: string) => void;
  onUpdateWorkflowBlock: (blockId: string, field: "title" | "subtitle", value: string) => void;
  onUpdateChecklistTitle: (blockId: string, value: string) => void;
  onUpdateChecklistItem: (blockId: string, itemId: string, value: string) => void;
  onAddChecklistItem: (blockId: string) => void;
  onUpdateCanvasLink: (blockId: string, field: "title" | "subtitle", value: string) => void;
  onUpdateTableTitle: (blockId: string, value: string) => void;
  onUpdateTableColumn: (blockId: string, columnIndex: number, value: string) => void;
  onUpdateTableCell: (blockId: string, rowIndex: number, cellIndex: number, value: string) => void;
  onAddTableRow: (blockId: string) => void;
  onAddTableColumn: (blockId: string) => void;
}) {
  const toolbarButtonClass = "grid size-7 place-items-center rounded hover:bg-white/8";
  const inputClass = "w-full rounded border border-[#56595e] bg-[#1a1d21] px-2 py-1 text-sm outline-none focus:border-[#36c5f0]";

  function stopEvent(event: MouseEvent) {
    event.stopPropagation();
  }

  const toolbar = selected ? (
    <div className="absolute -top-9 right-0 z-20 flex items-center gap-1 rounded-lg border border-[#3a3d42] bg-[#222529] p-1 text-[#d1d2d3] shadow-2xl">
      <button className={toolbarButtonClass} type="button" title="编辑内容" onClick={(event) => { stopEvent(event); onEdit(); }}>
        <PenLine className="size-4" />
      </button>
      <button className={toolbarButtonClass} type="button" title="插入内容" onClick={(event) => { stopEvent(event); onToggleInsert(); }}>
        <Plus className="size-4" />
      </button>
      <button className={toolbarButtonClass} type="button" title="复制块" onClick={(event) => { stopEvent(event); onDuplicate(); }}>
        <Copy className="size-4" />
      </button>
      <button className={toolbarButtonClass} type="button" title="复制链接" onClick={stopEvent}>
        <Link2 className="size-4" />
      </button>
      <button className={toolbarButtonClass} type="button" title="评论" onClick={stopEvent}>
        <MessageSquareText className="size-4" />
      </button>
      <button className={cn(toolbarButtonClass, "text-[#ff7a9b]")} type="button" title="删除" onClick={(event) => { stopEvent(event); onDelete(); }}>
        <Trash2 className="size-4" />
      </button>
    </div>
  ) : null;

  const insertionMenu = insertionOpen ? (
    <div className="absolute left-8 top-full z-30 mt-2 w-80 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-2xl">
      <p className="px-2 pb-2 pt-1 text-xs font-semibold text-[#ababad]">插入内容</p>
      {canvasSlashCommands.map((command) => (
        <button
          key={command.id}
          className="flex w-full items-start gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]"
          type="button"
          onClick={(event) => {
            stopEvent(event);
            onInsertAfter(command.id);
          }}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded bg-[#1a1d21]">
            <command.icon className="size-4 text-[#36c5f0]" />
          </span>
          <span>
            <span className="block font-semibold">{command.label}</span>
            <span className="block text-xs text-[#ababad]">{command.description}</span>
          </span>
        </button>
      ))}
    </div>
  ) : null;

  let content: ReactNode = null;

  if (block.kind === "heading") {
    content = editing ? (
      <input className={cn(inputClass, "text-lg font-bold")} value={block.text} onClick={stopEvent} onChange={(event) => onUpdateTextBlock(block.id, event.target.value)} onBlur={onDoneEdit} />
    ) : (
      <h3 className="pt-3 text-lg font-bold">{block.text}</h3>
    );
  }

  if (block.kind === "paragraph" || block.kind === "quote") {
    content = editing ? (
      <textarea className={cn(inputClass, "min-h-20 resize-none leading-6")} value={block.text} onClick={stopEvent} onChange={(event) => onUpdateTextBlock(block.id, event.target.value)} onBlur={onDoneEdit} />
    ) : (
      <p className={cn("text-[15px] leading-6 text-[#d1d2d3]", block.kind === "quote" && "border-l-2 border-[#56595e] pl-3 italic")}>{block.text}</p>
    );
  }

  if (block.kind === "workflow") {
    content = (
      <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-[#ecb22e] text-lg">🚀</div>
          <div className="min-w-0 flex-1">
            {editing ? (
              <div className="space-y-2" onClick={stopEvent}>
                <input className={inputClass} value={block.title} onChange={(event) => onUpdateWorkflowBlock(block.id, "title", event.target.value)} />
                <input className={inputClass} value={block.subtitle} onChange={(event) => onUpdateWorkflowBlock(block.id, "subtitle", event.target.value)} onBlur={onDoneEdit} />
              </div>
            ) : (
              <>
                <p className="font-bold">{block.title}</p>
                <p className="mt-1 text-sm text-[#ababad]">{block.subtitle}</p>
              </>
            )}
            <Button className="mt-3 h-8 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm" onClick={() => onStartWorkflow(block.id)}>
              <Workflow className="size-4" />
              {block.status === "ready" ? "开始工作流程" : block.status === "running" ? "运行中" : "已完成"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (block.kind === "checklist") {
    content = (
      <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
        {editing ? (
          <input className={cn(inputClass, "mb-3 font-bold")} value={block.title} onClick={stopEvent} onChange={(event) => onUpdateChecklistTitle(block.id, event.target.value)} />
        ) : (
          <p className="mb-3 font-bold">{block.title}</p>
        )}
        <div className="space-y-2">
          {block.items.map((item) => (
            <div key={item.id} className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-white/6">
              <button type="button" onClick={(event) => { stopEvent(event); onToggleChecklist(block.id, item.id); }}>
                {item.done ? <CheckSquare2 className="size-4 text-[#2bac76]" /> : <Square className="size-4 text-[#ababad]" />}
              </button>
              {editing ? (
                <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" value={item.label} onClick={stopEvent} onChange={(event) => onUpdateChecklistItem(block.id, item.id, event.target.value)} />
              ) : (
                <span className={cn("text-sm", item.done && "text-[#ababad] line-through")}>{item.label}</span>
              )}
            </div>
          ))}
          {(editing || selected) ? (
            <button className="mt-2 flex items-center gap-2 rounded px-2 py-1.5 text-sm text-[#ababad] hover:bg-white/6 hover:text-white" type="button" onClick={(event) => { stopEvent(event); onAddChecklistItem(block.id); }}>
              <Plus className="size-4" />
              添加待办事项
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (block.kind === "canvas-link") {
    content = (
      <div className="flex w-full items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left hover:border-[#696c71]">
        <div className="grid size-10 place-items-center rounded-lg bg-[#36c5f0] text-[#1d1c1d]">
          <FileText className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="space-y-2" onClick={stopEvent}>
              <input className={inputClass} value={block.title} onChange={(event) => onUpdateCanvasLink(block.id, "title", event.target.value)} />
              <input className={inputClass} value={block.subtitle} onChange={(event) => onUpdateCanvasLink(block.id, "subtitle", event.target.value)} onBlur={onDoneEdit} />
            </div>
          ) : (
            <>
              <p className="font-bold">{block.title}</p>
              <p className="text-sm text-[#ababad]">{block.subtitle}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (block.kind === "table") {
    content = (
      <div className="overflow-hidden rounded-lg border border-[#3a3d42] bg-[#222529]">
        <div className="flex items-center gap-2 border-b border-[#3a3d42] px-3 py-2">
          <Table2 className="size-4 text-[#36c5f0]" />
          {editing ? (
            <input className={cn(inputClass, "font-bold")} value={block.title} onClick={stopEvent} onChange={(event) => onUpdateTableTitle(block.id, event.target.value)} />
          ) : (
            <p className="font-bold">{block.title}</p>
          )}
        </div>
        <div className="overflow-x-auto slack-scrollbar">
          <table className="w-full min-w-[520px] table-fixed border-collapse text-sm">
            <thead>
              <tr className="bg-[#1a1d21] text-xs font-semibold text-[#ababad]">
                {block.columns.map((column, columnIndex) => (
                  <th key={`${block.id}-column-${columnIndex}`} className="border-r border-[#3a3d42] px-3 py-2 text-left last:border-r-0">
                    {editing ? (
                      <input className="w-full bg-transparent outline-none" value={column} onClick={stopEvent} onChange={(event) => onUpdateTableColumn(block.id, columnIndex, event.target.value)} />
                    ) : (
                      column
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={`${block.id}-${rowIndex}`}>
                  {block.columns.map((_, cellIndex) => (
                    <td key={`${block.id}-${rowIndex}-${cellIndex}`} className="border-r border-t border-[#3a3d42] px-3 py-2 last:border-r-0">
                      {editing ? (
                        <input className="w-full bg-transparent outline-none" value={row[cellIndex] ?? ""} onClick={stopEvent} onChange={(event) => onUpdateTableCell(block.id, rowIndex, cellIndex, event.target.value)} />
                      ) : (
                        row[cellIndex] ?? ""
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(editing || selected) ? (
          <div className="flex gap-2 border-t border-[#3a3d42] px-3 py-2">
            <Button className="h-7 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={(event) => { stopEvent(event); onAddTableRow(block.id); }}>
              <Plus className="size-4" />
              添加行
            </Button>
            <Button className="h-7 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={(event) => { stopEvent(event); onAddTableColumn(block.id); }}>
              <Plus className="size-4" />
              添加列
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  if (!content) return null;

  return (
    <div
      className={cn(
        "relative rounded-lg border border-transparent px-2 py-2 transition",
        selected && "border-[#36c5f0] bg-[#0b4c6f]/24 shadow-[0_0_0_1px_rgba(54,197,240,0.24)]"
      )}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      {toolbar}
      {content}
      {insertionMenu}
    </div>
  );
}

function SharePopover() {
  return (
    <div className="absolute right-0 top-10 z-30 w-80 rounded-xl border border-[#3a3d42] bg-[#222529] p-4 text-sm shadow-2xl">
      <p className="font-bold">分享画板</p>
      <p className="mt-1 text-[#ababad]">只有此工作区中的成员可以查看。</p>
      <div className="mt-3 flex items-center gap-2 rounded-md border border-[#3a3d42] bg-[#1a1d21] px-3 py-2">
        <UserPlus className="size-4 text-[#ababad]" />
        <span className="flex-1 text-[#d1d2d3]">添加人员或频道</span>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-md bg-white/6 px-3 py-2">
        <span>guazi 中的任何人</span>
        <span className="text-[#ababad]">可查看</span>
      </div>
      <Button className="mt-3 h-8 w-full bg-[#007a5a] text-white hover:bg-[#148567]" size="sm">
        <Copy className="size-4" />
        复制链接
      </Button>
    </div>
  );
}

function CanvasMoreMenu() {
  return (
    <div className="absolute right-0 top-9 z-30 w-60 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-2xl">
      {[
        { label: "复制链接", icon: Copy },
        { label: "添加至已加星标", icon: Star },
        { label: "查看画板详情", icon: FileText },
        { label: "移动到频道", icon: Folder },
        { label: "删除画板", icon: Trash2 },
      ].map((item) => (
        <button key={item.label} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]">
          <item.icon className="size-4" />
          {item.label}
        </button>
      ))}
    </div>
  );
}

function CanvasComments({ onClose }: { onClose: () => void }) {
  return (
    <aside className="absolute bottom-0 right-0 top-12 z-10 w-80 border-l border-[#3a3d42] bg-[#1a1d21] shadow-2xl">
      <div className="flex h-12 items-center justify-between border-b border-[#3a3d42] px-4">
        <p className="font-bold">评论</p>
        <IconButton label="关闭评论" icon={X} onClick={onClose} />
      </div>
      <div className="space-y-4 p-4 text-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded bg-[#36c5f0] text-xs font-bold text-[#1d1c1d]">罗</span>
            <strong>罗燕江</strong>
            <span className="text-xs text-[#ababad]">刚刚</span>
          </div>
          <p className="mt-2 text-[#d1d2d3]">这里可以记录画板修改意见和上下文讨论。</p>
        </div>
        <textarea className="min-h-24 w-full resize-none rounded-lg border border-[#3a3d42] bg-[#222529] p-3 outline-none placeholder:text-[#696c71]" placeholder="添加评论..." />
        <Button className="h-8 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm">评论</Button>
      </div>
    </aside>
  );
}

function CanvasFullScreen({
  title,
  setTitle,
  note,
  setNote,
  blocks,
  setBlocks,
  shareOpen,
  setShareOpen,
  moreOpen,
  setMoreOpen,
  commentsOpen,
  setCommentsOpen,
  slashMenuOpen,
  setSlashMenuOpen,
  onClose,
}: {
  title: string;
  setTitle: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  blocks: SlackCanvasBlock[];
  setBlocks: (blocks: SlackCanvasBlock[]) => void;
  shareOpen: boolean;
  setShareOpen: (open: boolean) => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  commentsOpen: boolean;
  setCommentsOpen: (open: boolean) => void;
  slashMenuOpen: boolean;
  setSlashMenuOpen: (open: boolean) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 bg-[#1a1d21]">
      <div className="flex h-12 items-center gap-2 border-b border-[#3a3d42] px-4">
        <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onClose}>
          <Minimize2 className="size-4" />
          返回频道
        </Button>
        <span className="truncate font-bold">{title}</span>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="评论" icon={MessageSquareText} bordered onClick={() => setCommentsOpen(!commentsOpen)} />
          <div className="relative">
            <Button className="h-8 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm" onClick={() => setShareOpen(!shareOpen)}>
              <Share2 className="size-4" />
              分享
            </Button>
            {shareOpen ? <SharePopover /> : null}
          </div>
          <div className="relative">
            <IconButton label="更多选项" icon={Ellipsis} bordered onClick={() => setMoreOpen(!moreOpen)} />
            {moreOpen ? <CanvasMoreMenu /> : null}
          </div>
          <IconButton label="关闭" icon={X} bordered onClick={onClose} />
        </div>
      </div>
      <div className="relative h-[calc(100vh-48px)] overflow-y-auto slack-scrollbar">
        <div className="mx-auto max-w-4xl pb-20">
          <CanvasTrialBanner compact />
          <CanvasCover editing={false} setEditing={() => undefined} />
          <CanvasEditor
            title={title}
            setTitle={setTitle}
            note={note}
            setNote={setNote}
            blocks={blocks}
            setBlocks={setBlocks}
            slashMenuOpen={slashMenuOpen}
            setSlashMenuOpen={setSlashMenuOpen}
          />
        </div>
        {commentsOpen ? <CanvasComments onClose={() => setCommentsOpen(false)} /> : null}
      </div>
    </div>
  );
}

function TodoListView({
  items,
  setItems,
  search,
  setSearch,
}: {
  items: SlackListItem[];
  setItems: (items: SlackListItem[]) => void;
  search: string;
  setSearch: (value: string) => void;
}) {
  const listIdRef = useRef(0);
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  function toggleItem(id: string) {
    setItems(items.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  }

  function addItem() {
    setItems([
      ...items,
      {
        id: `list-${(listIdRef.current += 1)}`,
        name: "无标题项目",
        done: false,
      },
    ]);
  }

  return (
    <div className="flex-1 overflow-auto bg-[#1a1d21] px-8 py-7 slack-scrollbar">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-start justify-between">
          <input
            className="min-w-0 flex-1 bg-transparent text-3xl font-bold outline-none"
            aria-label="列表标题"
            value="项目待办"
            readOnly
          />
          <IconButton label="更多列表操作" icon={Ellipsis} bordered />
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button className="h-8 border-[#3a3d42] bg-[#222529] text-white hover:bg-white/8" size="sm" variant="outline">
            <Folder className="size-4" />
            所有项目
            <ChevronDown className="size-4" />
          </Button>
          <div className="flex h-8 items-center gap-2 rounded-md border border-[#3a3d42] bg-[#222529] px-2">
            <Search className="size-4 text-[#ababad]" />
            <input
              className="w-44 bg-transparent text-sm outline-none placeholder:text-[#696c71]"
              placeholder="搜索"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Button className="h-8 border-[#3a3d42] bg-[#222529] text-white hover:bg-white/8" size="sm" variant="outline">
            <SlidersHorizontal className="size-4" />
            编辑视图
          </Button>
          <Button className="h-8 border-[#3a3d42] bg-transparent text-[#ababad] hover:bg-white/8 hover:text-white" size="sm" variant="outline">
            <Plus className="size-4" />
            添加字段
          </Button>
        </div>
        <div className="overflow-hidden rounded-lg border border-[#2f3237] bg-[#111315] shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]">
          <div className="grid min-w-[760px] grid-cols-[88px_minmax(260px,1fr)_220px_180px_48px] border-b border-[#2f3237] bg-[#15171a] text-xs font-semibold text-[#ababad]">
            <div className="flex h-11 items-center gap-2 border-r border-[#2f3237] px-4">
              <CheckSquare2 className="size-4" />
              已完成
            </div>
            <div className="flex h-11 items-center border-r border-[#2f3237] px-4">名称</div>
            <div className="flex h-11 items-center border-r border-[#2f3237] px-4">被分派人</div>
            <div className="flex h-11 items-center border-r border-[#2f3237] px-4">截止日期</div>
            <button className="grid h-11 place-items-center hover:bg-white/8" type="button">
              <Plus className="size-4" />
            </button>
          </div>
          <div className="min-w-[760px]">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-[88px_minmax(260px,1fr)_220px_180px_48px] border-b border-[#2f3237] text-sm last:border-b-0 hover:bg-white/[0.035]"
              >
                <button
                  className="flex h-12 items-center border-r border-[#2f3237] px-4"
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-label={item.done ? "已完成" : "未完成"}
                >
                  {item.done ? <CheckSquare2 className="size-5 text-[#2bac76]" /> : <Square className="size-5 text-[#8c8d91]" />}
                </button>
                <div className={cn("flex h-12 items-center border-r border-[#2f3237] px-4 font-semibold", item.done && "text-[#8c8d91] line-through")}>
                  {item.name}
                </div>
                <button className="flex h-12 items-center gap-2 border-r border-[#2f3237] px-4 text-[#ababad] hover:text-white" type="button">
                  <User className="size-4" />
                  {item.assignee ?? ""}
                </button>
                <button className="flex h-12 items-center gap-2 border-r border-[#2f3237] px-4 text-[#ababad] hover:text-white" type="button">
                  <CalendarDays className={cn("size-4", item.dueDate && "text-[#e01e5a]")} />
                  {item.dueDate ? <span className="rounded-full bg-[#e01e5a]/18 px-2 py-0.5 text-[#ff7a9b]">{item.dueDate}</span> : null}
                </button>
                <button className="grid h-12 place-items-center text-[#696c71] hover:text-white" type="button">
                  <Ellipsis className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <button className="flex h-11 w-full min-w-[760px] items-center gap-2 px-4 text-left text-sm text-[#ababad] hover:bg-white/[0.035] hover:text-white" type="button" onClick={addItem}>
            <Plus className="size-4" />
            添加项目
          </button>
        </div>
        <Button className="mt-4 h-9 bg-[#611f69] text-white hover:bg-[#7c2c83]" size="sm" onClick={addItem}>
          <Plus className="size-4" />
          添加项目至列表
        </Button>
      </div>
    </div>
  );
}

function SecondaryView({ view }: { view: SlackChannelViewId }) {
  if (view === "workflow") {
    return <WorkflowAutomationView />;
  }

  const config = {
    todos: {
      title: "项目待办",
      icon: CheckSquare2,
      rows: ["确认交易跟踪字段", "补充收车专题风险", "下周同步项目结论"],
    },
    docs: {
      title: "项目文档",
      icon: Folder,
      rows: ["收车专题说明", "交易跟踪列表字段", "频道使用规范"],
    },
    messages: {
      title: "消息",
      icon: MessageCircle,
      rows: [],
    },
    canvas: {
      title: "我的画板",
      icon: PenLine,
      rows: [],
    },
  }[view];

  return (
    <div className="flex-1 overflow-y-auto p-8 slack-scrollbar">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-[#222529]">
            <config.icon className="size-5 text-[#36c5f0]" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">{config.title}</h2>
            <p className="text-sm text-[#ababad]">这个标签会像 Slack 一样在频道内部保持上下文。</p>
          </div>
        </div>
        <div className="mt-6 space-y-3">
          {config.rows.map((row, index) => (
            <button key={row} className="flex w-full items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left hover:border-[#696c71]">
              <span className="grid size-8 place-items-center rounded bg-[#1a1d21] text-sm">{index + 1}</span>
              <span>{row}</span>
              {view === "todos" ? <Check className="ml-auto size-4 text-[#2bac76]" /> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

type WorkflowBuilderPanel =
  | "none"
  | "trigger-picker"
  | "link-trigger"
  | "webhook-trigger"
  | "webhook-variables"
  | "schedule-trigger"
  | "keyword-trigger"
  | "join-channel-trigger"
  | "list-update-trigger"
  | "reaction-trigger"
  | "step-picker"
  | "message-step"
  | "form-step"
  | "form-question"
  | "button-editor"
  | "generic-step"
  | "publish-review";

const workflowTriggerCategories = ["Slack", "Asana", "Basecamp", "Bitbucket", "ClickUp", "GitHub Enterprise Server", "Linear", "Monday", "PagerDuty", "Wrike"];

const workflowTriggers = [
  { title: "按时间表", subtitle: "" },
  { title: "从 webhook", subtitle: "从第三方活动启动" },
  { title: "当含有关键字的消息被发布时", subtitle: "当发布的消息符合特定条件时启动" },
  { title: "来自 Slack 中的链接", subtitle: "点击时启动" },
  { title: "有人加入频道时", subtitle: "" },
  { title: "在更新列表项目时", subtitle: "" },
  { title: "在使用表情回复时", subtitle: "在成员回复消息后启动" },
];

const workflowStepCategories = ["探索", "表单", "公用事业", "画板", "列表", "频道", "消息", "用户", "Salesforce"];
const workflowApps = [
  "Adobe Acrobat Sign",
  "Airtable",
  "Asana",
  "Basecamp",
  "Bitbucket",
  "Box",
  "Box Sign",
  "Calendly",
  "ClickUp",
  "Deel",
  "Dialpad",
  "DocuSign",
  "Dropbox",
  "Dropbox Sign",
  "FireHydrant",
  "Giphy",
  "GitHub",
  "GitHub Enterprise Server",
  "GitLab",
  "Google Calendar",
  "Google Mail",
  "Google Meet",
  "Google Sheets",
  "Google Tasks",
  "Greenhouse Onboarding",
  "Greenhouse Recruiting",
  "Guru",
  "Intercom",
  "JIRA Cloud",
  "Jira Data Center",
  "LaunchDarkly",
  "Lever",
  "Linear",
  "Loopio",
  "Lucid",
  "Mailchimp",
  "Microsoft Excel",
  "Microsoft OneDrive",
  "Microsoft OneNote",
  "Microsoft Outlook Calendar",
  "Microsoft Outlook Email",
  "Microsoft Teams Calls",
  "Miro",
  "Monday",
  "Notion",
  "PagerDuty",
  "Ramp",
  "RingCentral",
  "Rootly",
  "Salesforce",
  "ServiceNow",
  "SmartRecruiters",
  "Smartsheet",
  "Snyk",
  "SurveyMonkey",
  "Travis CI",
  "Twilio",
  "Typeform",
  "Webex",
  "Workast",
  "Wrangle",
  "Wrike",
  "Zendesk",
  "Zoom",
];
const workflowVariables = ["插入所有数据", "工作流程启动的时间", "使用工作流程的频道", "使用这个工作流程的人员", "运行工作流程的画板"];
const workflowQuestionTypes = ["简短回答", "段落", "富文本编辑器", "下拉菜单", "多项选择", "复选框", "文件上传", "Slack 用户", "多个 Slack 用户", "Slack 频道", "多个 Slack 频道", "日期", "日期/时间", "编号"];
const workflowScheduleFrequencies = ["每次", "每日", "每周 星期三", "每个工作日（周一到周五）", "每月 第二 星期三", "每年在 6 月 10 日", "自定义"];
const workflowEmojiChoices = ["👍", "✅", "👀", "🙌", "🎉", "📌", "🔥", "💡", "🙏", "🚀", "📝", "⏱️"];

type WorkflowStepDefinition = {
  title: string;
  subtitle?: string;
  category: string;
  fields: Array<{
    label: string;
    kind: "select" | "text" | "textarea" | "radio" | "toggle" | "notice";
    value?: string;
    placeholder?: string;
    options?: string[];
    required?: boolean;
  }>;
  disabled?: boolean;
};

const workflowStepDefinitions: Record<string, WorkflowStepDefinition[]> = {
  探索: [
    { title: "向频道发送消息", subtitle: "将消息发布到频道", category: "消息", fields: [] },
    { title: "在表单中收集信息", subtitle: "使用表单来收集信息", category: "表单", fields: [] },
    { title: "添加分支", subtitle: "需要企业增强套餐", category: "公用事业", disabled: true, fields: [] },
    { title: "向某人发送消息", subtitle: "通过 Slackbot 私信成员", category: "消息", fields: [] },
  ],
  公用事业: [
    { title: "添加分支", subtitle: "选择一个分支类型并定义其规则", category: "公用事业", disabled: true, fields: [] },
    {
      title: "延迟这个工作流程",
      subtitle: "在这个步骤暂停工作流程",
      category: "公用事业",
      fields: [
        { label: "延迟", kind: "text", value: "1" },
        { label: "单位", kind: "select", value: "分钟", options: ["分钟", "小时", "天", "周"] },
      ],
    },
  ],
  画板: [
    {
      title: "创建画板",
      subtitle: "创建一个新的画板并可选填充内容",
      category: "画板",
      fields: [
        { label: "画板名称", kind: "text", placeholder: "例如：项目计划", required: true },
        { label: "建立方式", kind: "radio", value: "从头开始建立", options: ["从头开始建立", "根据模板建立"] },
        { label: "画板拥有者", kind: "select", placeholder: "人员", required: true, options: ["使用这个工作流程的人员", "罗燕江", "# 自营收车项目"] },
        { label: "添加内容（选填）", kind: "textarea", placeholder: "向画板添加内容，支持富文本格式和变量" },
      ],
    },
    {
      title: "更新画板",
      subtitle: "更新已有画板内容",
      category: "画板",
      fields: [
        { label: "选择画板", kind: "select", placeholder: "搜索或粘贴画板链接...", required: true, options: ["运行工作流程的画板", "ww", "项目收车说明"] },
        { label: "内容", kind: "textarea", placeholder: "输入要写入画板的内容" },
      ],
    },
    {
      title: "共享画板",
      subtitle: "共享画板给频道或人员",
      category: "画板",
      fields: [
        { label: "画板", kind: "select", placeholder: "选择画板...", required: true, options: ["运行工作流程的画板", "ww", "项目收车说明"] },
        { label: "共享对象", kind: "select", placeholder: "选择频道或成员...", required: true, options: ["# 自营收车项目", "# 新频道", "罗燕江"] },
      ],
    },
    {
      title: "向频道添加画板标签",
      subtitle: "把画板标签添加到频道",
      category: "画板",
      fields: [
        { label: "频道", kind: "select", placeholder: "选择频道", required: true, options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "画板", kind: "select", placeholder: "选择画板", required: true, options: ["运行工作流程的画板", "ww"] },
      ],
    },
    {
      title: "Share canvas in thread",
      subtitle: "Share a canvas in a message thread",
      category: "画板",
      fields: [
        { label: "Message thread", kind: "select", placeholder: "Select a message thread...", required: true, options: ["触发工作流程的消息", "指定消息链接"] },
        { label: "Canvas", kind: "select", placeholder: "Select a canvas...", required: true, options: ["运行工作流程的画板", "ww"] },
      ],
    },
  ],
  列表: [
    {
      title: "发送通知",
      subtitle: "向列表关注者或相关人员发送通知",
      category: "列表",
      fields: [
        { label: "选择一个列表", kind: "select", placeholder: "选择一个选项...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "通知内容", kind: "textarea", placeholder: "输入通知内容" },
      ],
    },
    {
      title: "复制列表",
      subtitle: "复制列表的字段和项目。共享权限未重复。",
      category: "列表",
      fields: [
        { label: "要复制的列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "新列表名称", kind: "text", placeholder: "输入新列表名称", required: true },
      ],
    },
    {
      title: "更新列表项目",
      subtitle: "更新已有列表项目",
      category: "列表",
      fields: [
        { label: "选择一个列表", kind: "select", placeholder: "选择一个选项...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "匹配项目", kind: "select", value: "来自触发器的列表项目", options: ["来自触发器的列表项目", "按标题查找", "按字段查找"] },
        { label: "要更新的字段", kind: "textarea", placeholder: "添加字段和值" },
      ],
    },
    {
      title: "基于截止日期建立项目摘要",
      subtitle: "按截止日期汇总列表项目",
      category: "列表",
      fields: [
        { label: "列表", kind: "select", placeholder: "选择一个选项...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "截止日期字段", kind: "select", placeholder: "选择日期字段...", required: true, options: ["截止日期", "预计完成时间"] },
      ],
    },
    {
      title: "将截止日期通知发送给被分派人",
      subtitle: "根据列表截止日期提醒负责人",
      category: "列表",
      fields: [
        { label: "列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "提前通知", kind: "select", value: "当天", options: ["当天", "提前 1 天", "提前 3 天", "提前 1 周"] },
      ],
    },
    {
      title: "删除列表项目",
      subtitle: "删除匹配的列表项目",
      category: "列表",
      fields: [
        { label: "列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "项目", kind: "select", placeholder: "选择列表项目...", required: true, options: ["来自触发器的列表项目", "按字段查找"] },
        { label: "安全提示", kind: "notice", value: "此克隆只展示删除配置，不执行真实删除。" },
      ],
    },
    {
      title: "选择一个列表项目",
      subtitle: "从列表项获取字段数据，以便在后续步骤中使用",
      category: "列表",
      fields: [
        { label: "列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "筛选条件", kind: "textarea", placeholder: "例如：状态 等于 待处理" },
      ],
    },
    {
      title: "与人员共享列表",
      subtitle: "共享列表给人员",
      category: "列表",
      fields: [
        { label: "列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "人员", kind: "select", placeholder: "选择人员...", required: true, options: ["罗燕江", "使用这个工作流程的人员"] },
      ],
    },
    {
      title: "在列表中添加一个项目",
      subtitle: "先选择添加带表单的步骤或仅添加步骤",
      category: "列表",
      fields: [
        { label: "配置方式", kind: "radio", value: "添加带表单的步骤", options: ["添加带表单的步骤", "仅添加步骤"] },
        { label: "列表", kind: "select", placeholder: "选择一个列表...", required: true, options: ["新销售交易跟踪列表", "自营收车项目待办"] },
        { label: "项目字段", kind: "notice", value: "Slack 会先进入“Choose how to configure this step”中间层，然后再配置列表字段。" },
      ],
    },
  ],
  频道: [
    {
      title: "创建频道",
      subtitle: "创建公开或私有频道",
      category: "频道",
      fields: [
        { label: "频道名称", kind: "text", placeholder: "例如：项目-收车", required: true },
        { label: "可见性", kind: "radio", value: "公开", options: ["公开", "私有"] },
        { label: "说明", kind: "textarea", placeholder: "添加频道用途说明" },
      ],
    },
    {
      title: "钉选消息",
      subtitle: "将消息钉选到频道",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", value: "# 自营收车项目", options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "消息", kind: "select", placeholder: "选择消息或消息链接...", required: true, options: ["触发工作流程的消息", "指定消息链接"] },
      ],
    },
    {
      title: "对一个频道取消归档",
      subtitle: "恢复已归档频道",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", placeholder: "选择已归档频道...", required: true, options: ["# 旧项目频道"] },
      ],
    },
    {
      title: "更新频道主题",
      subtitle: "你或使用工作流程的人员必须是频道的成员",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", value: "# 自营收车项目", options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "主题", kind: "text", placeholder: "输入新主题或插入变量", required: true },
      ],
    },
    {
      title: "归档频道",
      subtitle: "归档指定频道",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", placeholder: "选择频道...", required: true, options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "安全提示", kind: "notice", value: "此克隆只展示归档配置，不执行真实归档。" },
      ],
    },
    {
      title: "获取频道信息",
      subtitle: "读取频道名称、ID、主题等字段",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", placeholder: "选择频道...", required: true, options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "保存字段", kind: "notice", value: "后续步骤可使用频道名称、频道 ID、主题、成员数等变量。" },
      ],
    },
    {
      title: "取消钉选消息",
      subtitle: "从频道取消钉选消息",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", value: "# 自营收车项目", options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "消息", kind: "select", placeholder: "选择已钉选消息...", required: true, options: ["触发工作流程的消息", "指定消息链接"] },
      ],
    },
    {
      title: "添加书签",
      subtitle: "添加频道书签",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", value: "# 自营收车项目", options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "书签名称", kind: "text", placeholder: "输入书签名称", required: true },
        { label: "链接", kind: "text", placeholder: "https://...", required: true },
      ],
    },
    {
      title: "向频道添加人员",
      subtitle: "你或使用工作流程的人员必须具有邀请其他人加入这个频道的权限",
      category: "频道",
      fields: [
        { label: "频道", kind: "select", value: "# 自营收车项目", options: ["# 自营收车项目", "# 新频道", "# 社交"] },
        { label: "人员", kind: "select", placeholder: "选择成员或用户变量...", required: true, options: ["运行工作流程的人员", "表单中选择的 Slack 用户", "罗燕江"] },
      ],
    },
  ],
  消息: [
    {
      title: "从消息中移除回复",
      subtitle: "移除消息上的表情回复",
      category: "消息",
      fields: [
        { label: "消息", kind: "select", placeholder: "选择消息...", required: true, options: ["触发工作流程的消息", "指定消息链接"] },
        { label: "回复", kind: "select", placeholder: "选择表情回复...", required: true, options: ["👍", "✅", "👀"] },
      ],
    },
    {
      title: "发送“仅对你可见”的消息",
      subtitle: "在频道中向某人发送只有其能看到的临时消息",
      category: "消息",
      fields: [
        { label: "发送给", kind: "select", placeholder: "选择成员或用户变量...", required: true, options: ["使用这个工作流程的人员", "罗燕江"] },
        { label: "频道", kind: "select", placeholder: "选择频道...", required: true, options: ["# 自营收车项目", "# 新频道"] },
        { label: "消息", kind: "textarea", placeholder: "输入临时消息内容" },
      ],
    },
    {
      title: "为消息添加回复",
      subtitle: "给消息添加表情回复",
      category: "消息",
      fields: [
        { label: "消息", kind: "select", placeholder: "选择消息...", required: true, options: ["触发工作流程的消息", "指定消息链接"] },
        { label: "回复", kind: "select", placeholder: "选择表情...", required: true, options: ["👍", "✅", "👀"] },
      ],
    },
    {
      title: "向某人发送消息",
      subtitle: "通过 Slackbot 私信成员",
      category: "消息",
      fields: [
        { label: "发送给", kind: "select", placeholder: "选择成员或用户变量...", required: true, options: ["使用这个工作流程的人员", "罗燕江", "表单中选择的 Slack 用户"] },
        { label: "添加消息", kind: "textarea", placeholder: "输入消息，支持变量、表情和格式化" },
        { label: "交互式按钮", kind: "toggle", value: "关" },
      ],
    },
    { title: "向频道发送消息", subtitle: "将消息发布到频道", category: "消息", fields: [] },
    {
      title: "在消息列中回复消息",
      subtitle: "在消息线程中回复",
      category: "消息",
      fields: [
        { label: "回复位置", kind: "select", value: "触发工作流程的消息", options: ["触发工作流程的消息", "指定消息链接"] },
        { label: "回复内容", kind: "textarea", placeholder: "输入线程回复" },
      ],
    },
  ],
  用户: [
    {
      title: "创建用户组",
      subtitle: "可能需要其他权限",
      category: "用户",
      fields: [
        { label: "用户组名称", kind: "text", placeholder: "例如：销售负责人", required: true },
        { label: "成员", kind: "select", placeholder: "选择人员...", required: true, options: ["罗燕江", "使用这个工作流程的人员"] },
        { label: "权限提示", kind: "notice", value: "真实 Slack 会根据工作区权限限制创建用户组。" },
      ],
    },
    {
      title: "从用户组中移除人员",
      subtitle: "可能需要其他权限",
      category: "用户",
      fields: [
        { label: "用户组", kind: "select", placeholder: "选择用户组...", required: true, options: ["@销售负责人", "@运营"] },
        { label: "人员", kind: "select", placeholder: "选择人员...", required: true, options: ["罗燕江", "使用这个工作流程的人员"] },
      ],
    },
    {
      title: "向用户组添加人员",
      subtitle: "可能需要其他权限",
      category: "用户",
      fields: [
        { label: "用户组", kind: "select", placeholder: "选择用户组...", required: true, options: ["@销售负责人", "@运营"] },
        { label: "人员", kind: "select", placeholder: "选择人员...", required: true, options: ["罗燕江", "使用这个工作流程的人员"] },
      ],
    },
  ],
};

function WorkflowAutomationView() {
  const [panel, setPanel] = useState<WorkflowBuilderPanel>("none");
  const [triggerLabel, setTriggerLabel] = useState("从 Slack 的链接中启动");
  const [stepCategory, setStepCategory] = useState("探索");
  const [scheduleFrequency, setScheduleFrequency] = useState("每次");
  const [selectedEmoji, setSelectedEmoji] = useState("👍");
  const [activeStep, setActiveStep] = useState<WorkflowStepDefinition | null>(null);
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const [variableMenuOpen, setVariableMenuOpen] = useState(false);
  const [buttonAction, setButtonAction] = useState("继续当前工作流程或新建分支");
  const [buttonColor, setButtonColor] = useState("主要（绿色）");
  const [buttonDiscardOpen, setButtonDiscardOpen] = useState(false);
  const [stepDiscardOpen, setStepDiscardOpen] = useState(false);
  const [formTab, setFormTab] = useState<"own" | "previous">("own");
  const [questionType, setQuestionType] = useState("简短回答");
  const [questionTypeOpen, setQuestionTypeOpen] = useState(false);
  const [workflowMenuOpen, setWorkflowMenuOpen] = useState(false);

  const triggerCard = (
    <button
      className="flex w-full items-center gap-4 rounded-lg border border-[#3a3d42] bg-[#1a1d21] px-4 py-4 text-left hover:border-[#36c5f0] hover:shadow-[0_0_0_3px_rgba(29,155,209,0.22)]"
      type="button"
      onClick={() => setPanel("trigger-picker")}
    >
      <span className="grid size-10 place-items-center rounded bg-[#222529]">
        <Link2 className="size-5 text-[#36c5f0]" />
      </span>
      <span>
        <span className="block text-sm font-bold">触发器： {triggerLabel}</span>
        <span className="block text-xs text-[#ababad]">选择一个事件发起工作流程。</span>
      </span>
      <PenLine className="ml-auto size-4 text-[#ababad]" />
    </button>
  );

  return (
    <div className="relative flex-1 overflow-hidden bg-[#1a1d21] text-white">
      <div className="flex h-full">
        <aside className="w-[318px] shrink-0 border-r border-[#2f3237] bg-[#19171d] px-4 py-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">工具</h2>
            <button className="grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={() => setPanel("trigger-picker")}>
              <Plus className="size-4" />
            </button>
          </div>
          <div className="space-y-1 text-sm">
            {[
              ["代理", Bot],
              ["工作流程", Workflow],
              ["应用", List],
              ["频道模板", FileText],
            ].map(([label, Icon]) => (
              <button key={label as string} className={cn("flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-white/8", label === "工作流程" && "bg-[#1264a3]")} type="button">
                <Icon className="size-4" />
                {label as string}
              </button>
            ))}
          </div>
          <div className="mt-6 border-t border-[#3a3d42] pt-4 text-sm">
            <p className="mb-2 text-xs font-bold text-[#ababad]">最近编辑</p>
            {["无标题的工作流程", "新销售交易跟踪列表"].map((item, index) => (
              <button key={item} className={cn("group flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-white/8", index === 0 && "bg-[#611f69]")} type="button">
                <Workflow className="size-4" />
                <span className="min-w-0 flex-1 truncate">{item}</span>
                {index === 0 ? <X className="size-3 opacity-0 group-hover:opacity-100" /> : null}
              </button>
            ))}
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto slack-scrollbar">
          <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[#2f3237] bg-[#1a1d21]/95 px-6 backdrop-blur">
            <button className="flex items-center gap-3 rounded px-2 py-1 text-left hover:bg-white/8" type="button" onClick={() => setWorkflowMenuOpen(false)}>
              <span className="grid size-8 place-items-center rounded bg-[#f2c744] text-[#1a1d21]">
                <Workflow className="size-4" />
              </span>
              <span>
                <span className="block font-bold">无标题的工作流程</span>
                <span className="block text-xs text-[#ababad]">全新工作流程</span>
              </span>
            </button>
            <div className="relative flex items-center gap-3">
              <span className="text-xs text-[#ababad]">从未发布</span>
              <Button className="h-8 bg-[#2f3237] text-white hover:bg-[#3a3d42]" size="sm" onClick={() => setPanel("publish-review")}>结束</Button>
              <button className="grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={() => setWorkflowMenuOpen((value) => !value)}>
                <Ellipsis className="size-5" />
              </button>
              {workflowMenuOpen ? <WorkflowActionsMenu onClose={() => setWorkflowMenuOpen(false)} /> : null}
            </div>
          </div>

          <div className="px-10 py-6">
            <div className="mb-6 rounded-lg border border-[#5c3b00] bg-[#3d2500] px-5 py-3 text-sm text-[#f2c744]">
              发布和建立工作流程是一项付费功能，在 6 月 25 日 前你可在免费试用时使用。 <button className="font-bold text-[#36c5f0]" type="button">了解更多</button>
            </div>
            <div className="mx-auto max-w-3xl">
              <p className="mb-6 text-sm text-[#ababad]">选择一个事件发起工作流程，然后添加后续步骤。</p>
              <h3 className="mb-3 text-lg font-bold">发起工作流程...</h3>
              {triggerCard}
              <h3 className="mb-3 mt-8 text-lg font-bold">然后，完成以下事项</h3>
              <button
                className="flex w-full items-center gap-4 rounded-lg border border-[#3a3d42] bg-[#1a1d21] px-4 py-4 text-left hover:border-[#696c71]"
                type="button"
                onClick={() => setPanel("step-picker")}
              >
                <Plus className="size-5 text-[#ababad]" />
                <span className="font-bold">增加步骤</span>
              </button>
            </div>
          </div>
        </main>
      </div>

      {panel === "trigger-picker" ? (
        <WorkflowPickerModal title="如何开始" searchPlaceholder="搜索触发条件..." onClose={() => setPanel("none")}>
          <div className="grid h-full grid-cols-[208px_1fr]">
            <WorkflowPickerSidebar items={workflowTriggerCategories} active="Slack" />
            <div className="overflow-y-auto p-8 slack-scrollbar">
              <div className="mb-7 flex items-center gap-3">
                <span className="text-3xl">#</span>
                <h3 className="text-2xl font-bold">Slack 中的事件</h3>
              </div>
              <div className="space-y-2">
                {workflowTriggers.map((item) => (
                  <WorkflowPickerRow
                    key={item.title}
                    title={item.title}
                    subtitle={item.subtitle}
                    onClick={() => {
                      if (item.title === "来自 Slack 中的链接") {
                        setPanel("link-trigger");
                        return;
                      }
                      if (item.title === "从 webhook") {
                        setPanel("webhook-trigger");
                        return;
                      }
                      if (item.title === "按时间表") {
                        setPanel("schedule-trigger");
                        return;
                      }
                      if (item.title === "当含有关键字的消息被发布时") {
                        setPanel("keyword-trigger");
                        return;
                      }
                      if (item.title === "有人加入频道时") {
                        setPanel("join-channel-trigger");
                        return;
                      }
                      if (item.title === "在更新列表项目时") {
                        setPanel("list-update-trigger");
                        return;
                      }
                      setPanel("reaction-trigger");
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </WorkflowPickerModal>
      ) : null}

      {panel === "link-trigger" ? (
        <WorkflowDetailModal title="来自 Slack 中的链接" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <p className="text-sm text-[#d1d2d3]">点击工作流程链接时启动。链接可粘贴到频道、消息、画板或书签中，成员也能通过搜索和斜杠菜单找到它。</p>
          <h4 className="mt-6 font-bold">工作流程链接</h4>
          <div className="mt-2 flex items-center gap-2 rounded border border-[#3a3d42] bg-[#222529] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">https://slack.com/shortcuts/Ft0B6F324B19/...</span>
            <Button className="h-8 bg-[#1264a3] text-white hover:bg-[#1d75b9]" size="sm">复制链接</Button>
          </div>
          <div className="mt-4 rounded-lg bg-[#0b4c6f] p-4 text-sm text-white">把此链接添加到任何频道、消息、画板或书签空间即可运行工作流程。</div>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("从 Slack 的链接中启动"); setPanel("none"); }} saveLabel="保存" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "webhook-trigger" ? (
        <WorkflowDetailModal title="从 webhook" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <p className="text-sm text-[#d1d2d3]">这个工作流程将会在第三方应用或服务向某个网址发送网络请求时启动。 <button className="text-[#36c5f0]" type="button">了解基本信息</button></p>
          <h4 className="mt-6 font-bold">数据变量</h4>
          <p className="mt-1 text-sm text-[#ababad]">在这个工作流程的其他步骤中使用随网络请求传入的数据。</p>
          <Button className="mt-3 h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={() => setPanel("webhook-variables")}>设置变量</Button>
          <div className="mt-5 rounded-lg bg-[#0b4c6f] p-4 text-sm text-white">务必保证你的申请网址的安全，因为任何拥有此链接的人员都可以触发你的工作流程。</div>
          <h4 className="mt-4 font-bold">网络请求网址</h4>
          <p className="text-sm text-[#ababad]">在你保存这一信息后，系统就会创建网址。</p>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("从 webhook"); setPanel("none"); }} saveLabel="继续" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "webhook-variables" ? (
        <WorkflowDetailModal title="设置变量" onBack={() => setPanel("webhook-trigger")} onClose={() => setPanel("webhook-trigger")}>
          <p className="text-sm text-[#d1d2d3]">定义 webhook 请求中会传入的数据，让后续步骤能插入这些字段。</p>
          <div className="mt-5 space-y-3">
            {["变量名称", "键路径", "示例值"].map((label, index) => (
              <label key={label} className="block text-sm font-bold">
                {label}
                <input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" placeholder={index === 0 ? "例如：deal_name" : index === 1 ? "payload.deal.name" : "瓜子二手车项目"} />
              </label>
            ))}
            <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline"><Plus className="size-4" />添加变量</Button>
          </div>
          <WorkflowModalFooter onCancel={() => setPanel("webhook-trigger")} onSave={() => setPanel("webhook-trigger")} saveLabel="完成" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "schedule-trigger" ? (
        <WorkflowDetailModal title="按时间表" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <div className="grid grid-cols-[1fr_128px] gap-3">
            <label className="block text-sm font-bold">启动日期<button className="mt-2 flex h-10 w-full items-center gap-2 rounded border border-[#3a3d42] bg-[#222529] px-3 text-left font-normal" type="button"><CalendarDays className="size-4" />明天</button></label>
            <label className="block text-sm font-bold">启动时间<select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal"><option>早上 8:00</option><option>上午 9:00</option><option>下午 5:00</option></select></label>
          </div>
          <label className="mt-4 block text-sm font-bold">时区<select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal"><option>(UTC+08:00) 北京、重庆、香港特别行政区、乌鲁木齐</option><option>使用运行者的时区</option></select></label>
          <label className="mt-4 block text-sm font-bold">频率</label>
          <select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 text-sm" value={scheduleFrequency} onChange={(event) => setScheduleFrequency(event.target.value)}>
            {workflowScheduleFrequencies.map((frequency) => <option key={frequency}>{frequency}</option>)}
          </select>
          {scheduleFrequency === "自定义" ? (
            <div className="mt-4 rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
              <div className="grid grid-cols-[92px_1fr] gap-3">
                <label className="text-sm font-bold">重复频率<input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#1f2125] px-3 font-normal" value="1" readOnly /></label>
                <label className="text-sm font-bold">单位<select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#1f2125] px-3 font-normal"><option>天</option><option>周</option><option>月</option></select></label>
              </div>
              <div className="mt-4 text-sm">
                <p className="mb-2 font-bold">结束</p>
                {["从不", "在特定的日期之后", "在设定的发生次数后"].map((item) => <label key={item} className="mt-2 flex items-center gap-2"><input name="schedule-end" type="radio" defaultChecked={item === "从不"} className="accent-[#36c5f0]" />{item}</label>)}
              </div>
            </div>
          ) : null}
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("按时间表"); setPanel("none"); }} saveLabel="继续" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "keyword-trigger" ? (
        <WorkflowDetailModal title="当含有关键字的消息被发布时" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <label className="block text-sm font-bold">频道 <span className="text-[#ababad]">最多 20 个公开频道</span><button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#e01e5a] bg-[#222529] px-3 text-left font-normal" type="button">选择要监控的频道<ChevronDown className="size-4" /></button></label>
          <p className="mt-1 text-xs text-[#ff7a9b]">此字段为必填。</p>
          <h4 className="mt-5 font-bold">关键字组</h4>
          <p className="mt-1 text-sm text-[#ababad]">消息必须匹配组内所有关键字；匹配任一关键字组即可触发工作流程。</p>
          <div className="mt-3 rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
            <p className="text-sm font-bold">关键字组 1</p>
            <label className="mt-3 block text-sm font-bold">包含所有这些关键字<input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#1f2125] px-3 font-normal" placeholder="添加字词或短语" /></label>
            <p className="mt-1 text-xs text-[#ababad]">输入回车、Tab 键或逗号来分隔关键字。</p>
            <div className="mt-3 flex gap-2">
              <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">添加排除的关键字</Button>
              <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">删除</Button>
            </div>
          </div>
          <div className="my-3 text-center text-sm text-[#ababad]">或</div>
          <Button className="h-8 border-[#3a3d42] bg-transparent text-[#696c71]" size="sm" variant="outline" disabled>添加关键字组</Button>
          <Button className="mt-4 h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">显示高级筛选条件</Button>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("当含有关键字的消息被发布时"); setPanel("none"); }} saveLabel="完成" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "join-channel-trigger" ? (
        <WorkflowDetailModal title="有人加入频道时" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <label className="block text-sm font-bold">频道<button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#3a3d42] bg-[#222529] px-3 text-left font-normal" type="button">选择频道<ChevronDown className="size-4" /></button></label>
          <p className="mt-2 text-sm text-[#ababad]">当任何成员加入所选频道时启动。未选择频道前，继续按钮保持不可用。</p>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("有人加入频道时"); setPanel("none"); }} saveLabel="继续" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "list-update-trigger" ? (
        <WorkflowDetailModal title="在更新列表项目时" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <label className="block text-sm font-bold">选择一个列表<button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#3a3d42] bg-[#222529] px-3 text-left font-normal" type="button">选择一个选项...<ChevronDown className="size-4" /></button></label>
          <div className="mt-4 rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-sm text-[#ababad]">选择列表后会出现字段筛选条件，例如状态变更、负责人变更或任意字段更新。</div>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("在更新列表项目时"); setPanel("none"); }} saveLabel="继续" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "reaction-trigger" ? (
        <WorkflowDetailModal title="在使用表情回复时" onBack={() => setPanel("trigger-picker")} onClose={() => setPanel("none")}>
          <label className="block text-sm font-bold">表情回复</label>
          <div className="mt-2 rounded-lg border border-[#3a3d42] bg-[#222529] p-3">
            <button className="mb-3 h-9 rounded border border-[#3a3d42] px-3 text-sm font-bold hover:bg-white/8" type="button">添加表情</button>
            <div className="grid grid-cols-12 gap-1">
              {workflowEmojiChoices.map((emoji) => <button key={emoji} className={cn("grid size-8 place-items-center rounded text-lg hover:bg-white/8", selectedEmoji === emoji && "bg-[#1264a3]")} type="button" onClick={() => setSelectedEmoji(emoji)}>{emoji}</button>)}
            </div>
          </div>
          <label className="mt-4 block text-sm font-bold">频道<button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#3a3d42] bg-[#222529] px-3 text-left font-normal" type="button">选择频道<ChevronDown className="size-4" /></button></label>
          <p className="mt-2 text-sm text-[#ababad]">Slack 需要同时选择表情和频道后才允许继续。</p>
          <WorkflowModalFooter onCancel={() => setPanel("trigger-picker")} onSave={() => { setTriggerLabel("在使用表情回复时"); setPanel("none"); }} saveLabel="继续" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "step-picker" ? (
        <WorkflowPickerModal title="操作" searchPlaceholder="搜索步骤..." onClose={() => setPanel("none")}>
          <div className="grid h-full grid-cols-[208px_1fr]">
            <div className="overflow-y-auto border-r border-[#3a3d42] p-3 slack-scrollbar">
              {workflowStepCategories.map((item) => (
                <button key={item} className={cn("flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-white/8", stepCategory === item && "bg-[#1264a3]")} type="button" onClick={() => setStepCategory(item)}>
                  {item === "表单" ? <FileText className="size-4" /> : item === "公用事业" ? <Settings className="size-4" /> : item === "画板" ? <PenLine className="size-4" /> : item === "列表" ? <List className="size-4" /> : item === "频道" ? <Hash className="size-4" /> : item === "消息" ? <MessageCircle className="size-4" /> : item === "用户" ? <User className="size-4" /> : <Workflow className="size-4" />}
                  {item}
                </button>
              ))}
              <div className="mt-3 border-t border-[#3a3d42] pt-3">
                {workflowApps.map((item) => (
                  <button key={item} className="flex w-full items-center gap-2 rounded px-3 py-1.5 text-left text-sm text-[#d1d2d3] hover:bg-white/8" type="button">
                    <span className="grid size-5 place-items-center rounded bg-[#222529] text-[10px]">{item[0]}</span>
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <WorkflowStepCategoryContent
              category={stepCategory}
              onMessage={() => setPanel("message-step")}
              onForm={() => setPanel("form-step")}
              onStep={(step) => {
                setActiveStep(step);
                setPanel("generic-step");
              }}
            />
          </div>
        </WorkflowPickerModal>
      ) : null}

      {panel === "message-step" ? (
        <WorkflowDetailModal title="向频道发送消息" onBack={() => setPanel("step-picker")} onClose={() => setStepDiscardOpen(true)}>
          <div className="relative">
            <label className="text-sm font-bold">选择频道</label>
            <button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#3a3d42] bg-[#222529] px-3 text-sm" type="button" onClick={() => setChannelMenuOpen((value) => !value)}>
              <span># 社交</span>
              <ChevronDown className="size-4" />
            </button>
            {channelMenuOpen ? (
              <div className="absolute left-0 right-0 top-16 z-10 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-xl">
                {["使用工作流程的频道", "# 新频道", "# 自营收车项目", "# 所有-guazi", "# 社交"].map((item) => (
                  <button key={item} className="block w-full rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button" onClick={() => setChannelMenuOpen(false)}>{item}</button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="mt-5">
            <label className="text-sm font-bold">添加消息</label>
            <div className="mt-2 rounded border border-[#3a3d42] bg-[#222529]">
              <div className="flex gap-1 border-b border-[#3a3d42] p-2 text-[#8c8d91]">
                {[Bold, Italic, Strikethrough, Code2, Link2, ListOrdered, List, Quote, Code2].map((Icon, index) => (
                  <button key={index} className="grid size-7 place-items-center rounded hover:bg-white/8 hover:text-white" type="button"><Icon className="size-4" /></button>
                ))}
              </div>
              <textarea className="min-h-24 w-full resize-none bg-transparent p-3 text-sm outline-none" placeholder="添加消息" />
              <div className="flex items-center gap-1 p-2">
                <button className="grid size-7 place-items-center rounded text-[#ababad] hover:bg-white/8" type="button">Aa</button>
                <button className="grid size-7 place-items-center rounded text-[#ababad] hover:bg-white/8" type="button"><Smile className="size-4" /></button>
              </div>
            </div>
            <div className="relative mt-2 text-right">
              <button className="text-sm font-bold text-[#36c5f0]" type="button" onClick={() => setVariableMenuOpen((value) => !value)}>{"{} 插入一个变量"}</button>
              {variableMenuOpen ? (
                <div className="absolute right-0 top-7 z-10 w-80 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-left text-sm shadow-xl">
                  <div className="border-b border-[#3a3d42] px-3 py-2">
                    <p className="font-bold">{"{} 插入一个变量"}</p>
                    <p className="text-xs text-[#ababad]">你可以使用变量把之前步骤的数据插入到工作流程中。</p>
                  </div>
                  <p className="px-3 pt-2 text-xs text-[#ababad]">来自 Slack 中的链接</p>
                  {workflowVariables.map((item) => <button key={item} className="block w-full rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button">{item}</button>)}
                </div>
              ) : null}
            </div>
          </div>
          <div className="mt-5 rounded-lg border border-[#3a3d42] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-bold">交互式按钮 <span className="rounded bg-[#1264a3] px-1 text-xs">新建</span></h4>
                <p className="mt-1 text-sm text-[#ababad]">建立动态工作流程。用户可以使用按钮继续当前流程、跳转至特定步骤或打开链接。</p>
              </div>
              <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={() => setPanel("button-editor")}>添加交互式按钮</Button>
            </div>
          </div>
          <WorkflowModalFooter onCancel={() => setStepDiscardOpen(true)} onSave={() => setPanel("none")} />
          {stepDiscardOpen ? (
            <WorkflowDiscardLayer text="你的工作将不会保存。" onKeep={() => setStepDiscardOpen(false)} onDiscard={() => { setStepDiscardOpen(false); setPanel("step-picker"); }} />
          ) : null}
        </WorkflowDetailModal>
      ) : null}

      {panel === "button-editor" ? (
        <WorkflowDetailModal title="添加按钮" onBack={() => setPanel("message-step")} onClose={() => setButtonDiscardOpen(true)}>
          <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4">
            <p className="font-bold">无标题的工作流程 <span className="text-xs text-[#ababad]">工作流程</span></p>
            <Button className="mt-2 h-8 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm">继续</Button>
          </div>
          <div className="mt-5 grid grid-cols-[1fr_92px] gap-3">
            <label className="text-sm font-bold">按钮标签<input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" value="继续" readOnly /></label>
            <label className="text-sm font-bold">颜色<select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-2 font-normal" value={buttonColor} onChange={(event) => setButtonColor(event.target.value)}><option>边框</option><option>主要（绿色）</option><option>危险（红色）</option></select></label>
          </div>
          <label className="mt-4 block text-sm font-bold">行为<select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" value={buttonAction} onChange={(event) => setButtonAction(event.target.value)}><option>继续当前工作流程或新建分支</option><option>打开链接</option></select></label>
          <p className="mt-2 text-xs text-[#ababad]">推进工作流程——最多设置五个按钮，每个按钮对应不同分支路径。</p>
          {buttonAction === "打开链接" ? <input className="mt-4 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 text-sm" placeholder="http://www.example.com" /> : null}
          <label className="mt-5 flex items-center justify-between text-sm"><span><span className="font-bold">单击</span><span className="block text-[#ababad]">按钮只能单击一次</span></span><input type="checkbox" className="size-5 accent-[#36c5f0]" /></label>
          <Button className="mt-3 h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">高级选项</Button>
          <WorkflowModalFooter onCancel={() => setButtonDiscardOpen(true)} onSave={() => setPanel("message-step")} saveLabel="完成" />
          {buttonDiscardOpen ? <WorkflowDiscardLayer text="你做出的更改无法保存。" onKeep={() => setButtonDiscardOpen(false)} onDiscard={() => { setButtonDiscardOpen(false); setPanel("message-step"); }} /> : null}
        </WorkflowDetailModal>
      ) : null}

      {panel === "generic-step" && activeStep ? (
        <WorkflowDetailModal title={activeStep.title} onBack={() => setPanel("step-picker")} onClose={() => setPanel("step-picker")}>
          <p className="text-sm text-[#d1d2d3]">{activeStep.subtitle || `${activeStep.category} 步骤配置`}</p>
          {activeStep.disabled ? (
            <div className="mt-5 rounded-lg border border-[#5c3b00] bg-[#3d2500] p-4 text-sm text-[#f2c744]">此步骤在真实 Slack 中会显示套餐限制或管理权限提示，不能继续创建。</div>
          ) : (
            <div className="mt-5 space-y-4">
              {activeStep.fields.map((field) => <WorkflowConfigField key={field.label} field={field} />)}
            </div>
          )}
          <WorkflowModalFooter onCancel={() => setPanel("step-picker")} onSave={() => setPanel("none")} saveLabel={activeStep.disabled ? "了解套餐" : "保存"} />
        </WorkflowDetailModal>
      ) : null}

      {panel === "form-step" ? (
        <WorkflowDetailModal title="在表单中收集信息" onBack={() => setPanel("step-picker")} onClose={() => setPanel("step-picker")}>
          <div className="mb-5 flex gap-3 border-b border-[#3a3d42]">
            <button className={cn("pb-3 text-sm font-bold", formTab === "own" && "border-b-2 border-white")} type="button" onClick={() => setFormTab("own")}>构建你自己的</button>
            <button className={cn("pb-3 text-sm font-bold", formTab === "previous" && "border-b-2 border-white")} type="button" onClick={() => setFormTab("previous")}>从另一个步骤获取字段 <span className="rounded bg-[#1264a3] px-1 text-xs">新</span></button>
          </div>
          {formTab === "own" ? (
            <>
              <label className="block text-sm font-bold">表单标题<input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" placeholder="例如：请求表单" /></label>
              <h4 className="mb-2 mt-5 font-bold">问题</h4>
              <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={() => setPanel("form-question")}><Plus className="size-4" />添加问题</Button>
            </>
          ) : (
            <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-sm text-[#ababad]">选择之前步骤的字段，然后把它们复用为这个表单的问题。</div>
          )}
          <WorkflowModalFooter onCancel={() => setPanel("step-picker")} onSave={() => setPanel("none")} previewDisabled />
        </WorkflowDetailModal>
      ) : null}

      {panel === "form-question" ? (
        <WorkflowDetailModal title="问题 1" onBack={() => setPanel("form-step")} onClose={() => setPanel("form-step")}>
          <label className="block text-sm font-bold">你的问题<input className="mt-2 h-10 w-full rounded border border-[#e01e5a] bg-[#222529] px-3 font-normal" /></label>
          <p className="mt-1 text-xs text-[#ff7a9b]">问题为必填项。</p>
          <div className="relative mt-4">
            <label className="text-sm font-bold">问题类型</label>
            <button className="mt-2 flex h-10 w-full items-center justify-between rounded border border-[#3a3d42] bg-[#222529] px-3 text-sm" type="button" onClick={() => setQuestionTypeOpen((value) => !value)}>{questionType}<ChevronDown className="size-4" /></button>
            {questionTypeOpen ? (
              <div className="absolute left-0 right-0 top-16 z-10 max-h-64 overflow-y-auto rounded-lg border border-[#3a3d42] bg-[#222529] p-1 text-sm shadow-xl slack-scrollbar">
                {workflowQuestionTypes.map((item) => (
                  <button
                    key={item}
                    className={cn("flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-[#1264a3]", item === questionType && "bg-[#1264a3]")}
                    type="button"
                    onClick={() => {
                      setQuestionType(item);
                      setQuestionTypeOpen(false);
                    }}
                  >
                    <span>{item}</span>
                    {item === "下拉菜单" ? <span className="rounded bg-[#1264a3] px-1.5 py-0.5 text-[11px] text-[#d7f3ff]">现已加入 @提及</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <label className="mt-4 block text-sm font-bold">提示（选填）<input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" placeholder="用一两个句子回答" /></label>
          <label className="mt-5 flex items-center gap-3 text-sm"><input defaultChecked type="checkbox" className="size-4 accent-[#36c5f0]" />使其成为必填</label>
          <WorkflowModalFooter onCancel={() => setPanel("form-step")} onSave={() => setPanel("form-step")} saveLabel="完成" />
        </WorkflowDetailModal>
      ) : null}

      {panel === "publish-review" ? (
        <WorkflowDetailModal title="发布工作流程" onBack={() => setPanel("none")} onClose={() => setPanel("none")}>
          <div className="space-y-3 text-sm">
            {["触发器已选择", "至少添加一个步骤", "付费试用可用至 6 月 25 日", "检查频道和成员权限"].map((item, index) => (
              <div key={item} className="flex items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] p-3">
                {index === 1 ? <CircleHelp className="size-5 text-[#f2c744]" /> : <Check className="size-5 text-[#2bac76]" />}
                <span>{item}</span>
              </div>
            ))}
          </div>
          <WorkflowModalFooter onCancel={() => setPanel("none")} onSave={() => setPanel("none")} saveLabel="发布" />
        </WorkflowDetailModal>
      ) : null}
    </div>
  );
}

function WorkflowPickerModal({ title, searchPlaceholder, children, onClose }: { title: string; searchPlaceholder: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/50">
      <div className="relative h-[550px] w-[766px] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#1f2125] shadow-2xl">
        <button className="absolute right-4 top-4 z-10 grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}><X className="size-5" /></button>
        <div className="absolute left-3 top-3 z-10 w-[190px]">
          <div className="flex h-9 items-center gap-2 rounded-lg border border-[#36c5f0] bg-[#222529] px-3 text-sm text-[#ababad]"><Search className="size-4" />{searchPlaceholder}</div>
        </div>
        <span className="sr-only">{title}</span>
        {children}
      </div>
    </div>
  );
}

function WorkflowPickerSidebar({ items, active }: { items: string[]; active: string }) {
  return (
    <div className="overflow-y-auto border-r border-[#3a3d42] px-3 pt-16 slack-scrollbar">
      {items.map((item) => (
        <button key={item} className={cn("flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-white/8", item === active && "bg-[#1264a3]")} type="button">
          <span className="grid size-5 place-items-center rounded bg-[#222529] text-xs">{item[0]}</span>
          {item}
        </button>
      ))}
    </div>
  );
}

function WorkflowPickerRow({ title, subtitle, onClick }: { title: string; subtitle?: string; onClick: () => void }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left hover:border-[#696c71]" type="button" onClick={onClick}>
      <Zap className="size-5 text-[#ababad]" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        {subtitle ? <span className="block text-xs text-[#ababad]">{subtitle}</span> : null}
      </span>
      <Plus className="size-5 text-[#ababad]" />
    </button>
  );
}

function WorkflowDetailModal({ title, children, onBack, onClose }: { title: string; children: ReactNode; onBack: () => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/55">
      <div className="relative max-h-[550px] w-[500px] overflow-y-auto rounded-xl border border-[#3a3d42] bg-[#1f2125] text-white shadow-2xl slack-scrollbar">
        <div className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-[#3a3d42] bg-[#1f2125] px-6">
          <button className="grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={onBack}><ChevronDown className="size-5 rotate-90" /></button>
          <h3 className="text-xl font-bold">{title}</h3>
          <button className="ml-auto grid size-8 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}><X className="size-5" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function WorkflowModalFooter({ onCancel, onSave, saveLabel = "保存", previewDisabled = false }: { onCancel: () => void; onSave: () => void; saveLabel?: string; previewDisabled?: boolean }) {
  return (
    <div className="mt-6 flex items-center justify-between border-t border-[#3a3d42] pt-4">
      {previewDisabled ? <Button className="h-9 border-[#3a3d42] bg-transparent text-[#696c71]" size="sm" variant="outline" disabled>预览表单</Button> : <span />}
      <div className="ml-auto flex gap-2">
        <Button className="h-9 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onCancel}>取消</Button>
        <Button className="h-9 bg-[#007a5a] text-white hover:bg-[#148567]" size="sm" onClick={onSave}>{saveLabel}</Button>
      </div>
    </div>
  );
}

function WorkflowDiscardLayer({ text, onKeep, onDiscard }: { text: string; onKeep: () => void; onDiscard: () => void }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 border-t border-[#3a3d42] bg-[#1f2125] p-6">
      <h4 className="text-lg font-bold">放弃更改？</h4>
      <p className="text-sm text-[#d1d2d3]">{text}</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button className="h-9 border-[#36c5f0] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onKeep}>继续编辑</Button>
        <Button className="h-9 bg-[#e01e5a] text-white hover:bg-[#c21d52]" size="sm" onClick={onDiscard}>关闭并放弃</Button>
      </div>
    </div>
  );
}

function WorkflowActionsMenu({ onClose }: { onClose: () => void }) {
  const actions = ["编辑标题、描述或头像", "查看活动日志", "复制工作流程链接", "创建副本", "导出运行记录", "删除工作流程"];
  return (
    <div className="absolute right-0 top-10 z-20 w-64 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm shadow-2xl">
      {actions.map((action) => (
        <button key={action} className={cn("block w-full rounded px-3 py-2 text-left hover:bg-[#1264a3]", action.includes("删除") && "text-[#ff7a9b]")} type="button" onClick={onClose}>
          {action}
        </button>
      ))}
    </div>
  );
}

function WorkflowStepCategoryContent({
  category,
  onMessage,
  onForm,
  onStep,
}: {
  category: string;
  onMessage: () => void;
  onForm: () => void;
  onStep: (step: WorkflowStepDefinition) => void;
}) {
  if (category === "表单") {
    return (
      <div className="p-8">
        <h3 className="mb-8 text-2xl font-bold">表单</h3>
        <WorkflowPickerRow title="在表单中收集信息" subtitle="使用表单来收集信息" onClick={onForm} />
      </div>
    );
  }

  const rows = workflowStepDefinitions[category] ?? workflowStepDefinitions["探索"];

  return (
    <div className="overflow-y-auto p-8 slack-scrollbar">
      <h3 className="mb-6 text-2xl font-bold">{category === "探索" ? "探索工作流程步骤" : category}</h3>
      {category === "探索" ? (
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-bold text-[#ababad]">收藏</span>
            <button className="text-sm font-bold text-[#36c5f0]" type="button">查看更多</button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {["销售", "会议", "客户支持"].map((item) => <button key={item} className="h-24 rounded-lg border border-[#3a3d42] bg-[#222529] font-bold hover:border-[#696c71]" type="button">{item}</button>)}
          </div>
        </div>
      ) : null}
      <div className="space-y-2">
        {rows.map((row) => (
          <WorkflowPickerRow
            key={`${category}-${row.title}`}
            title={row.title}
            subtitle={row.subtitle || ""}
            onClick={() => {
              if (row.title === "在表单中收集信息") {
                onForm();
                return;
              }
              if (row.title === "向频道发送消息") {
                onMessage();
                return;
              }
              onStep(row);
            }}
          />
        ))}
      </div>
      {category === "公用事业" ? <p className="mt-3 rounded bg-[#5c2f00] p-3 text-xs text-[#f2c744]">添加分支需要企业增强套餐。</p> : null}
    </div>
  );
}

function WorkflowConfigField({ field }: { field: WorkflowStepDefinition["fields"][number] }) {
  if (field.kind === "notice") {
    return <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-sm text-[#ababad]">{field.value}</div>;
  }

  if (field.kind === "radio") {
    return (
      <div className="text-sm">
        <p className="mb-2 font-bold">{field.label}</p>
        <div className="space-y-2">
          {(field.options ?? []).map((option) => (
            <label key={option} className="flex items-center gap-2">
              <input name={field.label} type="radio" defaultChecked={option === field.value} className="accent-[#36c5f0]" />
              {option}
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (field.kind === "toggle") {
    return (
      <label className="flex items-center justify-between text-sm">
        <span>
          <span className="font-bold">{field.label}</span>
          <span className="block text-[#ababad]">当前：{field.value}</span>
        </span>
        <input defaultChecked={field.value === "开"} type="checkbox" className="size-5 accent-[#36c5f0]" />
      </label>
    );
  }

  if (field.kind === "textarea") {
    return (
      <label className="block text-sm font-bold">
        {field.label}{field.required ? <span className="text-[#ff7a9b]"> *</span> : null}
        <textarea className="mt-2 min-h-24 w-full resize-none rounded border border-[#3a3d42] bg-[#222529] px-3 py-2 font-normal outline-none" placeholder={field.placeholder} defaultValue={field.value} />
      </label>
    );
  }

  if (field.kind === "select") {
    return (
      <label className="block text-sm font-bold">
        {field.label}{field.required ? <span className="text-[#ff7a9b]"> *</span> : null}
        <select className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" defaultValue={field.value ?? ""}>
          {field.placeholder ? <option value="">{field.placeholder}</option> : null}
          {(field.options ?? []).map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
    );
  }

  return (
    <label className="block text-sm font-bold">
      {field.label}{field.required ? <span className="text-[#ff7a9b]"> *</span> : null}
      <input className="mt-2 h-10 w-full rounded border border-[#3a3d42] bg-[#222529] px-3 font-normal" placeholder={field.placeholder} defaultValue={field.value} />
    </label>
  );
}

function SlashCommandMenu({
  title,
  query,
  commands,
  onSelect,
}: {
  title: string;
  query: string;
  commands: Array<{
    id: string;
    label: string;
    description: string;
    icon: typeof Search;
    draft?: string;
  }>;
  onSelect: (id: string) => void;
}) {
  const normalizedQuery = query.replace(/[、/]/g, "").trim().toLowerCase();
  const filteredCommands = commands.filter((command) =>
    `${command.label} ${command.description}`.toLowerCase().includes(normalizedQuery)
  );

  return (
    <div className="absolute bottom-full left-0 z-40 mb-2 w-[420px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#222529] text-sm shadow-2xl">
      <div className="border-b border-[#3a3d42] px-3 py-2">
        <p className="font-bold">{title}</p>
        <p className="text-xs text-[#ababad]">输入 `/` 后选择一个组件或快捷动作</p>
      </div>
      <div className="max-h-72 overflow-y-auto p-2 slack-scrollbar">
        {filteredCommands.map((command, index) => (
          <button
            key={command.id}
            className={cn(
              "flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-[#1264a3]",
              index === 0 && "bg-white/[0.06]"
            )}
            type="button"
            onClick={() => onSelect(command.id)}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#1a1d21]">
              <command.icon className="size-4 text-[#36c5f0]" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{command.label}</span>
              <span className="block text-xs text-[#ababad]">{command.description}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function EmojiPickerPanel({
  onSelect,
  onClose,
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute bottom-11 left-3 z-30 w-72 rounded-lg border border-[#3a3d42] bg-[#222529] p-3 text-sm text-white shadow-2xl">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-bold">表情</p>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {["👍", "✅", "👀", "🙌", "🎉", "📌", "🔥", "💡", "🙏", "🚀", "📝", "⏱️", "🙂", "👏", "❤️", "❓"].map((emoji) => (
          <button key={emoji} className="grid size-8 place-items-center rounded text-lg hover:bg-white/8" type="button" onClick={() => onSelect(emoji)}>
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

function MentionPickerPanel({
  onSelect,
  onClose,
}: {
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const mentions = ["@輪囬", "@罗燕江", "#新频道", "#自营收车项目"];

  return (
    <div className="absolute bottom-11 left-3 z-30 w-80 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm text-white shadow-2xl">
      <div className="flex items-center justify-between px-2 py-1">
        <p className="font-bold">提及某个成员</p>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      {mentions.map((mention) => (
        <button key={mention} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button" onClick={() => onSelect(mention)}>
          <span className="grid size-8 place-items-center rounded bg-[#1a1d21]">
            {mention.startsWith("#") ? <Hash className="size-4 text-[#36c5f0]" /> : <User className="size-4 text-[#36c5f0]" />}
          </span>
          <span>{mention}</span>
        </button>
      ))}
    </div>
  );
}

function ShortcutPickerPanel({
  onSelect,
  onClose,
}: {
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute bottom-11 left-3 z-30 w-[360px] rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm text-white shadow-2xl">
      <div className="flex items-center justify-between px-2 py-1">
        <p className="font-bold">运行捷径</p>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      {messageSlashCommands.map((command) => (
        <button key={command.id} className="flex w-full items-start gap-3 rounded px-3 py-2 text-left hover:bg-[#1264a3]" type="button" onClick={() => onSelect(command.id)}>
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#1a1d21]">
            <command.icon className="size-4 text-[#36c5f0]" />
          </span>
          <span>
            <span className="block font-semibold">{command.label}</span>
            <span className="block text-xs text-[#ababad]">{command.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function ClipRecorderPanel({
  kind,
  onInsert,
  onClose,
}: {
  kind: ClipRecorderKind;
  onInsert: (label: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<ClipVideoMode>("camera-screen");
  const [screenPickerOpen, setScreenPickerOpen] = useState(false);
  const [screenSource, setScreenSource] = useState<ScreenShareSourceId | null>(null);
  const modes: Array<{ id: ClipVideoMode; label: string; icon: typeof Video }> = [
    { id: "camera-screen", label: "相机 + 屏幕", icon: Video },
    { id: "camera", label: "仅相机", icon: Camera },
    { id: "screen", label: "仅屏幕", icon: MonitorUp },
  ];
  const modeLabel = modes.find((item) => item.id === mode)?.label ?? "相机 + 屏幕";
  const sourceLabel = screenShareSources.find((item) => item.id === screenSource)?.label;

  return (
    <div className="absolute bottom-11 left-3 z-30 w-[560px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl border border-[#3a3d42] bg-[#222529] text-sm text-white shadow-2xl">
      <div className="flex items-start justify-between gap-3 border-b border-[#3a3d42] px-5 py-4">
        <div>
          <p className="text-lg font-bold">{kind === "video" ? "录制视频片段" : "录制音频片段"}</p>
          <button className="mt-1 text-xs font-semibold text-[#36c5f0] hover:underline" type="button">看看它们的工作原理</button>
        </div>
        <button className="grid size-7 place-items-center rounded hover:bg-white/8" type="button" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>

      {kind === "video" ? (
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-2">
            {modes.map((item) => (
              <button
                key={item.id}
                className={cn(
                  "rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3 text-left hover:border-[#8c8d91]",
                  mode === item.id && "border-[#36c5f0] bg-[#08324f]"
                )}
                type="button"
                onClick={() => setMode(item.id)}
              >
                <item.icon className="size-4 text-[#36c5f0]" />
                <span className="mt-2 block text-xs font-semibold">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mx-5 mt-3 rounded-lg border border-[#2f3237] bg-[#111315] p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-lg bg-[#1a1d21]">
            {kind === "video" ? <Video className="size-5 text-[#36c5f0]" /> : <Mic className="size-5 text-[#36c5f0]" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{kind === "video" ? modeLabel : "麦克风录音"}</p>
            <p className="text-xs text-[#ababad]">{sourceLabel ? `已选择共享来源：${sourceLabel}` : "等待权限确认和设备预检"}</p>
          </div>
          <div className="flex items-end gap-0.5">
            {[18, 26, 34, 22, 30].map((height, index) => (
              <span key={index} className="w-1 rounded-full bg-[#2bac76]" style={{ height }} />
            ))}
          </div>
        </div>
        {kind === "video" ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">
              <Video className="size-4" />
              关闭摄像头
            </Button>
            <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">
              <Mic className="size-4" />
              静音
            </Button>
            <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">
              <Sparkles className="size-4" />
              效果
            </Button>
            <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">
              <Settings className="size-4" />
              设置
            </Button>
          </div>
        ) : null}
      </div>

      {screenPickerOpen ? (
        <div className="mx-5 mt-3">
          <ScreenSharePicker
            context="clip"
            onClose={() => setScreenPickerOpen(false)}
            onConfirm={(source) => setScreenSource(source)}
          />
        </div>
      ) : null}

      <div className="mt-4 flex items-center justify-between border-t border-[#3a3d42] px-5 py-4">
        <div className="flex gap-2">
          <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline">
            <MonitorUp className="size-4" />
            上传视频
          </Button>
          {kind === "video" ? (
            <Button className={cn("h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8", screenPickerOpen && "bg-[#1264a3]")} size="sm" variant="outline" onClick={() => setScreenPickerOpen((open) => !open)}>
              <MonitorUp className="size-4" />
              共享屏幕
            </Button>
          ) : null}
        </div>
        <div className="flex gap-2">
        <Button className="h-8 border-[#3a3d42] bg-transparent text-white hover:bg-white/8" size="sm" variant="outline" onClick={onClose}>
          丢弃
        </Button>
        <Button
          className="h-8 bg-[#e01e5a] text-white hover:bg-[#c51e51]"
          size="sm"
          onClick={() => onInsert(kind === "video" ? `[视频片段草稿：${modeLabel}${sourceLabel ? ` / ${sourceLabel}` : ""}]` : "[音频片段草稿：麦克风预检]")}
        >
          {kind === "video" ? "录制" : "插入片段"}
        </Button>
        </div>
      </div>
    </div>
  );
}

function Composer({
  title,
  draft,
  setDraft,
  onSend,
  popoverOpen,
  setPopoverOpen,
  activeFormats,
  onToggleFormat,
}: {
  title: string;
  draft: string;
  setDraft: (value: string) => void;
  onSend: () => void;
  popoverOpen: boolean;
  setPopoverOpen: (open: boolean) => void;
  activeFormats: string[];
  onToggleFormat: (id: string) => void;
}) {
  const [selectedCommand, setSelectedCommand] = useState<string | null>(null);
  const [toolPanel, setToolPanel] = useState<"emoji" | "mention" | "video" | "audio" | "shortcut" | null>(null);
  const [formattingVisible, setFormattingVisible] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const showSlashMenu = draft.trimStart().startsWith("/") || draft.trimStart().startsWith("、");
  const selectedCommandConfig = messageSlashCommands.find((command) => command.id === selectedCommand);

  function applyFormat(id: string) {
    const textarea = textareaRef.current;
    const selectionStart = textarea?.selectionStart ?? draft.length;
    const selectionEnd = textarea?.selectionEnd ?? draft.length;
    const selectedText = draft.slice(selectionStart, selectionEnd);
    const fallbackText = selectedText || "文本";
    const formats: Record<string, { before: string; after: string }> = {
      bold: { before: "**", after: "**" },
      italic: { before: "_", after: "_" },
      underline: { before: "<u>", after: "</u>" },
      strike: { before: "~~", after: "~~" },
      link: { before: "[", after: "](https://)" },
      ordered: { before: "1. ", after: "" },
      list: { before: "- ", after: "" },
      quote: { before: "> ", after: "" },
      code: { before: "`", after: "`" },
      codeBlock: { before: "```\n", after: "\n```" },
    };
    const format = formats[id];
    if (!format) return;
    const replacement = `${format.before}${fallbackText}${format.after}`;
    setDraft(`${draft.slice(0, selectionStart)}${replacement}${draft.slice(selectionEnd)}`);
    onToggleFormat(id);
    requestAnimationFrame(() => {
      const start = selectionStart + format.before.length;
      const end = start + fallbackText.length;
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(start, end);
    });
  }

  function selectSlashCommand(id: string) {
    const command = messageSlashCommands.find((item) => item.id === id);
    if (!command) return;
    setSelectedCommand(id);
    setDraft(command.draft);
  }

  function appendToDraft(value: string) {
    setDraft(draft ? `${draft}${draft.endsWith(" ") || value.startsWith("\n") ? "" : " "}${value}` : value);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function openToolPanel(panel: typeof toolPanel) {
    setPopoverOpen(false);
    setToolPanel(toolPanel === panel ? null : panel);
  }

  return (
    <div className="shrink-0 border-t border-[#3a3d42] bg-[#1a1d21] px-5 pb-5 pt-3">
      <div className="mx-auto max-w-3xl rounded-lg border border-[#56595e] bg-[#222529] shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset]">
        {formattingVisible ? (
          <div className="flex h-10 items-center gap-1 border-b border-[#3a3d42] px-3 text-[#ababad]">
            {formatButtons.map((item) => (
              <button
                key={item.id}
                className={cn(
                  "grid size-7 place-items-center rounded hover:bg-white/8 hover:text-white",
                  activeFormats.includes(item.id) && "bg-white/12 text-white"
                )}
                type="button"
                title={item.label}
                onClick={() => applyFormat(item.id)}
              >
                <item.icon className="size-4" />
              </button>
            ))}
          </div>
        ) : null}
        <div className="relative">
          <textarea
            ref={textareaRef}
            className="min-h-20 w-full resize-none bg-transparent px-4 py-3 text-[15px] text-white outline-none placeholder:text-[#ababad]"
            placeholder={`消息 ${title}`}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (!event.target.value.trim()) setSelectedCommand(null);
            }}
          />
          {selectedCommandConfig ? (
            <div className="mx-4 mb-3 flex items-center gap-3 rounded-lg border border-[#3a3d42] bg-[#1a1d21] p-3 text-sm">
              <span className="grid size-9 place-items-center rounded-lg bg-[#222529]">
                <selectedCommandConfig.icon className="size-4 text-[#36c5f0]" />
              </span>
              <div className="min-w-0">
                <p className="font-bold">{selectedCommandConfig.label}</p>
                <p className="text-xs text-[#ababad]">{selectedCommandConfig.description}</p>
              </div>
              <button className="ml-auto text-[#ababad] hover:text-white" type="button" onClick={() => setSelectedCommand(null)}>
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          {showSlashMenu ? (
            <SlashCommandMenu
              title="消息快捷组件"
              query={draft}
              commands={messageSlashCommands}
              onSelect={selectSlashCommand}
            />
          ) : null}
        </div>
        <div className="relative flex h-11 items-center justify-between px-3 text-[#ababad]">
          <div className="flex items-center gap-1">
            <IconButton
              label="添加"
              icon={Plus}
              bordered
              onClick={() => {
                setToolPanel(null);
                setPopoverOpen(!popoverOpen);
              }}
            />
            <IconButton label="显示格式" icon={Menu} highlighted={formattingVisible} onClick={() => setFormattingVisible((visible) => !visible)} />
            <IconButton label="表情" icon={Smile} highlighted={toolPanel === "emoji"} onClick={() => openToolPanel("emoji")} />
            <IconButton label="提及某个成员" icon={AtSign} highlighted={toolPanel === "mention"} onClick={() => openToolPanel("mention")} />
            <IconButton label="录制视频片段" icon={Video} highlighted={toolPanel === "video"} onClick={() => openToolPanel("video")} />
            <IconButton label="录制音频片段" icon={Mic} highlighted={toolPanel === "audio"} onClick={() => openToolPanel("audio")} />
            <IconButton label="运行捷径" icon={Zap} highlighted={toolPanel === "shortcut"} onClick={() => openToolPanel("shortcut")} />
          </div>
          <div className="flex items-center gap-1">
            <Button
              className={cn(
                "h-8 bg-[#007a5a] text-white hover:bg-[#148567]",
                !draft.trim() && !selectedCommand && "bg-[#3a3d42] text-[#8c8d91]"
              )}
              disabled={!draft.trim() && !selectedCommand}
              size="sm"
              onClick={() => {
                onSend();
                setSelectedCommand(null);
              }}
            >
              <SendHorizontal className="size-4" />
              现在发送
            </Button>
            <IconButton label="稍后安排" icon={ChevronDown} bordered />
          </div>
          {popoverOpen ? (
            <div className="absolute bottom-11 left-3 z-20 w-56 rounded-lg border border-[#3a3d42] bg-[#222529] p-2 text-sm text-white shadow-2xl">
              {["上传文件", "创建画板", "开始工作流程", "添加代码片段"].map((item) => (
                <button key={item} className="block w-full rounded px-3 py-2 text-left hover:bg-[#1264a3]">
                  {item}
                </button>
              ))}
            </div>
          ) : null}
          {toolPanel === "emoji" ? (
            <EmojiPickerPanel
              onClose={() => setToolPanel(null)}
              onSelect={(emoji) => {
                appendToDraft(emoji);
                setToolPanel(null);
              }}
            />
          ) : null}
          {toolPanel === "mention" ? (
            <MentionPickerPanel
              onClose={() => setToolPanel(null)}
              onSelect={(mention) => {
                appendToDraft(mention);
                setToolPanel(null);
              }}
            />
          ) : null}
          {toolPanel === "shortcut" ? (
            <ShortcutPickerPanel
              onClose={() => setToolPanel(null)}
              onSelect={(id) => {
                selectSlashCommand(id);
                setToolPanel(null);
              }}
            />
          ) : null}
          {toolPanel === "video" || toolPanel === "audio" ? (
            <ClipRecorderPanel
              kind={toolPanel}
              onClose={() => setToolPanel(null)}
              onInsert={(label) => {
                appendToDraft(`\n${label}`);
                setToolPanel(null);
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function RightPanel({
  onClose,
  onOpenCanvas,
}: {
  onClose: () => void;
  onOpenCanvas: () => void;
}) {
  return (
    <aside className="hidden min-w-0 flex-col border-l border-[#3a3d42] bg-[#1a1d21] xl:flex">
      <div className="flex h-[52px] items-center justify-between border-b border-[#3a3d42] px-4">
        <h2 className="truncate text-lg font-bold">ww</h2>
        <div className="flex items-center gap-1">
          <IconButton label="更多选项" icon={Ellipsis} />
          <IconButton label="关闭" icon={X} onClick={onClose} />
        </div>
      </div>
      <div className="overflow-y-auto p-5 slack-scrollbar">
        <div className="rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-sm text-[#e8e8e8]">
          单独建立画板是一项付费功能，可免费试用至 <strong>6 月 26 日</strong>。
          <button className="ml-1 font-semibold text-[#1d9bd1]">了解更多</button>
        </div>
        <div className="mt-24">
          <h2 className="text-3xl font-bold">ww</h2>
          <div className="mt-4 flex flex-wrap gap-1">
            {["#自营收车项目", "#新频道"].map((tag) => (
              <span key={tag} className="rounded bg-[#0b4c6d] px-1.5 py-0.5 text-xs text-[#8bd3f7]">
                {tag}
              </span>
            ))}
          </div>
          <div className="mt-8 space-y-4">
            <DetailCard icon="🚀" title="新销售交易跟踪列表" subtitle="建立销售交易跟踪列表" action="开始工作流程" />
            <DetailCard
              icon="📝"
              title="待办事项列表"
              subtitle="这是你的空间。我们已添加一些内容来帮助你入门。"
              action="打开画板"
              onClick={onOpenCanvas}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}

function DetailCard({
  icon,
  title,
  subtitle,
  action,
  onClick,
}: {
  icon: string;
  title: string;
  subtitle: string;
  action: string;
  onClick?: () => void;
}) {
  return (
    <button
      className="w-full rounded-lg border border-[#3a3d42] bg-[#222529] p-4 text-left transition hover:border-[#696c71]"
      type="button"
      onClick={onClick}
    >
      <div className="flex gap-3">
        <div className="grid size-10 place-items-center rounded-lg bg-[#36c5f0] text-xl">{icon}</div>
        <div>
          <p className="font-bold">{title}</p>
          <p className="mt-1 text-sm text-[#ababad]">{subtitle}</p>
          <span className="mt-4 inline-flex rounded-md bg-[#007a5a] px-3 py-1.5 text-sm font-bold">
            {action}
          </span>
        </div>
      </div>
    </button>
  );
}

function NotificationBanner({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 z-30 flex min-h-11 items-center justify-center gap-2 bg-[#08324f] px-4 text-sm text-white shadow-[0_-1px_0_rgba(255,255,255,0.1)]">
      <Bell className="size-4 text-[#ecb22e]" />
      <span>Slack 需要开启通知的允许。</span>
      <button className="font-semibold text-[#36c5f0] hover:underline">启用通知</button>
      <button className="absolute right-4 grid size-7 place-items-center rounded hover:bg-white/10" onClick={onClose}>
        <X className="size-4" />
      </button>
    </div>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 bg-black/45 p-6 backdrop-blur-[1px]" onClick={onClose}>
      <div
        className="mx-auto mt-12 w-full max-w-2xl rounded-xl border border-[#3a3d42] bg-[#222529] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-14 items-center gap-3 border-b border-[#3a3d42] px-4">
          <Search className="size-5 text-[#ababad]" />
          <input
            autoFocus
            className="w-full bg-transparent text-base outline-none placeholder:text-[#ababad]"
            placeholder="搜索 guazi"
          />
          <button className="grid size-8 place-items-center rounded hover:bg-white/8" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
        <div className="p-3">
          <p className="px-2 pb-2 text-xs font-semibold uppercase text-[#ababad]">最近和建议</p>
          {["自营收车项目", "新销售交易跟踪列表", "来自 Slackbot 的帮助", "今天的文件"].map((item) => (
            <button key={item} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-[#1264a3]">
              <Search className="size-4 text-[#ababad]" />
              <span>{item}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function IconButton({
  label,
  icon: Icon,
  onClick,
  highlighted = false,
  bordered = false,
  large = false,
  rotate = false,
  rotateBack = false,
}: {
  label: string;
  icon: typeof Search;
  onClick?: () => void;
  highlighted?: boolean;
  bordered?: boolean;
  large?: boolean;
  rotate?: boolean;
  rotateBack?: boolean;
}) {
  return (
    <button
      className={cn(
        "grid place-items-center rounded-md text-white/72 transition hover:bg-white/10 hover:text-white",
        large ? "size-9" : "size-8",
        bordered && "border border-[#3a3d42] bg-transparent",
        highlighted && "bg-white/12 text-white"
      )}
      title={label}
      type="button"
      onClick={onClick}
    >
      <Icon className={cn("size-4", rotate && "rotate-90", rotateBack && "-rotate-90")} />
    </button>
  );
}
