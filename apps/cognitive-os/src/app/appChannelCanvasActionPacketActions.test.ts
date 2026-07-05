import { describe, expect, it, vi } from 'vitest';
import { createChannelCanvasActionPacketActions } from './appChannelCanvasActionPacketActions';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { AuditEvent, Channel, ChannelMember, Opportunity } from '../domain/types';
import type { ChannelCanvasActionPacketDownstreamInput } from '../components/channelWorkArtifactTypes';

const selectedChannel = { id: 'channel-sales', name: '销售频道' } as unknown as Channel;
const channelActor = { id: 'member-1', name: '张三', kind: 'human' } as unknown as ChannelMember;

const baseInput = (
  overrides: Partial<ChannelCanvasActionPacketDownstreamInput> = {},
): ChannelCanvasActionPacketDownstreamInput => ({
  agentLabel: '架构师 Agent',
  agentRef: 'agent:document-agent-architect',
  canvasId: 'canvas-idea',
  canvasTitle: 'Idea 验证文档',
  executedAt: '2026-07-05T00:00:00.000Z',
  kind: 'propose_opportunity',
  messageId: 'msg-1',
  summary: '把当前风险拆成后续动作',
  ...overrides,
});

function setup() {
  const auditEvents: AuditEvent[] = [];
  const upserts: Array<{ table: string; row: unknown; id?: string }> = [];
  const opportunityUpdates: Opportunity[][] = [];
  const pending: Array<Promise<unknown>> = [];

  const fakeApi = {
    upsertResource: vi.fn(async (table: string, row: unknown, id?: string) => {
      upserts.push({ table, row, id });
      return row;
    }),
  } as unknown as BackendResourceMutationApi;

  const actions = createChannelCanvasActionPacketActions({
    addAuditEvent: (event) => auditEvents.push(event),
    channelActor,
    persistBackendResourceMutation: (mutation) => {
      pending.push(mutation(fakeApi));
    },
    selectedChannel,
    setOpportunityRows: (updater) => {
      const next = (updater as (current: Opportunity[]) => Opportunity[])([]);
      opportunityUpdates.push(next);
    },
  });

  const flush = () => Promise.all(pending);

  return { actions, auditEvents, upserts, opportunityUpdates, flush };
}

describe('createChannelCanvasActionPacketActions', () => {
  it('queues a connector job for handoff with a pending receipt and connector.job_queued audit', async () => {
    const { actions, auditEvents, upserts, flush } = setup();

    const result = actions.handleExecuteChannelCanvasActionPacketDownstream(
      baseInput({ kind: 'handoff_deliveryhub' }),
    );
    await flush();

    expect(result?.receiptId).toContain('connector-job-');
    expect(result?.summary).toContain('待执行系统回执');
    // 落库 connector_requests + connector_jobs + audit_events
    expect(upserts.map((entry) => entry.table)).toEqual(
      expect.arrayContaining(['connector_requests', 'connector_jobs', 'audit_events']),
    );
    const audit = auditEvents.find((event) => event.action === 'connector.job_queued');
    expect(audit).toBeTruthy();
    expect(audit?.targetType).toBe('ProjectManagementConnectorJob');
  });

  it('proposes an opportunity with agent markers and opportunity.proposed audit', async () => {
    const { actions, auditEvents, upserts, opportunityUpdates, flush } = setup();

    const result = actions.handleExecuteChannelCanvasActionPacketDownstream(
      baseInput({ kind: 'propose_opportunity' }),
    );
    await flush();

    expect(result?.receiptId).toBe('opp-canvas-canvas-idea-msg-1');
    expect(result?.summary).toBe('已提议机会：Idea 验证文档 · 架构师 Agent 机会提案');

    const proposed = opportunityUpdates[0]?.[0];
    expect(proposed?.id).toBe('opp-canvas-canvas-idea-msg-1');
    expect(proposed?.evidenceRefs).toEqual(['agent:document-agent-architect', 'canvas:canvas-idea']);
    expect(upserts.some((entry) => entry.table === 'opportunities')).toBe(true);
    expect(auditEvents.some((event) => event.action === 'opportunity.proposed')).toBe(true);
  });

  it('returns undefined for read-only / non-write kinds (hook handles those)', () => {
    const { actions } = setup();
    expect(actions.handleExecuteChannelCanvasActionPacketDownstream(baseInput({ kind: 'query_ontocore' }))).toBeUndefined();
    expect(actions.handleExecuteChannelCanvasActionPacketDownstream(baseInput({ kind: 'create_list_item' }))).toBeUndefined();
  });
});
