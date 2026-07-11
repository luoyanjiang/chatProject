/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveProjectStageAgent } from '../../domain/projectStageAgents';
import { StageAgentCollab } from './StageAgentCollab';

afterEach(cleanup);

// 可行性环节：研究员（主理）+ 反方审查员（支援），真实映射数据。
const feasibility = resolveProjectStageAgent('feasibility');
if (!feasibility) {
  throw new Error('feasibility stage agent must resolve');
}

const expand = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: /本环节 Agent/ }));
};

describe('StageAgentCollab（V2 内联召唤，默认收起）', () => {
  it('默认收起：只显示紧凑入口，不平铺卡片', () => {
    render(<StageAgentCollab askInDiscussion={{ disabled: false, run: vi.fn() }} resolved={feasibility} />);
    // 入口按钮带主理名，但卡片不渲染。
    expect(screen.getByRole('button', { name: /本环节 Agent/ })).toBeTruthy();
    expect(screen.queryByRole('article', { name: '主理 Agent：研究员' })).toBeNull();
  });

  it('展开后渲染本环节的主理 + 支援 Agent 卡', async () => {
    const user = userEvent.setup();
    render(<StageAgentCollab askInDiscussion={{ disabled: false, run: vi.fn() }} resolved={feasibility} />);
    await expand(user);
    expect(screen.getByRole('article', { name: '主理 Agent：研究员' })).toBeTruthy();
    expect(screen.getByRole('article', { name: '支援 Agent：反方审查员' })).toBeTruthy();
  });

  it('@召唤 一个角色后新增召唤卡；已指派角色不在可召唤列表；可收起', async () => {
    const user = userEvent.setup();
    render(<StageAgentCollab askInDiscussion={{ disabled: false, run: vi.fn() }} resolved={feasibility} />);
    await expand(user);

    await user.click(screen.getByRole('button', { name: /召唤其他角色/ }));
    const menu = screen.getByRole('menu', { name: '召唤 AgentHub 角色' });
    expect(within(menu).queryByRole('menuitem', { name: /研究员/ })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: /反方审查员/ })).toBeNull();

    await user.click(within(menu).getByRole('menuitem', { name: /主持人/ }));
    const summoned = screen.getByRole('article', { name: '召唤 Agent：主持人' });
    expect(summoned).toBeTruthy();

    await user.click(within(summoned).getByRole('button', { name: '收起召唤：主持人' }));
    expect(screen.queryByRole('article', { name: '召唤 Agent：主持人' })).toBeNull();
  });

  it('动作按钮随下游可用性禁用', async () => {
    const user = userEvent.setup();
    render(<StageAgentCollab askInDiscussion={{ disabled: true, disabledReason: '暂无下游' }} resolved={feasibility} />);
    await expand(user);
    const btns = screen.getAllByRole('button', { name: '带入讨论区' });
    expect(btns.length).toBeGreaterThan(0);
    expect(btns.every((btn) => (btn as HTMLButtonElement).disabled)).toBe(true);
  });

  it('点动作调用既有下游 run（不新增 AI 引擎）', async () => {
    const user = userEvent.setup();
    const run = vi.fn();
    render(<StageAgentCollab askInDiscussion={{ disabled: false, run }} resolved={feasibility} />);
    await expand(user);
    await user.click(screen.getAllByRole('button', { name: '带入讨论区' })[0]);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
