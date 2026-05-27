/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import { createManualSignalFromChannelMessage } from './domain/opportunitySignals';
import type { AuditEvent, Opportunity, Signal } from './domain/types';

describe('App signal to opportunity promotion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-signal-opportunity');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('promotes a pending signal from opportunity radar into a new opportunity', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const message = {
      id: 'message-radar-pending-signal',
      authorId: 'member-sales-owner',
      authorKind: 'human' as const,
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '这条先记录，后面可能和新定价说明有关。',
      createdAt: '2026-05-24T07:55:00.000Z',
      kind: 'message' as const,
    };
    const pendingSignal = createManualSignalFromChannelMessage({
      actor: '销售负责人',
      channels: snapshot.channels,
      message,
      now: '2026-05-24T08:00:00.000Z',
      topics: snapshot.topics,
    });
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelMessages: [...snapshot.channelMessages, message],
        signals: [pendingSignal, ...snapshot.signals],
        uiState: {
          ...snapshot.uiState,
          activeView: 'radar',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const signalCard = await screen.findByRole('article', { name: `待聚合 Signal：${pendingSignal.title}` });
    await userEvent.click(within(signalCard).getByRole('button', { name: '生成 Opportunity' }));

    const signalSourceGroup = await screen.findByRole('group', { name: '机会信号来源' });
    expect(within(signalSourceGroup).getByText(pendingSignal.title)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        opportunities?: Opportunity[];
        signals?: Signal[];
      };
      expect(saved.opportunities?.find((opportunity) => opportunity.signalIds.includes(pendingSignal.id))).toMatchObject({
        sourceRefs: expect.arrayContaining([expect.objectContaining({ id: pendingSignal.sourceRef.id })]),
        status: 'emerging',
        title: pendingSignal.title,
      });
      expect(saved.signals?.find((signal) => signal.id === pendingSignal.id)).toMatchObject({
        status: 'promoted_to_opportunity',
      });
      expect(saved.auditEvents?.[0]).toMatchObject({
        action: 'opportunity.created_from_signal',
        targetType: 'Opportunity',
      });
    });
  });
});
