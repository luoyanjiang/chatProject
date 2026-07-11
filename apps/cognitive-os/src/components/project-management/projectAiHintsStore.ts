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
 * 语义：store 保留工作台最后一次发布的建议——在项目管理频道内为实时值（含未保存的本地编辑），
 * 离开后保留最近一次快照，直到再次进入项目管理刷新。首次尚未进入过项目管理时为空，入口自动隐藏。
 * 不新增任何计算：唯一数据源仍是工作台里那份聚合，避免与就地徽标口径漂移。
 */

let entries: ProjectAiHintDigestEntry[] = [];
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

/** 工作台发布最新的聚合建议（组件卸载不清空，保留最近快照供常驻入口显示）。 */
export function setProjectAiHints(next: ProjectAiHintDigestEntry[]): void {
  entries = next;
  emit();
}

export function getProjectAiHints(): ProjectAiHintDigestEntry[] {
  return entries;
}

/** 订阅并读取当前建议（常驻入口用；version 作为稳定快照，避免每次渲染新引用）。 */
export function useProjectAiHints(): ProjectAiHintDigestEntry[] {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return entries;
}

/** 仅供测试：清空。 */
export function resetProjectAiHintsForTest(): void {
  entries = [];
  version = 0;
}
