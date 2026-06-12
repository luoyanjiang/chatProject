/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelMessage } from './domain/types';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack message toolbar integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-message-toolbar-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
    cleanup();
  });

  it('uses the Slack-style floating toolbar to react, save, mark later, and copy a message link', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:00:00.000Z');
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

    await userEvent.click(within(toolbar).getByRole('button', { name: '快速添加赞反应' }));
    expect(await within(messageBubble).findByText('已添加反应')).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '消息点赞，当前 1' })).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '打开消息表情反应' }));
    const reactionMenu = await within(toolbar).findByRole('menu', { name: `消息反应：${targetMessage.content}` });
    expect(reactionMenu.className).toContain('slack-toolbar-popover-surface');
    await userEvent.click(within(reactionMenu).getByRole('menuitem', { name: '疑问' }));
    expect(await within(messageBubble).findByText('已切换疑问反应')).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '消息反应 疑问，当前 1' })).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '收藏消息' }));
    expect(await within(messageBubble).findByText('已收藏消息')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '取消收藏消息' })).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '稍后处理消息' }));
    expect(await within(messageBubble).findByText('已标记稍后处理')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '取消稍后处理消息' })).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '打开消息更多操作' }));
    const moreMenu = await within(toolbar).findByRole('menu', { name: `消息更多操作：${targetMessage.content}` });
    expect(moreMenu.className).toContain('slack-toolbar-popover-surface');
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '复制链接' }));
    expect(await within(messageBubble).findAllByText('已复制消息链接')).toHaveLength(2);
  }, 10000);

  it('edits rich text messages as WYSIWYG content instead of raw markup', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:00:00.000Z');
    const richContent = '<strong>预算材料</strong> 已同步';
    const richText = '预算材料 已同步';
    const updatedContent = '<strong>预算材料</strong> 已同步并补充 <u>审批链</u>';
    const updatedText = '预算材料 已同步并补充 审批链';
    const richMessage: ChannelMessage = {
      id: 'message-sales-rich-edit',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: richContent,
      createdAt: '2026-06-09T11:02:00.000Z',
      kind: 'message',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelMessages: [...snapshot.channelMessages, richMessage],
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

    const messageBubble = await screen.findByRole('article', { name: `频道消息：${richText}` });
    const toolbar = within(messageBubble).getByRole('toolbar', { name: `Slack 式消息工具：${richText}` });
    await userEvent.click(within(toolbar).getByRole('button', { name: '打开消息更多操作' }));
    const moreMenu = await within(toolbar).findByRole('menu', { name: `消息更多操作：${richText}` });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '编辑' }));

    const editor = within(messageBubble).getByRole('textbox', { name: `编辑消息：${richText}` });
    expect(editor.getAttribute('contenteditable')).toBe('true');
    expect(editor.textContent).toBe(richText);
    expect(editor.textContent).not.toContain('<strong>');
    expect(editor.innerHTML).toContain('<strong>预算材料</strong>');

    editor.innerHTML = updatedContent;
    fireEvent.input(editor);
    const saveButton = within(messageBubble).getByRole('button', { name: '保存编辑' });
    await waitFor(() => {
      expect(saveButton.hasAttribute('disabled')).toBe(false);
    });
    await userEvent.click(saveButton);

    const updatedBubble = await screen.findByRole('article', { name: `频道消息：${updatedText}` });
    expect(within(updatedBubble).getByText('预算材料').tagName).toBe('STRONG');
    expect(within(updatedBubble).getByText('审批链').tagName).toBe('U');
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content: string; editedAt?: string; id: string }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === richMessage.id);
      expect(savedMessage?.content).toContain('<strong>预算材料</strong>');
      expect(savedMessage?.content).toContain('<u>审批链</u>');
      expect(savedMessage?.content).not.toContain('&lt;strong');
      expect(savedMessage?.editedAt).toBeTruthy();
    });
  }, 10000);

  it('supports keyboard navigation and focus return in the Slack-style toolbar more menu', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:00:00.000Z');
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
    const moreButton = within(toolbar).getByRole('button', { name: '打开消息更多操作' });

    await userEvent.click(moreButton);
    const moreMenu = await within(toolbar).findByRole('menu', { name: `消息更多操作：${targetMessage.content}` });
    const pinAction = within(moreMenu).getByRole('menuitem', { name: '置顶' });
    const copyAction = within(moreMenu).getByRole('menuitem', { name: '复制链接' });

    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(pinAction);

    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(copyAction);

    await userEvent.keyboard('{Escape}');

    expect(within(toolbar).queryByRole('menu', { name: `消息更多操作：${targetMessage.content}` })).toBeNull();
    expect(document.activeElement).toBe(moreButton);
  }, 10000);

  it('closes the Slack-style toolbar reaction menu with Escape and returns focus', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:00:00.000Z');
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
    const reactionButton = within(toolbar).getByRole('button', { name: '打开消息表情反应' });

    await userEvent.click(reactionButton);
    await within(toolbar).findByRole('menu', { name: `消息反应：${targetMessage.content}` });

    await userEvent.keyboard('{Escape}');

    expect(within(toolbar).queryByRole('menu', { name: `消息反应：${targetMessage.content}` })).toBeNull();
    expect(document.activeElement).toBe(reactionButton);
  }, 10000);
});
