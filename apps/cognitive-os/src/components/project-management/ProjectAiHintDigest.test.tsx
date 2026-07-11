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
    priority: 'high',
    hint: {
      roleId: 'agent-role-devils-advocate',
      taskLabel: '跟进风险评审',
      title: '风险 5 星 · 🔒 …',
      scenarioKey: 'handoff',
    },
  },
  {
    id: 'overview-c2',
    projectTitle: '门店销售',
    environmentLabel: '项目总览',
    priority: 'high',
    hint: {
      roleId: 'agent-role-devils-advocate',
      taskLabel: '跟进风险评审',
      title: '风险 4 星 · 🔒 …',
      scenarioKey: 'handoff',
    },
  },
  {
    id: 'intake-p2',
    projectTitle: '加盟商专项',
    environmentLabel: '立项管理',
    priority: 'normal',
    hint: {
      roleId: 'agent-role-project-translator',
      taskLabel: 'BRD 评审',
      title: '还差 2 项证据 · 🔒 …',
      scenarioKey: 'intake',
    },
  },
];

const noop = vi.fn();

describe('ProjectAiHintDigest（全部 AI 建议统一入口）', () => {
  it('默认收起：只显示入口 + 总条数，不铺开列表', () => {
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded={false}
        highPriorityOnly={false}
        onOpen={noop}
        onToggle={noop}
        onToggleHighPriorityOnly={noop}
      />,
    );
    expect(screen.getByRole('button', { name: /全部 AI 建议/ })).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('展开后按环节分组小标题排列，每条给出项目 + 建议类型', () => {
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded
        highPriorityOnly={false}
        onOpen={noop}
        onToggle={noop}
        onToggleHighPriorityOnly={noop}
      />,
    );
    // 两个环节分组标题。
    expect(screen.getByRole('heading', { name: /项目总览/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /立项管理/ })).toBeTruthy();
    // 每组一个列表。
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.getByText('自营收车')).toBeTruthy();
    expect(screen.getByText('加盟商专项')).toBeTruthy();
    expect(screen.getAllByText('跟进风险评审')).toHaveLength(2);
  });

  it('「只看 P0/高风险」过滤：只留 high，隐藏 normal', () => {
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded
        highPriorityOnly
        onOpen={noop}
        onToggle={noop}
        onToggleHighPriorityOnly={noop}
      />,
    );
    // 过滤后：只剩项目总览两条（high），立项管理（normal）被隐藏。
    expect(screen.getByText('自营收车')).toBeTruthy();
    expect(screen.getByText('门店销售')).toBeTruthy();
    expect(screen.queryByText('加盟商专项')).toBeNull();
    expect(screen.queryByRole('heading', { name: /立项管理/ })).toBeNull();
  });

  it('过滤按钮显示高风险条数，点击触发回调', async () => {
    const user = userEvent.setup();
    const onToggleHighPriorityOnly = vi.fn();
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded
        highPriorityOnly={false}
        onOpen={noop}
        onToggle={noop}
        onToggleHighPriorityOnly={onToggleHighPriorityOnly}
      />,
    );
    const filterBtn = screen.getByRole('button', { name: /只看 P0\/高风险/ });
    expect(within(filterBtn).getByText('2')).toBeTruthy();
    await user.click(filterBtn);
    expect(onToggleHighPriorityOnly).toHaveBeenCalledTimes(1);
  });

  it('过滤后无高风险项时显示对应空态', () => {
    const normalOnly = entries.filter((entry) => entry.priority === 'normal');
    render(
      <ProjectAiHintDigest
        entries={normalOnly}
        expanded
        highPriorityOnly
        onOpen={noop}
        onToggle={noop}
        onToggleHighPriorityOnly={noop}
      />,
    );
    expect(screen.getByText('当前没有 P0/高风险 的 AI 建议。')).toBeTruthy();
  });

  it('点击某条回调该 entry，供上层跳到负责环节', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded
        highPriorityOnly={false}
        onOpen={onOpen}
        onToggle={noop}
        onToggleHighPriorityOnly={noop}
      />,
    );
    await user.click(screen.getByRole('button', { name: /自营收车/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0][0].id).toBe('overview-c1');
  });

  it('点入口触发 onToggle', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <ProjectAiHintDigest
        entries={entries}
        expanded={false}
        highPriorityOnly={false}
        onOpen={noop}
        onToggle={onToggle}
        onToggleHighPriorityOnly={noop}
      />,
    );
    await user.click(screen.getByRole('button', { name: /全部 AI 建议/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
