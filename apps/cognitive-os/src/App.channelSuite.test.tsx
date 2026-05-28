/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { ChannelMessage } from './domain/types';

const suiteMessage: ChannelMessage = {
  id: 'message-sales-channel-suite',
  authorId: 'member-sales-owner',
  authorKind: 'human',
  authorName: '销售负责人',
  authorRole: '频道创建者',
  channelId: 'channel-sales',
  content: '预算委员会需要一页可转述 ROI 材料。',
  createdAt: '2026-05-24T08:10:00.000Z',
  kind: 'message',
};

async function renderChannelSuiteApp() {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
  window.localStorage.setItem(
    COGNITIVE_OS_STORAGE_KEY,
    JSON.stringify({
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels',
        selectedChannelId: 'channel-sales',
      },
    }),
  );

  const { default: App } = await import('./App');
  render(<App />);

  return screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
}

describe('App channel collaboration suite', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows followed threads in the attention rail', async () => {
    await renderChannelSuiteApp();

    expect(await screen.findByRole('region', { name: '频道关注事项' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /我关注的线程/ })).toBeTruthy();
  });

  it('shows thread, discussion, and pin actions on each message row', async () => {
    const messageBubble = await renderChannelSuiteApp();

    expect(within(messageBubble).getByRole('button', { name: '创建线程' })).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '创建讨论' })).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '置顶' })).toBeTruthy();
  });

  it('creates a discussion from a message and renders it in the channel workspace', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await userEvent.click(within(messageBubble).getByRole('button', { name: '创建讨论' }));

    expect(await screen.findByRole('region', { name: '频道讨论' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: suiteMessage.content })).toBeTruthy();
  });

  it('pins a message and shows it in the right context rail', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await userEvent.click(within(messageBubble).getByRole('button', { name: '置顶' }));

    const pinnedRail = await screen.findByRole('region', { name: '频道置顶' });
    expect(within(pinnedRail).getByText(suiteMessage.content)).toBeTruthy();
  });
});
