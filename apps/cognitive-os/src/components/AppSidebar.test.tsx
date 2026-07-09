// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppSidebar } from './AppSidebar';

afterEach(() => {
  cleanup();
});

const noopHandlers = {
  onChannelSelect: vi.fn(),
  onChannelTreeBranchToggle: vi.fn(),
  onCollapseToggle: vi.fn(),
  onOpenAiEvents: vi.fn(),
  onOpenAssistant: vi.fn(),
  onOpenChannelManagement: vi.fn(),
  onOpenDocumentsWorkspace: vi.fn(),
  onOpenInbox: vi.fn(),
  onPrimaryWorkspaceSelect: vi.fn(),
};

describe('AppSidebar', () => {
  it('renders channel unread badges without changing the channel button name', () => {
    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={0}
        channelNavigationGroup="domain"
        channelNavigationTree={{
          department: [],
          domain: [
            {
              channelId: 'channel-sales',
              id: 'nav-channel-sales',
              label: 'B2C业务',
              unreadBadgeCount: 2,
            },
          ],
          project: [
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management',
              label: '项目总览',
              projectManagementScenario: 'overview',
            },
          ],
          personal: [
            {
              channelId: 'channel-personal-member-sales-owner',
              id: 'nav-channel-personal-member-sales-owner',
              label: '个人频道',
            },
          ],
        }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[]}
        isCollapsed={false}
        selectedChannelId="channel-sales"
        {...noopHandlers}
      />,
    );

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });

    expect(within(channelTree).getByRole('button', { name: 'B2C业务' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: /项目频道/ })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '项目总览' })).toBeTruthy();
    expect(within(channelTree).getAllByRole('button', { name: '个人频道' }).length).toBeGreaterThanOrEqual(2);
    expect(within(channelTree).getByLabelText('B2C业务 未读 2 条线程').textContent).toBe('2');
  });

  it('把项目管理入口放在项目频道分组之上并跳项目管理场景', async () => {
    const onChannelSelect = vi.fn();

    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={0}
        channelNavigationGroup="domain"
        channelNavigationTree={{
          department: [],
          domain: [],
          project: [
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management-overview',
              label: '项目总览',
              projectManagementScenario: 'overview',
            },
          ],
          personal: [],
        }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[]}
        isCollapsed={false}
        selectedChannelId="channel-sales"
        {...noopHandlers}
        onChannelSelect={onChannelSelect}
      />,
    );

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });
    const managementEntry = within(channelTree).getByRole('button', { name: '项目管理' });
    const projectGroup = within(channelTree).getByRole('button', { name: /项目频道/ });

    expect(managementEntry.compareDocumentPosition(projectGroup) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);

    await userEvent.click(managementEntry);
    expect(onChannelSelect).toHaveBeenCalledWith('channel-project-management', {
      projectManagementScenario: 'overview',
    });
  });

  it('在项目频道场景节点前渲染战略/组合/执行/复盘分组小标题且不改变点击行为', async () => {
    const onChannelSelect = vi.fn();

    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={0}
        channelNavigationGroup="project"
        channelNavigationTree={{
          department: [],
          domain: [],
          project: [
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management-strategy',
              label: '战略拆解',
              projectManagementScenario: 'strategy',
              projectManagementScenarioGroup: 'strategy',
            },
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management-overview',
              label: '项目总览',
              projectManagementScenario: 'overview',
              projectManagementScenarioGroup: 'portfolio',
            },
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management-handoff',
              label: '项目跟进',
              projectManagementScenario: 'handoff',
              projectManagementScenarioGroup: 'execution',
            },
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management-learning',
              label: '复盘管理',
              projectManagementScenario: 'learning',
              projectManagementScenarioGroup: 'retrospective',
            },
          ],
          personal: [],
        }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[]}
        isCollapsed={false}
        selectedChannelId="channel-project-management"
        {...noopHandlers}
        onChannelSelect={onChannelSelect}
      />,
    );

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });

    for (const label of ['战略', '组合', '执行', '复盘']) {
      expect(within(channelTree).getByText(label)).toBeTruthy();
    }

    // The 战略 section header sits before its scenario leaf, which sits before the 组合 header.
    const strategyHeader = within(channelTree).getByText('战略');
    const strategyLeaf = within(channelTree).getByRole('button', { name: '战略拆解' });
    const portfolioHeader = within(channelTree).getByText('组合');
    expect(strategyHeader.compareDocumentPosition(strategyLeaf) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(strategyLeaf.compareDocumentPosition(portfolioHeader) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);

    // Grouping is purely visual: clicking a scenario still selects it exactly as before.
    await userEvent.click(within(channelTree).getByRole('button', { name: '项目总览' }));
    expect(onChannelSelect).toHaveBeenCalledWith('channel-project-management', {
      projectManagementScenario: 'overview',
    });
  });

  it('渲染快捷区、私信 Agent ✦ 徽标与工具区', async () => {
    const onOpenInbox = vi.fn();
    const onOpenAiEvents = vi.fn();

    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={3}
        channelNavigationGroup="domain"
        channelNavigationTree={{ department: [], domain: [], personal: [], project: [] }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[
          { id: 'dm-general-ai', title: '通用 AI', hasAgent: true },
          { id: 'dm-human-sales', title: '销售负责人', hasAgent: false },
        ]}
        isCollapsed={false}
        selectedChannelId="channel-sales"
        {...noopHandlers}
        onOpenAiEvents={onOpenAiEvents}
        onOpenInbox={onOpenInbox}
      />,
    );

    const quickSection = screen.getByRole('navigation', { name: '侧栏快捷区' });
    expect(within(quickSection).getByRole('button', { name: '收件箱' })).toBeTruthy();
    expect(within(quickSection).getByRole('button', { name: '线程' })).toBeTruthy();
    expect(within(quickSection).getByRole('button', { name: '稍后处理' })).toBeTruthy();
    expect(within(quickSection).getByRole('button', { name: 'AI 事件' }).textContent).toContain('3');

    await userEvent.click(within(quickSection).getByRole('button', { name: '线程' }));
    expect(onOpenInbox).toHaveBeenCalledWith('threads');

    await userEvent.click(within(quickSection).getByRole('button', { name: 'AI 事件' }));
    expect(onOpenAiEvents).toHaveBeenCalled();

    const dmSection = screen.getByRole('region', { name: '私信' });
    const aiConversation = within(dmSection).getByRole('button', { name: '打开私信：通用 AI' });
    expect(aiConversation.textContent).toContain('✦');
    const humanConversation = within(dmSection).getByRole('button', { name: '打开私信：销售负责人' });
    expect(humanConversation.textContent).not.toContain('✦');

    const toolsSection = screen.getByRole('region', { name: '工具' });
    expect(within(toolsSection).getByRole('button', { name: '频道管理' })).toBeTruthy();
  });

  it('shows a visible expand affordance when the sidebar is collapsed', () => {
    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={0}
        channelNavigationGroup="domain"
        channelNavigationTree={{ department: [], domain: [], personal: [], project: [] }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[]}
        isCollapsed
        selectedChannelId="channel-sales"
        {...noopHandlers}
      />,
    );

    const sidebar = screen.getByRole('complementary', { name: '主导航' });
    expect(within(sidebar).getByText('SignalHub')).toBeTruthy();
    expect(within(sidebar).getByRole('button', { name: '展开主导航' }).textContent).toContain('展开');
  });

  it('rail 直达区映射 主页/私信/活动/文档，更多▾ 菜单收纳其余入口', async () => {
    const onPrimaryWorkspaceSelect = vi.fn();
    const onOpenDocumentsWorkspace = vi.fn();

    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        aiEventCount={0}
        channelNavigationGroup="domain"
        channelNavigationTree={{ department: [], domain: [], personal: [], project: [] }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        directMessageEntries={[]}
        isCollapsed={false}
        selectedChannelId="channel-sales"
        {...noopHandlers}
        onOpenDocumentsWorkspace={onOpenDocumentsWorkspace}
        onPrimaryWorkspaceSelect={onPrimaryWorkspaceSelect}
      />,
    );

    const rail = screen.getByRole('complementary', { name: 'SignalHub 应用切换' });
    expect(within(rail).getByRole('button', { name: '主页' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '私信' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '活动' })).toBeTruthy();

    await userEvent.click(within(rail).getByRole('button', { name: '频道文档' }));
    expect(onOpenDocumentsWorkspace).toHaveBeenCalled();

    await userEvent.click(within(rail).getByRole('button', { name: '打开更多工作区' }));
    const moreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    for (const label of ['搜索', '抱团', '目录', '机会雷达', 'Agent', '设置']) {
      expect(within(moreMenu).getByRole('menuitem', { name: label })).toBeTruthy();
    }

    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '机会雷达' }));
    expect(onPrimaryWorkspaceSelect).toHaveBeenCalledWith('opportunities');
  });
});
