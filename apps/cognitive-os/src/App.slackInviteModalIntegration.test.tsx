/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack invite modal integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-invite-modal-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel member invite as a Slack-style modal while preserving member governance submission', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T17:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'discussion',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '邀请成员' }));
    const inviteDialog = await screen.findByRole('dialog', { name: '邀请成员' });
    expect(inviteDialog.getAttribute('aria-modal')).toBe('true');
    expect(inviteDialog.closest('.channel-header-invite-modal-backdrop')).toBeTruthy();

    await userEvent.type(within(inviteDialog).getByRole('textbox', { name: '成员姓名' }), '增长');
    await userEvent.click(await within(inviteDialog).findByRole('button', { name: '选择 增长负责人' }));
    await userEvent.clear(within(inviteDialog).getByRole('textbox', { name: '协作角色' }));
    await userEvent.type(within(inviteDialog).getByRole('textbox', { name: '协作角色' }), '增长协同');
    await userEvent.click(within(inviteDialog).getByRole('button', { name: /发送邀请/ }));

    expect(screen.queryByRole('dialog', { name: '邀请成员' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ }));
    const rightRail = await screen.findByRole('complementary', { name: '频道上下文' });
    await userEvent.click(within(rightRail).getByRole('button', { name: '成员' }));
    const participantPanel = (await screen.findByRole('heading', { name: '参与人' })).closest('section');

    if (!participantPanel) {
      throw new Error('participant panel not found.');
    }

    expect(await within(participantPanel).findByText('增长负责人')).toBeTruthy();
    expect(within(participantPanel).getByText('增长协同 · 待确认')).toBeTruthy();
  }, 10000);
});
