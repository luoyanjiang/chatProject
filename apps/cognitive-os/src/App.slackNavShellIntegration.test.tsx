/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const renderNavShell = async (uiStateOverrides: Record<string, unknown> = {}) => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-07-04T08:00:00.000Z');
  window.localStorage.setItem(
    COGNITIVE_OS_STORAGE_KEY,
    JSON.stringify({
      ...snapshot,
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels',
        activeChannelTab: 'discussion',
        selectedChannelId: 'channel-sales',
        ...uiStateOverrides,
      },
    }),
  );
  const { default: App } = await import('./App');

  return render(<App />);
};

describe('App Slack navigation shell integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', '');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-nav-shell-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('renders the 40px global top bar with search capsule, AI events, theme toggle, and help', async () => {
    const { container } = await renderNavShell();

    const topbar = container.querySelector('.app-topbar');
    expect(topbar).toBeTruthy();

    const searchTrigger = await screen.findByRole('button', { name: '打开 Slack 式全局搜索' });
    expect(searchTrigger.textContent).toContain('搜索 SignalHub · 频道、文档、项目、Agent…');
    expect(searchTrigger.textContent).toContain('⌘K');

    expect(screen.getByRole('button', { name: '后退' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '前进' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开最近位置' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开 AI 事件' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '切换导航配色' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开帮助菜单' })).toBeTruthy();
  }, 10000);

  it('toggles the navigation theme and persists the preference into the workspace snapshot', async () => {
    const { container } = await renderNavShell();

    const shell = container.querySelector('.app-shell') as HTMLElement;
    await waitFor(() => {
      expect(shell.dataset.navTheme).toBe('deep_blue');
    });
    expect(shell.style.getPropertyValue('--nav-rail')).toBe('#0D2036');
    expect(shell.style.getPropertyValue('--nav-side')).toBe('#14304F');
    expect(shell.style.getPropertyValue('--nav-me')).toBe('#3B6BA5');

    await userEvent.click(await screen.findByRole('button', { name: '切换导航配色' }));

    expect(shell.dataset.navTheme).toBe('aubergine');
    expect(shell.style.getPropertyValue('--nav-rail')).toBe('#1A0D1E');
    expect(shell.style.getPropertyValue('--nav-side')).toBe('#3F0F3F');
    expect(shell.style.getPropertyValue('--nav-me')).toBe('#A73DAA');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        uiState?: { navigationTheme?: string };
      };
      expect(saved.uiState?.navigationTheme).toBe('aubergine');
    });
  }, 10000);

  it('restores the persisted aubergine navigation theme on reload', async () => {
    const { container } = await renderNavShell({ navigationTheme: 'aubergine' });

    const shell = container.querySelector('.app-shell') as HTMLElement;
    await waitFor(() => {
      expect(shell.dataset.navTheme).toBe('aubergine');
    });
    expect(shell.style.getPropertyValue('--nav-rail')).toBe('#1A0D1E');
  }, 10000);

  it('keeps all nine primary workspace entries reachable from the rail and its more menu', async () => {
    await renderNavShell();

    const rail = await screen.findByRole('complementary', { name: 'SignalHub 应用切换' });
    expect(within(rail).getByRole('button', { name: '主页' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '私信' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '活动' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '频道文档' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '新建频道或工作区对象' })).toBeTruthy();
    expect(within(rail).getByRole('button', { name: '打开成员目录' })).toBeTruthy();

    await userEvent.click(within(rail).getByRole('button', { name: '打开更多工作区' }));
    const moreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    for (const label of ['搜索', '抱团', '目录', '机会雷达', 'Agent', '设置']) {
      expect(within(moreMenu).getByRole('menuitem', { name: label })).toBeTruthy();
    }

    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '机会雷达' }));
    expect(await screen.findByRole('region', { name: '待判断机会' })).toBeTruthy();
  }, 10000);

  it('opens the documents workspace from the rail 文档 entry', async () => {
    await renderNavShell();

    const rail = await screen.findByRole('complementary', { name: 'SignalHub 应用切换' });
    await userEvent.click(within(rail).getByRole('button', { name: '频道文档' }));

    const channelTabs = await screen.findByLabelText('频道工作区导航');
    await waitFor(() => {
      expect(within(channelTabs).getByRole('button', { name: /^文档/ }).className).toContain('active');
    });
  }, 10000);

  it('offers 收件箱 / AI 事件 / 线程 / 稍后处理 quick entries in the sidebar', async () => {
    await renderNavShell();

    const quickSection = await screen.findByRole('navigation', { name: '侧栏快捷区' });
    await userEvent.click(within(quickSection).getByRole('button', { name: '线程' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await waitFor(() => {
      expect(within(inbox).getByRole('button', { name: '线程' }).className).toContain('active');
    });

    const refreshedQuickSection = await screen.findByRole('navigation', { name: '侧栏快捷区' });
    await userEvent.click(within(refreshedQuickSection).getByRole('button', { name: 'AI 事件' }));
    expect(await screen.findByRole('complementary', { name: 'AI 事件面板' })).toBeTruthy();
  }, 10000);

  it('places the 项目管理 entry above the project channel group and opens the overview scenario', async () => {
    await renderNavShell();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    const managementEntry = within(channelTree).getByRole('button', { name: '项目管理' });
    const projectGroup = within(channelTree).getByRole('button', { name: /项目频道/ });
    const domainGroup = within(channelTree).getByRole('button', { name: /领域频道/ });

    expect(managementEntry.compareDocumentPosition(projectGroup) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(projectGroup.compareDocumentPosition(domainGroup) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);

    await userEvent.click(managementEntry);
    expect(await screen.findByRole('heading', { name: '项目优先级', level: 2 })).toBeTruthy();
  }, 10000);

  it('lists direct message conversations with an agent badge and a tools section in the sidebar', async () => {
    await renderNavShell();

    const dmSection = await screen.findByRole('region', { name: '私信' });
    const aiConversation = within(dmSection).getByRole('button', { name: '打开私信：通用 AI' });
    expect(aiConversation.textContent).toContain('✦');

    const toolsSection = screen.getByRole('region', { name: '工具' });
    expect(within(toolsSection).getByRole('button', { name: '频道管理' })).toBeTruthy();

    await userEvent.click(aiConversation);
    expect(await screen.findByRole('region', { name: 'SignalHub 私信' })).toBeTruthy();
  }, 10000);

  it('collapses and expands the sidebar with ⌘\\', async () => {
    const { container } = await renderNavShell();

    await screen.findByRole('navigation', { name: '侧栏快捷区' });
    expect(container.querySelector('.app-shell')?.classList.contains('sidebar-collapsed')).toBe(false);

    fireEvent.keyDown(window, { key: '\\', metaKey: true });
    await waitFor(() => {
      expect(container.querySelector('.app-shell')?.classList.contains('sidebar-collapsed')).toBe(true);
    });

    fireEvent.keyDown(window, { key: '\\', ctrlKey: true });
    await waitFor(() => {
      expect(container.querySelector('.app-shell')?.classList.contains('sidebar-collapsed')).toBe(false);
    });
  }, 10000);

  it('opens the global command search with ⌘K', async () => {
    await renderNavShell();

    await screen.findByRole('button', { name: '打开 Slack 式全局搜索' });
    fireEvent.keyDown(window, { key: 'k', metaKey: true });

    expect(await screen.findByRole('dialog', { name: 'Slack 式全局搜索' })).toBeTruthy();
  }, 10000);
});
