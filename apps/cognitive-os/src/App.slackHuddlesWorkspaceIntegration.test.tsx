/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const openWorkspaceFromRailMore = async (label: string) => {
  await userEvent.click(await screen.findByRole('button', { name: '打开更多工作区' }));
  const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
  await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: label }));
};

describe('App Slack standalone Huddles workspace integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-huddles-workspace-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a standalone Huddles workspace and reuses SignalHub huddle note generation', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T16:00:00.000Z');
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

    await openWorkspaceFromRailMore('抱团');
    const huddlesWorkspace = await screen.findByRole('region', { name: 'SignalHub 抱团' });
    expect(within(huddlesWorkspace).getByRole('heading', { name: '抱团' })).toBeTruthy();
    expect(within(huddlesWorkspace).getByText('多人 Huddle 和 AI 会议记录在 SignalHub 中作为治理后的会议沉淀，不拥有音视频传输本身。')).toBeTruthy();
    expect(within(huddlesWorkspace).getByRole('region', { name: 'Huddle 私信目标' })).toBeTruthy();
    const channelTargets = within(huddlesWorkspace).getByRole('region', { name: 'Huddle 频道目标' });
    expect(within(channelTargets).getAllByRole('button').length).toBeGreaterThan(0);

    await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '启动 Huddle' }));
    const launcher = await screen.findByRole('dialog', { name: 'Slack 式 Huddle 启动器' });
    expect(within(huddlesWorkspace).queryByRole('region', { name: 'Slack 式 Huddle 启动器' })).toBeNull();
    fireEvent.change(within(launcher).getByLabelText('搜索 Huddle 邀请目标'), { target: { value: 'B2C' } });
    await userEvent.click(within(launcher).getByRole('button', { name: /B2C/ }));
    await userEvent.click(within(launcher).getByRole('button', { name: /当前文档/ }));
    await userEvent.click(within(launcher).getByRole('button', { name: '开始 Huddle 并生成会议记录' }));

    expect(await within(huddlesWorkspace).findByText(/Huddle 已启动，会议记录/)).toBeTruthy();
    expect(within(huddlesWorkspace).getByRole('heading', { name: /客户 ROI 对齐会|频道 Huddle 纪要/ })).toBeTruthy();
  }, 10000);

  it('inserts a generated Huddle follow-up draft into the channel composer without sending it', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T16:00:00.000Z');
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
    const initialMessageCount = snapshot.channelMessages.length;
    const { default: App } = await import('./App');

    render(<App />);

    await openWorkspaceFromRailMore('抱团');
    const huddlesWorkspace = await screen.findByRole('region', { name: 'SignalHub 抱团' });

    await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '生成会议记录' }));
    await userEvent.click(await within(huddlesWorkspace).findByRole('button', { name: '生成跟进草稿' }));
    await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '插入频道输入框' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('下一步：补充 ROI 决策人反对证据，并标注负责人和截止时间。');
    expect(screen.queryByRole('region', { name: 'SignalHub 抱团' })).toBeNull();

    const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
      channelMessages?: unknown[];
    };
    expect(saved.channelMessages?.length).toBe(initialMessageCount);
  }, 10000);

  it('sends an inserted Huddle follow-up draft with huddle source refs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T16:00:00.000Z');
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
    const initialMessageCount = snapshot.channelMessages.length;
    const { default: App } = await import('./App');

    render(<App />);

    await openWorkspaceFromRailMore('抱团');
    const huddlesWorkspace = await screen.findByRole('region', { name: 'SignalHub 抱团' });

    await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '生成会议记录' }));
    await userEvent.click(await within(huddlesWorkspace).findByRole('button', { name: '生成跟进草稿' }));
    await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '插入频道输入框' }));

    const sendControls = await screen.findByRole('group', { name: '消息发送控制' });
    await userEvent.click(within(sendControls).getByRole('button', { name: /发送/ }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content?: string; sourceRefs?: string[] }>;
      };
      expect(saved.channelMessages?.length).toBe(initialMessageCount + 1);
      const sentMessage = saved.channelMessages?.[saved.channelMessages.length - 1];
      expect(sentMessage?.content).toContain('下一步：补充 ROI 决策人反对证据，并标注负责人和截止时间。');
      expect(sentMessage?.sourceRefs).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^huddle-note:/),
          'channel:channel-sales',
          expect.stringMatching(/^message:/),
        ]),
      );
    });
  }, 10000);
});
