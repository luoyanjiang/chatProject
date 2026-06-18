/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack AI role modal integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-ai-role-modal-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel AI role creation as a Slack-style modal while preserving AI participant submission', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T18:10:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '添加 AI 角色' }));
    const aiRoleDialog = await screen.findByRole('dialog', { name: '添加 AI 角色' });
    expect(aiRoleDialog.getAttribute('aria-modal')).toBe('true');
    expect(aiRoleDialog.closest('.channel-header-ai-role-modal-backdrop')).toBeTruthy();

    await userEvent.type(within(aiRoleDialog).getByRole('textbox', { name: 'AI 名称' }), '增长策略 Agent');
    await userEvent.clear(within(aiRoleDialog).getByRole('textbox', { name: 'AI 角色定位' }));
    await userEvent.type(within(aiRoleDialog).getByRole('textbox', { name: 'AI 角色定位' }), '增长分析');
    await userEvent.selectOptions(within(aiRoleDialog).getByLabelText('AI 参与模式'), '主持');
    await userEvent.click(within(aiRoleDialog).getByRole('button', { name: /确认添加/ }));

    expect(screen.queryByRole('dialog', { name: '添加 AI 角色' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ }));
    const rightRail = await screen.findByRole('complementary', { name: '频道上下文' });
    await userEvent.click(within(rightRail).getByRole('button', { name: '成员' }));
    const participantPanel = (await screen.findByRole('heading', { name: '参与人' })).closest('section');

    if (!participantPanel) {
      throw new Error('participant panel not found.');
    }

    expect(await within(participantPanel).findByText('增长策略 Agent')).toBeTruthy();
    expect(within(participantPanel).getByText('增长分析')).toBeTruthy();
    expect(await screen.findByText(/增长策略 Agent，角色为增长分析，默认以主持模式参与/)).toBeTruthy();
  }, 10000);
});
