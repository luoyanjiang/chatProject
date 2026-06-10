/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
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

  it('opens Workflow Builder as a standalone workspace instead of an inline channel panel', async () => {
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

    expect(screen.queryByRole('region', { name: 'Slack 式工作流程构建器' })).toBeNull();

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(within(builderWorkspace).getByRole('complementary', { name: 'Workflow Builder 工具' })).toBeTruthy();
    expect(within(builderWorkspace).getByRole('heading', { name: '工作流程构建器' })).toBeTruthy();
    expect(screen.queryByLabelText('NexaOS 应用切换')).toBeNull();
    expect(screen.queryByLabelText('主导航')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Slack 式工作流程构建器' })).toBeNull();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    expect(within(triggerPicker).getByRole('searchbox', { name: '搜索触发条件' })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: 'Slack' })).toBeTruthy();
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));

    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    expect(within(webhookConfig).getByText('数据变量')).toBeTruthy();
    expect(within(webhookConfig).getByText('网络请求网址')).toBeTruthy();
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));
    expect(within(builderWorkspace).getByText('已选择触发器：Webhook 传入')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    expect(within(stepPicker).getByRole('searchbox', { name: '搜索步骤' })).toBeTruthy();
    expect(within(stepPicker).getByRole('button', { name: '探索' })).toBeTruthy();
    await userEvent.click(within(stepPicker).getByRole('button', { name: /在表单中收集信息/ }));

    const formConfig = await screen.findByRole('dialog', { name: '在表单中收集信息' });
    expect(within(formConfig).getByRole('tab', { name: '构建你自己的' })).toBeTruthy();
    await userEvent.type(within(formConfig).getByRole('textbox', { name: '表单标题' }), '机会收集表单');
    await userEvent.click(within(formConfig).getByRole('button', { name: '添加问题' }));
    await userEvent.click(within(formConfig).getByRole('button', { name: '保存' }));
    expect(within(builderWorkspace).getByText('在表单中收集信息')).toBeTruthy();
  }, 10000);

  it('launches channel Huddle from a modal preview without pinning the notes workbench in the message stream', async () => {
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

    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();

    await userEvent.click(await screen.findByRole('button', { name: '开始在 B2C业务 中抱团' }));
    const preview = await screen.findByRole('dialog', { name: 'Slack Huddle 预览' });
    await userEvent.click(within(preview).getByRole('button', { name: '整个屏幕' }));
    await userEvent.click(within(preview).getByRole('button', { name: '发起抱团并生成会议记录' }));

    expect(await screen.findByText(/Huddle 预览已确认，会议记录/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();
  }, 10000);
});
