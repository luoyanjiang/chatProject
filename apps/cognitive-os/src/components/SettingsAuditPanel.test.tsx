// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuditEvent } from '../domain/types';
import { SettingsAuditExportPanel } from './SettingsAuditPanel';

describe('SettingsAuditExportPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('exports AI search answer audit rows through a dedicated shortcut', async () => {
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-search-answer-renewal-risk',
        action: 'search.answer_generated',
        actor: 'member-sales-owner',
        createdAt: '2026-05-21T12:29:00.000Z',
        metadata: {
          filteredCandidateCount: 2,
          permissionTraceAvailable: true,
          query: 'renewal risk',
        },
        summary: 'member-sales-owner 生成搜索回答：renewal risk',
        targetId: 'search-answer:renewal-risk',
        targetType: 'SignalHubSearchAnswer',
      },
    ];
    const onAuditExport = vi.fn();

    render(
      <SettingsAuditExportPanel
        apiMode={{ mode: 'local', workspaceId: 'default' }}
        auditEvents={auditEvents}
        onAuditExport={onAuditExport}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '导出 AI 搜索回答审计' }));

    expect(onAuditExport).toHaveBeenCalledWith({
      action: 'search.answer_generated',
      targetType: 'SignalHubSearchAnswer',
    });
  });
});
