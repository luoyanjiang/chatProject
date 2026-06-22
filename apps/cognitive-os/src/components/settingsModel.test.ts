import { describe, expect, it } from 'vitest';

import type { AuditEvent } from '../domain/types';
import { filterAuditEventsForExport } from './settingsModel';

describe('filterAuditEventsForExport', () => {
  it('narrows audit export results to a specific audit event id', () => {
    const events: AuditEvent[] = [
      {
        id: 'audit-fanout-jira-failed',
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
      {
        id: 'audit-fanout-jira-older-failed',
        action: 'knowledge.callback_fanout_failed',
        actor: 'SignalHub',
        createdAt: '2026-05-21T12:31:00.000Z',
        metadata: {
          fanoutTarget: 'jira',
        },
        summary: 'Older Jira fan-out failed.',
        targetId: 'callback-ontology-2',
        targetType: 'KnowledgeInteractionRecord',
      },
    ];

    expect(
      filterAuditEventsForExport(events, {
        auditEventId: 'audit-fanout-jira-failed',
        integration: 'jira_fanout',
      }),
    ).toEqual([events[0]]);
  });
});
