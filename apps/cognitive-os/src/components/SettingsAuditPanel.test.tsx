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

  it('filters work artifact governance audit export by export eligibility and legal hold recommendation', async () => {
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-governance-dlp-canvas-secret',
        action: 'channel_artifact.governance_discovery_recorded',
        actor: 'governance-bot',
        channelId: 'channel-sales',
        createdAt: '2026-05-21T12:29:00.000Z',
        metadata: {
          artifactType: 'canvas_block',
          evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
          exportEligibility: 'blocked',
          hook: 'dlp',
          legalHoldRecommended: true,
          policyId: 'credential_secret_reference',
          recommendedAction: 'restrict_export',
          retentionCategory: 'regulated',
          severity: 'restricted',
        },
        summary: '凭证或密钥线索：客户预算系统临时凭证 secret://[redacted]',
        targetId: 'canvas-block-secret',
        targetType: 'ChannelCanvasBlock',
      },
      {
        id: 'audit-governance-discovery-list-link',
        action: 'channel_artifact.governance_discovery_recorded',
        actor: 'governance-bot',
        channelId: 'channel-sales',
        createdAt: '2026-05-21T12:28:00.000Z',
        metadata: {
          artifactType: 'list_item',
          evidencePreview: '外部证据 https://example.com/case',
          exportEligibility: 'eligible',
          hook: 'discovery',
          legalHoldRecommended: true,
          policyId: 'external_evidence_reference',
          recommendedAction: 'preserve_evidence',
          retentionCategory: 'evidence',
          severity: 'info',
        },
        summary: '外部证据引用：外部证据 https://example.com/case',
        targetId: 'list-item-evidence',
        targetType: 'ChannelListItem',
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

    await userEvent.selectOptions(screen.getByLabelText('审计治理范围筛选'), 'work_artifact');
    await userEvent.selectOptions(screen.getByLabelText('治理导出资格筛选'), 'blocked');
    await userEvent.selectOptions(screen.getByLabelText('Legal hold 建议筛选'), 'recommended');

    expect(screen.getByText('匹配事件')).toBeTruthy();
    expect(screen.getByText('1 条')).toBeTruthy();
    expect(screen.getAllByText(/客户预算系统临时凭证/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/外部证据引用/)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '导出审计 JSON' }));

    expect(onAuditExport).toHaveBeenCalledWith(
      expect.objectContaining({
        governance: 'work_artifact',
        governanceExportEligibility: 'blocked',
        governanceLegalHold: 'recommended',
      }),
    );
  });
});
