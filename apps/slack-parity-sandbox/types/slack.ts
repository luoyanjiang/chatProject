import type { LucideIcon } from "lucide-react";

export type SlackDestinationId =
  | "home"
  | "dms"
  | "activity"
  | "files"
  | "more"
  | "admin";

export type SlackChannelId =
  | "social"
  | "all"
  | "new"
  | "project"
  | "me"
  | "forms"
  | "slackbot"
  | "deal-tracker";

export type SlackChannelViewId =
  | "messages"
  | "canvas"
  | "todos"
  | "docs"
  | "workflow";

export type SlackNavItem = {
  id: SlackDestinationId;
  label: string;
  icon: LucideIcon;
};

export type SlackSidebarItem = {
  id: SlackChannelId;
  label: string;
  kind: "channel" | "dm" | "app";
  unread?: number;
  online?: boolean;
};

export type SlackFeedItem = {
  id: string;
  author: string;
  time: string;
  body: string;
  kind: "message" | "canvas" | "system";
  tags?: string[];
  title?: string;
  subtitle?: string;
  reactions?: Array<{
    emoji: string;
    count: number;
  }>;
};

export type SlackCanvasBlock =
  | {
      id: string;
      kind: "paragraph" | "heading" | "quote";
      text: string;
    }
  | {
      id: string;
      kind: "workflow";
      title: string;
      subtitle: string;
      status: "ready" | "running" | "done";
    }
  | {
      id: string;
      kind: "checklist";
      title: string;
      items: SlackChecklistItem[];
    }
  | {
      id: string;
      kind: "canvas-link";
      title: string;
      subtitle: string;
    }
  | {
      id: string;
      kind: "table";
      title: string;
      columns: string[];
      rows: string[][];
    };

export type SlackChecklistItem = {
  id: string;
  label: string;
  done: boolean;
};

export type SlackListItem = {
  id: string;
  name: string;
  done: boolean;
  assignee?: string;
  dueDate?: string;
};
