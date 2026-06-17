/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AuditEvent, Signal } from './domain/types';

describe('App channel manual signal marking', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-signal');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('marks a channel message as a persisted opportunity signal', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const targetMessage = {
      id: 'message-sales-quiet-manual',
      authorId: 'member-sales-owner',
      authorKind: 'human' as const,
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '这条先记录，后面可能和新定价说明有关。',
      createdAt: '2026-05-24T07:55:00.000Z',
      kind: 'message' as const,
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelMessages: [...snapshot.channelMessages, targetMessage],
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const messageBubble = await screen.findByRole('article', { name: `频道消息：${targetMessage.content}` });
    await userEvent.click(within(messageBubble).getByRole('button', { name: '打开消息更多操作' }));
    let moreMenu = await within(messageBubble).findByRole('menu', { name: `消息更多操作：${targetMessage.content}` });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '标记为信号' }));

    await userEvent.click(within(messageBubble).getByRole('button', { name: '打开消息更多操作' }));
    moreMenu = await within(messageBubble).findByRole('menu', { name: `消息更多操作：${targetMessage.content}` });
    expect(within(moreMenu).getByRole('menuitem', { name: '已标记信号' })).toHaveProperty('disabled', true);
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        signals?: Signal[];
      };
      expect(
        saved.signals?.find(
          (signal) => signal.sourceRef.id === targetMessage.id && signal.tags.includes('manual'),
        ),
      ).toMatchObject({
        channelIds: ['channel-sales'],
        sourceRef: {
          id: targetMessage.id,
          type: 'channel_message',
        },
        tags: expect.arrayContaining(['manual']),
      });
      expect(saved.auditEvents?.[0]).toMatchObject({
        action: 'signal.manual_marked',
        targetType: 'Signal',
      });
    });
  });
});
