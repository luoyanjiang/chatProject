import { useSyncExternalStore } from 'react';

import type { ProjectAiHintDigestEntry } from './ProjectAiHintDigest';

/**
 * 「全部 AI 建议」跨频道常驻入口的运行时 store。
 *
 * 设计取舍（诚实记录）：这批 AI 建议由 ProjectPriorityWorkbench 现算——它挂在 ChannelsView 内、
 * 切频道会随 key={channel.id} 重挂，组件内 useState 会丢。为了让统一入口「跨频道常驻」，
 * 工作台把算好的建议发布到这个模块级 store（配合 useSyncExternalStore 订阅），
 * 常驻在 ChannelsView 之外的浮动入口（ProjectAiHintDigestDock）订阅它渲染。
 *
 * 持久化：模块级 store 只能跨「切频道」保活，跨「刷新页面」会丢。为了真正常驻，这里把最近一次
 * 发布的建议桥接进 localStorage（与 projectDashboardStore 同一套做法）：初始化时 hydrate、
 * 每次发布回写。这样返回用户一进来（哪怕还没进项目管理）就能看到上次的 AI 建议；再次进入
 * 项目管理时工作台会用实时值覆盖。localStorage 不可用（如 SSR / 隐私模式）时静默降级为纯内存。
 *
 * 语义：store 保留工作台最后一次发布的建议——在项目管理频道内为实时值（含未保存的本地编辑），
 * 离开 / 刷新后保留最近一次快照，直到再次进入项目管理刷新。从未算过时为空，入口自动隐藏。
 * 不新增任何计算：唯一数据源仍是工作台里那份聚合，避免与就地徽标口径漂移。
 */

const STORAGE_KEY = 'signalhub:project-ai-hints';

function readStorage(): ProjectAiHintDigestEntry[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectAiHintDigestEntry[]) : [];
  } catch {
    return [];
  }
}

function writeStorage(next: ProjectAiHintDigestEntry[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // localStorage 不可用 / 配额满：降级为纯内存，不影响功能。
  }
}

let entries: ProjectAiHintDigestEntry[] = readStorage();
const listeners = new Set<() => void>();
let version = 0;

function emit(): void {
  version += 1;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion(): number {
  return version;
}

/** 工作台发布最新的聚合建议（卸载不清空、回写 localStorage，跨频道 + 跨刷新保留最近快照）。 */
export function setProjectAiHints(next: ProjectAiHintDigestEntry[]): void {
  entries = next;
  writeStorage(next);
  emit();
}

export function getProjectAiHints(): ProjectAiHintDigestEntry[] {
  return entries;
}

/** 从 localStorage 重新 hydrate（模块初始化已自动读取；显式调用供测试 / 手动刷新用）。 */
export function hydrateProjectAiHints(): void {
  entries = readStorage();
  emit();
}

/** 订阅并读取当前建议（常驻入口用；version 作为稳定快照，避免每次渲染新引用）。 */
export function useProjectAiHints(): ProjectAiHintDigestEntry[] {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return entries;
}

/** 仅供测试：清空内存 + localStorage。 */
export function resetProjectAiHintsForTest(): void {
  entries = [];
  version = 0;
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}
