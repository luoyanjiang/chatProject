/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App channel message replies', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-reply');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('quotes a channel message in the composer and persists reply context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const quotedMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const quotedBubble = await screen.findByRole('article', { name: `频道消息：${quotedMessage.content}` });
    await userEvent.click(within(quotedBubble).getByRole('button', { name: '打开消息更多操作' }));
    const moreMenu = await within(quotedBubble).findByRole('menu', { name: `消息更多操作：${quotedMessage.content}` });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '引用' }));
    const replyPreview = screen.getByRole('note', { name: '当前引用消息' });
    expect(within(replyPreview).getByText(`正在引用 ${quotedMessage.authorName}`)).toBeTruthy();
    expect(within(replyPreview).getByText(quotedMessage.content)).toBeTruthy();

    await userEvent.type(await screen.findByLabelText('频道消息输入'), '我补充：先把转述场景拆成验证实验。');
    await userEvent.click(screen.getByRole('button', { name: /发送/ }));

    const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
      channelMessages?: Array<{
        content: string;
        replyToAuthorName?: string;
        replyToContentPreview?: string;
        replyToMessageId?: string;
      }>;
    };
    expect(
      saved.channelMessages?.find((message) => message.content === '我补充：先把转述场景拆成验证实验。'),
    ).toMatchObject({
      replyToAuthorName: quotedMessage.authorName,
      replyToContentPreview: quotedMessage.content,
      replyToMessageId: quotedMessage.id,
    });
    expect(screen.getByText(`引用 ${quotedMessage.authorName}`)).toBeTruthy();
  });
});
