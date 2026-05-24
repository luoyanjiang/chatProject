/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { ActionItem, CognitiveDiff } from './domain/types';

describe('App Daily Diff action promotion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-daily-diff-action');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('promotes a channel Daily Diff suggestion into the channel action queue', async () => {
    const { default: App } = await import('./App');

    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /生成 Daily Diff/ }));
    const promoteButtons = await screen.findAllByRole('button', { name: /转入行动队列/ });
    await userEvent.click(promoteButtons[0]);

    expect(await screen.findByRole('heading', { name: '行动建议' })).toBeTruthy();
    expect(await screen.findByText(/确认 Daily Diff：/)).toBeTruthy();
    expect(screen.getByText(/Suggested · P1 · L1/)).toBeTruthy();
  });

  it('queues human approval when a high-risk Daily Diff suggestion is promoted', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const highRiskDiff: CognitiveDiff = {
      id: 'diff-channel-sales-high-risk-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.93,
      evidenceCount: 12,
      suggestedAction: '频道管理员确认是否触发跨部门预算委员会专项推进。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: snapshot.actions.filter((action) => action.id !== `action-${highRiskDiff.id}`),
        cognitiveDiffs: [highRiskDiff, ...snapshot.cognitiveDiffs],
        uiState: {
          ...snapshot.uiState,
          activeChannelSmartLink: 'diff',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
        workflowOutboxItems: [],
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByText('预算委员会阻塞信号显著升温');
    const promoteButtons = await screen.findAllByRole('button', { name: /转入行动队列/ });
    await userEvent.click(promoteButtons[0]);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{ id: string; riskLevel: string; status: string }>;
        workflowOutboxItems?: Array<{ kind: string; sourceId: string; status: string }>;
      };
      expect(saved.actions?.find((action) => action.id === `action-${highRiskDiff.id}`)).toMatchObject({
        riskLevel: 'L2',
        status: 'NeedsHuman',
      });
      expect(saved.workflowOutboxItems?.find((item) => item.sourceId === `action-${highRiskDiff.id}`)).toMatchObject({
        kind: 'human_approval',
        status: 'queued',
      });
    });
  });

  it('turns an approved Daily Diff action into an Idea from the action queue', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-approved-idea-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.91,
      evidenceCount: 11,
      suggestedAction: '围绕预算委员会阻塞发起专项 Idea 论证。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };
    const action = {
      id: `action-${diff.id}`,
      priority: 'P1',
      riskLevel: 'L2',
      status: 'Approved',
      title: `确认 Daily Diff：${diff.title}`,
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: [action, ...snapshot.actions],
        cognitiveDiffs: [diff, ...snapshot.cognitiveDiffs],
        ideas: snapshot.ideas.filter((idea) => idea.id !== `idea-${diff.id}`),
        uiState: {
          ...snapshot.uiState,
          activeChannelSmartLink: 'actions',
          activeView: 'actions',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByText(`确认 Daily Diff：${diff.title}`);
    await userEvent.click(await screen.findByRole('button', { name: /转为 Idea/ }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{ id: string; status: string }>;
        ideas?: Array<{ id: string; sourceChannelId: string; status: string; title: string }>;
        knowledgeCandidates?: Array<{ id: string; type: string }>;
        uiState?: { activeView?: string; selectedIdeaId?: string };
      };
      expect(saved.actions?.find((item) => item.id === action.id)).toMatchObject({
        status: 'Completed',
      });
      expect(saved.ideas?.find((idea) => idea.id === `idea-${diff.id}`)).toMatchObject({
        sourceChannelId: 'channel-sales',
        status: 'Raw Idea',
        title: diff.title,
      });
      expect(saved.knowledgeCandidates?.find((item) => item.id === `kc-idea-${diff.id}`)).toMatchObject({
        type: 'IdeaRecord',
      });
      expect(saved.uiState).toMatchObject({
        activeView: 'ideas',
        selectedIdeaId: `idea-${diff.id}`,
      });
    });
  });

  it('shows traceable origin context for action items', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const action: ActionItem = {
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: {
        channelId: 'channel-sales',
        dossierId: 'validation-dossier-idea-roi',
        experimentId: 'experiment-validation-dossier-idea-roi-1',
        ideaId: 'idea-roi',
        label: '验证实验 · 行业化 ROI 证明材料',
        sourceRefs: [
          'idea:idea-roi',
          'validation-dossier:validation-dossier-idea-roi',
          'validation-experiment:experiment-validation-dossier-idea-roi-1',
        ],
        type: 'ValidationExperiment',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '运行验证实验：验证假设：销售能稳定记录审批结果',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: [action, ...snapshot.actions],
        uiState: {
          ...snapshot.uiState,
          activeChannelSmartLink: 'actions',
          activeView: 'actions',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('来源：验证实验 · 行业化 ROI 证明材料')).toBeTruthy();
    expect(screen.getByText('idea:idea-roi · validation-dossier:validation-dossier-idea-roi')).toBeTruthy();
    expect(screen.getByText('validation-experiment:experiment-validation-dossier-idea-roi-1')).toBeTruthy();
  });
});
