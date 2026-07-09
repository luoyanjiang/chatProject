/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialAppOfflineSyncState } from '../domain/appOfflineSyncModel';
import { ChannelCanvasOfflineBanner } from './ChannelCanvasOfflineBanner';

describe('ChannelCanvasOfflineBanner', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders nothing while online', () => {
    const { container } = render(<ChannelCanvasOfflineBanner state={initialAppOfflineSyncState} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows the amber offline notice with the pending sync count and a manual retry', async () => {
    const onRetrySync = vi.fn();
    render(
      <ChannelCanvasOfflineBanner
        onRetrySync={onRetrySync}
        state={{ lastSyncedCount: 0, pendingMutationCount: 3, phase: 'offline' }}
      />,
    );

    const banner = screen.getByRole('status', { name: '文档离线同步状态' });
    expect(banner.className).toContain('tone-offline');
    expect(
      screen.getByText('已离线 · 更改持续保存在本地快照，不会丢失；恢复联网后自动同步'),
    ).toBeTruthy();
    expect(screen.getByText('待同步 3 项')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '立即同步' }));
    expect(onRetrySync).toHaveBeenCalledTimes(1);
  });

  it('shows the transient synced receipt after a successful replay', () => {
    render(
      <ChannelCanvasOfflineBanner
        state={{ lastSyncedCount: 2, pendingMutationCount: 0, phase: 'synced' }}
      />,
    );

    const banner = screen.getByRole('status', { name: '文档离线同步状态' });
    expect(banner.className).toContain('tone-synced');
    expect(screen.getByText('已恢复联网 · 离线更改已全部同步')).toBeTruthy();
    expect(screen.getByText('已同步 2 项')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '立即同步' })).toBeNull();
  });
});
