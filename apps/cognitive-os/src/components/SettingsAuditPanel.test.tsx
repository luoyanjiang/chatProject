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

  it('filters and exports NexaOS integration audit scopes', async () => {
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-agenthub-hitl-export',
        action: 'agent.human_input_submitted',
        actor: 'member-sales-owner',
        createdAt: '2026-05-21T12:32:00.000Z',
        metadata: {
          sourceRefs: ['agenthub-execution:exec-agenthub-hitl'],
        },
        sourceRefs: ['agenthub-execution:exec-agenthub-hitl'],
        summary: 'AgentHub HITL submitted.',
        targetId: 'exec-agenthub-hitl',
        targetType: 'AgentInvocation',
      },
      {
        id: 'audit-slack-fanout-export',
        action: 'knowledge.callback_fanout_succeeded',
        actor: 'SignalHub',
        createdAt: '2026-05-21T12:31:00.000Z',
        metadata: {
          fanoutTarget: 'slack',
        },
        summary: 'Slack fan-out succeeded.',
        targetId: 'callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        id: 'audit-jira-fanout-export',
        action: 'knowledge.callback_fanout_failed',
        actor: 'SignalHub',
        createdAt: '2026-05-21T12:30:00.000Z',
        metadata: {
          fanoutTarget: 'jira',
        },
        summary: 'Jira fan-out failed.',
        targetId: 'callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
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

    await userEvent.selectOptions(screen.getByLabelText('NexaOS 集成筛选'), 'jira_fanout');

    expect(screen.getByText('匹配事件')).toBeTruthy();
    expect(screen.getByText('1 条')).toBeTruthy();
    expect(screen.getByText('Jira fan-out failed.')).toBeTruthy();
    expect(screen.queryByText('Slack fan-out succeeded.')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '导出审计 JSON' }));
    await userEvent.click(screen.getByRole('button', { name: '导出 AgentHub 审计' }));

    expect(onAuditExport).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        integration: 'jira_fanout',
      }),
    );
    expect(onAuditExport).toHaveBeenNthCalledWith(2, {
      integration: 'agenthub',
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
