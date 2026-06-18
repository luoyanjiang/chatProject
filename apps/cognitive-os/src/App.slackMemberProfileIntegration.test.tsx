/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack member profile integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-member-profile-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens member profile actions while preserving governance profile access', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T14:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelTab: 'discussion',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ }));
    const rightRail = await screen.findByRole('complementary', { name: '频道上下文' });
    await userEvent.click(within(rightRail).getByRole('button', { name: '成员' }));
    const participantPanel = (await screen.findByRole('heading', { name: '参与人' })).closest('section');

    if (!participantPanel) {
      throw new Error('participant panel not found.');
    }

    await userEvent.click(within(participantPanel).getByRole('button', { name: '查看 销售负责人 成员详情' }));
    await userEvent.click(within(participantPanel).getByRole('button', { name: '销售负责人 用户资料' }));
    const profileCard = await screen.findByRole('dialog', { name: '销售负责人 的 Slack 式资料卡' });

    expect(within(profileCard).getByText('在线，可接收私信和 Huddle 邀请')).toBeTruthy();
    expect(within(profileCard).getByText('频道管理员')).toBeTruthy();

    await userEvent.click(within(profileCard).getByRole('button', { name: '发送私信' }));
    expect(await within(profileCard).findByText('已准备给 销售负责人 的私信草稿。')).toBeTruthy();

    await userEvent.click(within(profileCard).getByRole('button', { name: '开始抱团' }));
    expect(await within(profileCard).findByText('已准备和 销售负责人 开始一对一 Huddle。')).toBeTruthy();

    await userEvent.click(within(profileCard).getByRole('button', { name: '复制成员 ID' }));
    expect(await within(profileCard).findByText(/已复制成员 ID：/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '关闭 销售负责人 资料卡' }));
    expect(screen.queryByRole('dialog', { name: '销售负责人 的 Slack 式资料卡' })).toBeNull();

    await userEvent.click(within(participantPanel).getByRole('button', { name: '权限' }));
    expect(await screen.findByText(/频道管理员，可确认成员、AI 角色、知识推荐和高风险动作/)).toBeTruthy();
  }, 10000);
});
