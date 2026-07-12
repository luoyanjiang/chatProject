/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';

import type { ProjectAiHintDigestEntry } from './ProjectAiHintDigest';
import {
  getProjectAiHints,
  hydrateProjectAiHints,
  resetProjectAiHintsForTest,
  setProjectAiHints,
} from './projectAiHintsStore';

const STORAGE_KEY = 'signalhub:project-ai-hints';

afterEach(resetProjectAiHintsForTest);

const makeEntry = (id: string): ProjectAiHintDigestEntry => ({
  id,
  projectTitle: '自营收车',
  environmentLabel: '项目总览',
  priority: 'high',
  hint: {
    roleId: 'agent-role-devils-advocate',
    taskLabel: '跟进风险评审',
    title: '风险 5 星 · 🔒 …',
    scenarioKey: 'handoff',
  },
});

describe('projectAiHintsStore', () => {
  it('默认空', () => {
    expect(getProjectAiHints()).toEqual([]);
  });

  it('set 后可读取工作台发布的建议', () => {
    setProjectAiHints([makeEntry('a'), makeEntry('b')]);
    expect(getProjectAiHints().map((entry) => entry.id)).toEqual(['a', 'b']);
  });

  it('后一次发布覆盖前一次（工作台重挂后刷新为最新）', () => {
    setProjectAiHints([makeEntry('a')]);
    setProjectAiHints([makeEntry('c')]);
    expect(getProjectAiHints().map((entry) => entry.id)).toEqual(['c']);
  });

  it('发布会回写 localStorage（跨刷新持久化）', () => {
    setProjectAiHints([makeEntry('a')]);
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string).map((entry: ProjectAiHintDigestEntry) => entry.id)).toEqual(['a']);
  });

  it('从 localStorage hydrate：模拟刷新后一进来就有上次的建议', () => {
    // 模拟「上一次会话」写进 localStorage 的值。
    localStorage.setItem(STORAGE_KEY, JSON.stringify([makeEntry('x'), makeEntry('y')]));
    hydrateProjectAiHints();
    expect(getProjectAiHints().map((entry) => entry.id)).toEqual(['x', 'y']);
  });

  it('localStorage 里是坏数据时安全降级为空', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    hydrateProjectAiHints();
    expect(getProjectAiHints()).toEqual([]);
  });

  it('reset 同时清掉 localStorage', () => {
    setProjectAiHints([makeEntry('a')]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    resetProjectAiHintsForTest();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
