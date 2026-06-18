/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelMessage } from './domain/types';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack files directory integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-files-directory-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('aggregates attachments shared posts canvases lists and folder-organized files in a Slack-style files directory', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T12:00:00.000Z');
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
        channelMessages: snapshot.channelMessages.map((message) =>
          message.id === targetMessage.id
            ? {
                ...message,
                attachments: [
                  ...(message.attachments ?? []),
                  {
                    createdAt: '2026-06-09T12:01:00.000Z',
                    id: 'attachment-roi-proof',
                    kind: 'image',
                    mimeType: 'image/png',
                    name: 'roi-proof.png',
                    size: 9216,
                    sourceRefs: [`message:${message.id}`],
                    uploaderId: message.authorId,
                    uploaderName: message.authorName,
                    url: 'data:image/png;filename=roi-proof.png',
                  },
                ],
                sharedPost: {
                  sourceLabel: 'Slack 竞品复刻',
                  title: 'Slack shared source map',
                  url: 'https://example.com/slack-source-map',
                },
              }
            : message,
        ),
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

    const slackActions = await screen.findByRole('region', { name: 'Slack 式频道操作' });
    await userEvent.click(within(slackActions).getByRole('button', { name: /文件目录/ }));

    const filesDirectory = await screen.findByRole('region', { name: 'Slack 式文件目录' });
    expect(within(filesDirectory).getByRole('heading', { name: '文件与链接' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('tab', { name: /频道资料/ })).toBeTruthy();
    expect(within(filesDirectory).getByRole('tab', { name: /文件与链接/ })).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: '频道上下文' })).toBeNull();
    expect(screen.queryByRole('region', { name: '频道讨论' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: '频道消息输入' })).toBeNull();
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：roi-proof.png' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：Slack shared source map' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('button', { name: /查看文件：.*文档/ })).toBeTruthy();

    await userEvent.type(within(filesDirectory).getByRole('textbox', { name: '搜索频道文件' }), 'roi-proof');
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '查看文件：roi-proof.png' }));
    const fileDetail = within(filesDirectory).getByRole('complementary', { name: '文件详情' });
    expect(within(fileDetail).getByText('image/png · 9.0 KB')).toBeTruthy();
    expect(within(fileDetail).getByText(targetMessage.authorName)).toBeTruthy();

    await userEvent.click(within(fileDetail).getByRole('button', { name: /打开附件来源/ }));
    expect(await within(filesDirectory).findByText(/已定位来源：消息/)).toBeTruthy();

    await userEvent.clear(within(filesDirectory).getByRole('textbox', { name: '搜索频道文件' }));
    await userEvent.click(screen.getByRole('button', { name: /打开文件筛选|收起文件筛选/ }));
    const typeFilters = within(filesDirectory).getByRole('group', { name: '文件类型筛选' });
    await userEvent.click(within(typeFilters).getByRole('button', { name: /链接/ }));
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：Slack shared source map' })).toBeTruthy();
    expect(within(filesDirectory).queryByRole('button', { name: '查看文件：roi-proof.png' })).toBeNull();

    await userEvent.click(within(filesDirectory).getByRole('tab', { name: /文件与链接/ }));
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '添加链接' }));
    const addLinkDialog = await screen.findByRole('dialog', { name: '添加链接到文件夹' });
    await userEvent.type(within(addLinkDialog).getByRole('textbox', { name: '链接显示名称' }), '预算会说明');
    await userEvent.type(within(addLinkDialog).getByRole('textbox', { name: '链接地址' }), 'https://example.com/budget-proof');
    await userEvent.click(within(addLinkDialog).getByRole('button', { name: '添加链接' }));
    expect(await within(filesDirectory).findByRole('button', { name: '查看文件：预算会说明' })).toBeTruthy();

    const uploadInput = within(filesDirectory).getByLabelText('上传文件到当前文件夹') as HTMLInputElement;
    const uploadFile = new File(['roi proof'], 'roi-proof-notes.txt', { type: 'text/plain' });
    await userEvent.upload(uploadInput, uploadFile);
    expect(await within(filesDirectory).findByRole('button', { name: '查看文件：roi-proof-notes.txt' })).toBeTruthy();
  }, 10000);
});
