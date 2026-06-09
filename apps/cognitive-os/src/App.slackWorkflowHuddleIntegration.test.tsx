/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack workflow builder and huddle integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-huddle');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('configures a Slack-style workflow and publishes it into the SignalHub queue', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T09:00:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builder = await screen.findByRole('region', { name: 'Slack 式工作流程构建器' });
    await userEvent.click(within(builder).getByRole('button', { name: /来自快捷方式/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Webhook 传入/ }));
    expect(within(builder).getByText('Webhook 传入')).toBeTruthy();

    await userEvent.click(within(builder).getByRole('button', { name: '添加步骤' }));
    await userEvent.click(await screen.findByRole('button', { name: /在表单中收集信息/ }));
    await userEvent.click(screen.getByRole('button', { name: '完成步骤选择' }));
    expect(within(builder).getByText('在表单中收集信息')).toBeTruthy();

    await userEvent.click(within(builder).getByRole('button', { name: '发布工作流程' }));
    await userEvent.click(await screen.findByRole('button', { name: '确认发布并排队' }));
    expect(await screen.findByText(/已发布并排队/)).toBeTruthy();
  }, 10000);

  it('launches a Slack-style huddle and hands off to existing huddle note generation', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T09:00:00.000Z');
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

    const huddleLaunchButtons = await screen.findAllByRole('button', { name: '启动 Huddle' });
    await userEvent.click(huddleLaunchButtons[0]);
    const launcher = (await screen.findAllByRole('region', { name: 'Slack 式 Huddle 启动器' }))[0];
    fireEvent.change(within(launcher).getByLabelText('搜索 Huddle 邀请目标'), { target: { value: '销售' } });
    await userEvent.click(within(launcher).getByRole('button', { name: /销售负责人/ }));
    await userEvent.click(within(launcher).getByRole('button', { name: /整个屏幕/ }));
    await userEvent.click(within(launcher).getByRole('button', { name: '开始 Huddle 并生成会议记录' }));

    expect(await screen.findByText(/Huddle 已启动，会议记录/)).toBeTruthy();
  }, 10000);
});
