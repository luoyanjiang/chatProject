// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { AgentRuntimeRun, AuditEvent } from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import { buildWorkerOperationsOverview } from '../domain/workerOperations';
import { WorkerOperationsOverviewPanel } from './WorkerOperationsOverviewPanel';

describe('WorkerOperationsOverviewPanel', () => {
  it('surfaces NexaOS integration operations without flattening remediation details', async () => {
    const agentHubOutbox: WorkflowOutboxItem = {
      id: 'outbox-agenthub-dead',
      kind: 'agent_run',
      sourceId: 'agent-run-agenthub-dead',
      sourceType: 'AgentRuntimeRun',
      targetSystem: 'agenthub',
      status: 'dead_letter',
      summary: 'AgentHub execution',
      payload: {},
      idempotencyKey: 'agenthub:dead',
      attempts: 3,
      maxAttempts: 3,
      createdAt: '2026-06-22T09:00:00.000Z',
      updatedAt: '2026-06-22T09:00:00.000Z',
    };
    const agentRuntimeRuns: AgentRuntimeRun[] = [
      {
        id: 'agent-run-agenthub-hitl',
        actor: 'agenthub-agent-default-channel-sales',
        approvalStatus: 'pending',
        channelId: 'channel-sales',
        inputRefs: ['agenthub-execution:exec-hitl'],
        outputRefs: [],
        riskLevel: 'L1',
        startedAt: '2026-06-22T09:10:00.000Z',
        status: 'blocked',
        taskKind: 'discussion_intervention',
      },
    ];
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-knowledge-callback-ontology',
        action: 'knowledge.callback_received',
        actor: 'Knowledge OS',
        createdAt: '2026-06-22T09:01:00.000Z',
        metadata: {
          callbackKind: 'ontologyChangeTaskCreated',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'OntoCore callback received',
        targetId: 'knowledge-interaction-callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        id: 'audit-fanout-jira-failed',
        action: 'knowledge.callback_fanout_failed',
        actor: 'SignalHub',
        createdAt: '2026-06-22T09:01:03.000Z',
        metadata: {
          error: 'Jira fan-out failed with HTTP 400.',
          fanoutTarget: 'jira',
          fanoutStatus: 'failed',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Jira fan-out failed',
        targetId: 'ontology-task-1',
        targetType: 'KnowledgeInteractionRecord',
      },
    ];
    const operationsOverview = buildWorkerOperationsOverview({
      agentRuntimeRuns,
      auditEvents,
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-06-22T09:12:00.000Z',
      workflowOutboxItems: [agentHubOutbox],
      workflowOutboxWorkerRuns: [],
    });

    const onExportNexaosAudit = vi.fn();
    const onOpenNexaosAuditEvent = vi.fn();
    const onReplayWorkflowOutboxItem = vi.fn();

    render(
      <WorkerOperationsOverviewPanel
        apiMode={{ mode: 'local', workspaceId: 'default' }}
        operationsOverview={operationsOverview}
        onExportNexaosAudit={onExportNexaosAudit}
        onOpenNexaosAuditEvent={onOpenNexaosAuditEvent}
        onOpenRemediationTarget={vi.fn()}
        onReplayWorkflowOutboxItem={onReplayWorkflowOutboxItem}
        onRunBackendWorkerCycle={vi.fn()}
      />,
    );

    const integrationSection = screen.getByText('NexaOS 集成运营').closest('details');
    expect(integrationSection).toBeTruthy();
    expect(within(integrationSection as HTMLElement).getByText('3 项需关注')).toBeTruthy();
    expect(within(integrationSection as HTMLElement).getByText('AgentHub 死信')).toBeTruthy();
    expect(within(integrationSection as HTMLElement).getByText('HITL 待确认')).toBeTruthy();
    expect(within(integrationSection as HTMLElement).getByText('Jira fan-out')).toBeTruthy();
    expect(within(integrationSection as HTMLElement).getByText('推荐处置')).toBeTruthy();

    await userEvent.click(within(integrationSection as HTMLElement).getByRole('button', { name: '导出 AgentHub 证据' }));
    await userEvent.click(
      within(integrationSection as HTMLElement).getByRole('button', {
        name: '重放 AgentHub outbox outbox-agenthub-dead',
      }),
    );
    await userEvent.click(
      within(integrationSection as HTMLElement).getByRole('button', {
        name: '定位 Jira fan-out 审计 audit-fanout-jira-failed',
      }),
    );

    expect(onExportNexaosAudit).toHaveBeenCalledWith('agenthub');
    expect(onOpenNexaosAuditEvent).toHaveBeenCalledWith('audit-fanout-jira-failed');
    expect(onReplayWorkflowOutboxItem).toHaveBeenCalledWith(
      'outbox-agenthub-dead',
      'AgentHub integration cause repaired',
    );
  });
});
