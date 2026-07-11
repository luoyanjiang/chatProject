/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProjectAiHintDigest, type ProjectAiHintDigestEntry } from './ProjectAiHintDigest';

afterEach(cleanup);

const entries: ProjectAiHintDigestEntry[] = [
  {
    id: 'overview-c1',
    projectTitle: '自营收车',
    environmentLabel: '项目总览',
    hint: {
      roleId: 'agent-role-devils-advocate',
      taskLabel: '跟进风险评审',
      title: '风险 5 星 · 🔒 …',
      scenarioKey: 'handoff',
    },
  },
  {
    id: 'intake-p2',
    projectTitle: '加盟商专项',
    environmentLabel: '立项管理',
    hint: {
      roleId: 'agent-role-project-translator',
      taskLabel: 'BRD 评审',
      title: '还差 2 项证据 · 🔒 …',
      scenarioKey: 'intake',
    },
  },
];

describe('ProjectAiHintDigest（全部 AI 建议统一入口）', () => {
  it('默认收起：只显示入口 + 条数，不铺开列表', () => {
    render(<ProjectAiHintDigest entries={entries} expanded={false} onOpen={vi.fn()} onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: /全部 AI 建议/ })).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('展开后逐条列出来源环节 + 项目 + 建议类型', () => {
    render(<ProjectAiHintDigest entries={entries} expanded onOpen={vi.fn()} onToggle={vi.fn()} />);
    const list = screen.getByRole('list');
    expect(within(list).getByText('自营收车')).toBeTruthy();
    expect(within(list).getByText('项目总览')).toBeTruthy();
    expect(within(list).getByText('跟进风险评审')).toBeTruthy();
    expect(within(list).getByText('加盟商专项')).toBeTruthy();
    expect(within(list).getByText('立项管理')).toBeTruthy();
  });

  it('点击某条回调该 entry，供上层跳到负责环节', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<ProjectAiHintDigest entries={entries} expanded onOpen={onOpen} onToggle={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /自营收车/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0][0].id).toBe('overview-c1');
  });

  it('无建议时展开显示空态', () => {
    render(<ProjectAiHintDigest entries={[]} expanded onOpen={vi.fn()} onToggle={vi.fn()} />);
    expect(screen.getByText('当前没有需要处理的 AI 建议。')).toBeTruthy();
  });

  it('点入口触发 onToggle', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<ProjectAiHintDigest entries={entries} expanded={false} onOpen={vi.fn()} onToggle={onToggle} />);
    await user.click(screen.getByRole('button', { name: /全部 AI 建议/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
