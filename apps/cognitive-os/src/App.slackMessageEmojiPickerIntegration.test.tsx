/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelMessage } from './domain/types';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack message emoji picker integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-message-emoji-picker-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('searches Slack-style emoji reactions and persists the selected emoji on the message', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T17:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find(
      (message): message is ChannelMessage =>
        message.channelId === 'channel-sales' && !message.replyToMessageId && message.kind === 'message',
    );
    if (!targetMessage) {
      throw new Error('Expected a channel-sales message in the initial snapshot');
    }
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

    const messageBubble = await screen.findByRole('article', { name: `频道消息：${targetMessage.content}` });
    const toolbar = within(messageBubble).getByRole('toolbar', { name: `Slack 式消息工具：${targetMessage.content}` });

    await userEvent.click(within(toolbar).getByRole('button', { name: '打开消息表情反应' }));
    const reactionMenu = await within(toolbar).findByRole('menu', { name: `消息反应：${targetMessage.content}` });
    expect(reactionMenu.className).toContain('slack-toolbar-popover-surface');
    expect(reactionMenu.className).not.toContain('message-reaction-menu-above');
    expect(within(reactionMenu).getByRole('searchbox', { name: '搜索消息表情反应' })).toBeTruthy();
    expect(within(reactionMenu).getByRole('group', { name: '消息表情分类' })).toBeTruthy();

    await userEvent.type(within(reactionMenu).getByRole('searchbox', { name: '搜索消息表情反应' }), '庆祝');
    await userEvent.click(within(reactionMenu).getByRole('menuitem', { name: '庆祝 🎉' }));

    expect(await within(messageBubble).findByText('已切换庆祝反应')).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '消息反应 庆祝，当前 1' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{
          id: string;
          reactionSummary?: Array<{ key: string; label: string; userIds: string[] }>;
        }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === targetMessage.id);
      expect(savedMessage?.reactionSummary?.find((reaction) => reaction.key === '🎉')).toMatchObject({
        label: '庆祝',
        userIds: ['member-sales-owner'],
      });
    });
  }, 10000);
});
