/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { ChannelMessage } from './domain/types';

describe('App channel shared posts', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-shared-post');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shares a structured post into the channel message stream', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '添加内容' }));
    const addMenu = await screen.findByRole('region', { name: 'Slack 式添加内容' });
    await userEvent.click(within(addMenu).getByRole('button', { name: '分享帖子' }));
    fireEvent.change(await screen.findByLabelText('帖子标题'), { target: { value: '预算审批场景案例' } });
    fireEvent.change(await screen.findByLabelText('帖子链接'), {
      target: { value: 'https://example.com/budget-case' },
    });
    fireEvent.change(await screen.findByLabelText('频道消息输入'), {
      target: { value: '外部文章里有一个很像我们当前问题的预算审批场景。' },
    });
    await userEvent.click(screen.getByRole('button', { name: /发送/ }));

    expect(await screen.findByText('预算审批场景案例')).toBeTruthy();
    expect(await screen.findByText('https://example.com/budget-case')).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: ChannelMessage[];
      };
      expect(
        saved.channelMessages?.find((message) => message.sharedPost?.title === '预算审批场景案例'),
      ).toMatchObject({
        content: '外部文章里有一个很像我们当前问题的预算审批场景。',
        kind: 'shared_post',
        sharedPost: {
          title: '预算审批场景案例',
          url: 'https://example.com/budget-case',
        },
      });
    });
  });
});
