// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ChannelCanvasCollaborationPanel,
  ChannelCanvasCollaborationVersionsPanel,
} from './ChannelCanvasCollaborationPanel';
import type { ChannelCanvasVersionSnapshot } from './channelCanvasVersionModel';

const badges = { comments: 2, evidence: 5, versions: 1 };

const renderPanel = (
  handlers: Partial<{ onClose: () => void; onSelectTab: (tab: string) => void }> = {},
  activeTab: 'agent' | 'comments' | 'evidence' | 'versions' = 'comments',
) =>
  render(
    <ChannelCanvasCollaborationPanel
      activeTab={activeTab}
      badges={badges}
      onClose={handlers.onClose ?? vi.fn()}
      onSelectTab={handlers.onSelectTab ?? vi.fn()}
    >
      <p>协作内容</p>
    </ChannelCanvasCollaborationPanel>,
  );

describe('ChannelCanvasCollaborationPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the four exclusive tabs with count badges and the active tab content', () => {
    renderPanel();

    const panel = screen.getByRole('complementary', { name: '文档协作栏' });
    const tabList = within(panel).getByRole('tablist', { name: '文档协作栏模式' });
    expect(within(tabList).getByRole('tab', { name: /评论\s*2/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(tabList).getByRole('tab', { name: /证据\s*5/ }).getAttribute('aria-selected')).toBe('false');
    expect(within(tabList).getByRole('tab', { name: /版本\s*1/ }).getAttribute('aria-selected')).toBe('false');
    expect(within(tabList).getByRole('tab', { name: 'Agent' }).getAttribute('aria-selected')).toBe('false');
    expect(within(panel).getByText('协作内容')).toBeTruthy();
  });

  it('selects a different tab and closes from the header button', async () => {
    const onClose = vi.fn();
    const onSelectTab = vi.fn();
    renderPanel({ onClose, onSelectTab }, 'evidence');

    const panel = screen.getByRole('complementary', { name: '文档协作栏' });
    await userEvent.click(within(panel).getByRole('tab', { name: /版本\s*1/ }));
    expect(onSelectTab).toHaveBeenCalledWith('versions');

    await userEvent.click(within(panel).getByRole('button', { name: '收起文档协作栏' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape only when focus is outside inputs and contentEditable', () => {
    const onClose = vi.fn();
    renderPanel({ onClose });

    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.appendChild(editable);
    fireEvent.keyDown(editable, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    editable.remove();

    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    input.remove();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('ChannelCanvasCollaborationVersionsPanel', () => {
  afterEach(() => {
    cleanup();
  });

  const versions: ChannelCanvasVersionSnapshot[] = [
    {
      blocks: [{ body: '旧结论', kind: 'note', order: 1, title: '验证假设' }],
      createdAt: '2026-06-01T08:00:00.000Z',
      id: 'version-1',
      label: '版本 1',
      title: 'Idea 验证文档',
    },
  ];
  const currentVersion: ChannelCanvasVersionSnapshot = {
    blocks: [{ body: '新结论', kind: 'note', order: 1, title: '验证假设' }],
    createdAt: '2026-06-02T08:00:00.000Z',
    id: 'current-version',
    label: '当前版本',
    title: 'Idea 验证文档',
  };

  it('lists versions with a block-level diff against the current version and restores', async () => {
    const onRestoreVersion = vi.fn();
    const onSelectVersion = vi.fn();
    render(
      <ChannelCanvasCollaborationVersionsPanel
        activeCanvasTitle="Idea 验证文档"
        currentVersion={currentVersion}
        selectedVersion={versions[0]}
        versions={versions}
        onOpenVersionHistoryDialog={vi.fn()}
        onRestoreVersion={onRestoreVersion}
        onSaveCurrentVersion={vi.fn()}
        onSelectVersion={onSelectVersion}
      />,
    );

    const panel = screen.getByRole('region', { name: 'Idea 验证文档 版本历史' });
    expect(within(panel).getByText('1 个历史版本')).toBeTruthy();

    await userEvent.click(within(panel).getByRole('button', { name: '查看版本：版本 1' }));
    expect(onSelectVersion).toHaveBeenCalledWith('version-1');

    const diffRegion = within(panel).getByRole('region', { name: '版本 1 与当前版本逐块对比' });
    expect(within(diffRegion).getByText('验证假设')).toBeTruthy();
    expect(diffRegion.querySelector('.slack-canvas-version-diff-modified')?.textContent).toContain('旧结论');

    await userEvent.click(within(panel).getByRole('button', { name: '恢复此版本：版本 1' }));
    expect(onRestoreVersion).toHaveBeenCalledWith(versions[0]);
  });

  it('offers save-version and the full-width dialog compare as a secondary entry', async () => {
    const onOpenVersionHistoryDialog = vi.fn();
    const onSaveCurrentVersion = vi.fn();
    render(
      <ChannelCanvasCollaborationVersionsPanel
        activeCanvasTitle="Idea 验证文档"
        currentVersion={currentVersion}
        selectedVersion={versions[0]}
        versions={versions}
        onOpenVersionHistoryDialog={onOpenVersionHistoryDialog}
        onRestoreVersion={vi.fn()}
        onSaveCurrentVersion={onSaveCurrentVersion}
        onSelectVersion={vi.fn()}
      />,
    );

    const panel = screen.getByRole('region', { name: 'Idea 验证文档 版本历史' });
    await userEvent.click(within(panel).getByRole('button', { name: '保存当前版本' }));
    expect(onSaveCurrentVersion).toHaveBeenCalledTimes(1);

    await userEvent.click(within(panel).getByRole('button', { name: '在对话框中对比' }));
    expect(onOpenVersionHistoryDialog).toHaveBeenCalledTimes(1);
  });

  it('shows the empty guidance before the first snapshot exists', () => {
    render(
      <ChannelCanvasCollaborationVersionsPanel
        activeCanvasTitle="Idea 验证文档"
        currentVersion={currentVersion}
        selectedVersion={undefined}
        versions={[]}
        onOpenVersionHistoryDialog={vi.fn()}
        onRestoreVersion={vi.fn()}
        onSaveCurrentVersion={vi.fn()}
        onSelectVersion={vi.fn()}
      />,
    );

    expect(screen.getByText('暂无历史版本。先保存当前版本，后续修改后即可对比和恢复。')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '在对话框中对比' })).toBeNull();
  });
});
