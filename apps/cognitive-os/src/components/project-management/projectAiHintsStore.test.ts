import { afterEach, describe, expect, it } from 'vitest';

import type { ProjectAiHintDigestEntry } from './ProjectAiHintDigest';
import { getProjectAiHints, resetProjectAiHintsForTest, setProjectAiHints } from './projectAiHintsStore';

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
});
