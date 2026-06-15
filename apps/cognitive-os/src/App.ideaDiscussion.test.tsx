/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const captureConsoleErrors = () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  return {
    consoleError,
    messages: () => consoleError.mock.calls.map((call) => call.map(String).join(' ')),
  };
};

describe('App Idea discussion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-discussion');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('persists Idea detail IM messages into the source channel with Idea trace', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    await userEvent.click(screen.getAllByRole('button', { name: '讨论' }).at(-1)!);
    await userEvent.type(await screen.findByLabelText('Idea 讨论输入'), '预算委员会需要看到行业样本和反例边界');
    await userEvent.click(await screen.findByRole('button', { name: '发送 Idea 讨论' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ channelId: string; content: string }>;
      };
      expect(saved.channelMessages).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            channelId: idea.sourceChannelId,
            content: `[Idea:${idea.id}] 预算委员会需要看到行业样本和反例边界`,
          }),
        ]),
      );
    });
    expect(await screen.findByText(`[Idea:${idea.id}] 预算委员会需要看到行业样本和反例边界`)).toBeTruthy();
  });

  it('extracts an Idea discussion message into structured evidence, assumptions, counter evidence, and risks', async () => {
    const consoleErrors = captureConsoleErrors();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    await userEvent.click(screen.getAllByRole('button', { name: '讨论' }).at(-1)!);
    await userEvent.type(await screen.findByLabelText('Idea 讨论输入'), '预算委员会行业样本已出现三次明确需求');
    await userEvent.click(await screen.findByRole('button', { name: '发送 Idea 讨论' }));

    const messageGroup = await screen.findByRole('group', {
      name: `讨论消息：[Idea:${idea.id}] 预算委员会行业样本已出现三次明确需求`,
    });
    await userEvent.click(within(messageGroup).getByRole('button', { name: '提取为证据' }));
    await userEvent.click(within(messageGroup).getByRole('button', { name: '提取为假设' }));
    await userEvent.click(within(messageGroup).getByRole('button', { name: '提取为反证' }));
    await userEvent.click(within(messageGroup).getByRole('button', { name: '提取为风险' }));

    await waitFor(() => {
      expect(within(messageGroup).getByRole('button', { name: '已提取证据' }).hasAttribute('disabled')).toBe(true);
      expect(within(messageGroup).getByRole('button', { name: '已提取假设' }).hasAttribute('disabled')).toBe(true);
      expect(within(messageGroup).getByRole('button', { name: '已提取反证' }).hasAttribute('disabled')).toBe(true);
      expect(within(messageGroup).getByRole('button', { name: '已提取风险' }).hasAttribute('disabled')).toBe(true);
    });

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action: string; targetId: string }>;
        ideas?: Array<{
          id: string;
          assumptions: Array<{ label: string; status: string }>;
          counterEvidence?: Array<{ label: string; sourceMessageId?: string; strength: number }>;
          evidence: Array<{ label: string; strength: number }>;
          risks: string[];
        }>;
      };
      const savedIdea = saved.ideas?.find((item) => item.id === idea.id);
      expect(savedIdea?.evidence).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: '预算委员会行业样本已出现三次明确需求',
            strength: 0.68,
          }),
        ]),
      );
      expect(savedIdea?.assumptions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: '预算委员会行业样本已出现三次明确需求',
            status: 'unverified',
          }),
        ]),
      );
      expect(savedIdea?.counterEvidence).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: '预算委员会行业样本已出现三次明确需求',
            strength: 0.64,
          }),
        ]),
      );
      expect(savedIdea?.risks).toEqual(
        expect.arrayContaining([
          '风险：预算委员会行业样本已出现三次明确需求',
        ]),
      );
      expect(savedIdea?.risks).not.toContain('反证：预算委员会行业样本已出现三次明确需求');
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'idea.discussion_extracted',
            targetId: idea.id,
          }),
        ]),
      );
    });

    await userEvent.click(await screen.findByRole('button', { name: '证据' }));
    const signalSummary = await screen.findByRole('group', { name: 'Idea 证据信号分组' });
    expect(within(signalSummary).getByRole('heading', { name: '支持证据' })).toBeTruthy();
    expect(within(signalSummary).getAllByText('预算委员会行业样本已出现三次明确需求').length).toBeGreaterThanOrEqual(2);
    expect(within(signalSummary).getByRole('heading', { name: '反证' })).toBeTruthy();
    expect(within(signalSummary).getByText(/来自讨论消息/)).toBeTruthy();
    expect(within(signalSummary).getByRole('heading', { name: '风险' })).toBeTruthy();
    expect(within(signalSummary).getByText('风险：预算委员会行业样本已出现三次明确需求')).toBeTruthy();

    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    const validationSections = await screen.findByRole('group', { name: '验证档案分区' });
    expect(within(validationSections).getByRole('heading', { name: '反证' })).toBeTruthy();
    expect(within(validationSections).getByText('预算委员会行业样本已出现三次明确需求')).toBeTruthy();
    expect(within(validationSections).getByRole('heading', { name: '风险' })).toBeTruthy();
    expect(within(validationSections).getByText('风险：预算委员会行业样本已出现三次明确需求')).toBeTruthy();
    expect(consoleErrors.messages().filter((message) => message.includes('Encountered two children with the same key'))).toEqual([]);
  });
});
