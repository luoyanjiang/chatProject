// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { buildWorkerOperationsOverview } from '../domain/workerOperations';
import { GovernanceAuditTracePanel } from './GovernanceAuditTracePanel';

describe('GovernanceAuditTracePanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('surfaces permission-filtered AI search answer audit traces for operators', () => {
    const operationsOverview = buildWorkerOperationsOverview({
      auditEvents: [
        {
          id: 'audit-search-answer-renewal-risk',
          action: 'search.answer_generated',
          actor: 'member-sales-owner',
          createdAt: '2026-05-21T12:29:00.000Z',
          metadata: {
            filteredCandidateCount: 2,
            filteredPermissionScope: ['channel:channel-private-margin'],
            permissionTraceAvailable: true,
            query: 'renewal risk',
            selectedCitationCount: 3,
            visibleCandidateCount: 4,
            visiblePermissionScope: ['channel:channel-sales'],
          },
          sourceRefs: ['search-query:renewal risk', 'channel:channel-sales', 'channel:channel-private-margin'],
          summary: 'member-sales-owner 生成搜索回答：renewal risk',
          targetId: 'search-answer:renewal-risk',
          targetType: 'SignalHubSearchAnswer',
        },
      ],
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:30:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    render(<GovernanceAuditTracePanel operationsOverview={operationsOverview} />);

    const panel = screen.getByRole('region', { name: '治理与审计追踪' });
    const searchAnswerRegion = within(panel).getByRole('region', { name: 'AI 搜索回答审计' });

    expect(within(searchAnswerRegion).getByText('AI 搜索回答')).toBeTruthy();
    expect(within(searchAnswerRegion).getByText('1')).toBeTruthy();
    expect(within(searchAnswerRegion).getByText('权限过滤候选')).toBeTruthy();
    expect(within(searchAnswerRegion).getByText('2')).toBeTruthy();
    expect(within(searchAnswerRegion).getByText('renewal risk')).toBeTruthy();
    expect(within(searchAnswerRegion).getByText('channel:channel-private-margin')).toBeTruthy();
  });
});
