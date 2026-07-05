import { describe, expect, it } from 'vitest';
import {
  CHANNEL_CANVAS_HANDOFF_TARGET_SYSTEM,
  buildChannelCanvasHandoffConnectorRequest,
  buildChannelCanvasProposedOpportunity,
  formatChannelCanvasHandoffReceiptSummary,
  formatChannelCanvasOpportunityReceiptSummary,
} from './channelCanvasActionPacketDownstream';
import { buildProjectManagementConnectorJob } from './projectManagementConnectors';

const baseInput = {
  agentLabel: '架构师 Agent',
  agentRef: 'agent:document-agent-architect',
  canvasId: 'canvas-idea',
  canvasTitle: 'Idea 验证文档',
  channelId: 'channel-sales',
  messageId: 'document-discussion-canvas-idea-42-agent-architect-0',
  summary: '把当前风险拆成后续动作并准备跨系统协作',
};

describe('buildChannelCanvasHandoffConnectorRequest', () => {
  it('builds a queueable ready connector request with agent source refs', () => {
    const request = buildChannelCanvasHandoffConnectorRequest(baseInput);

    expect(request.targetSystem).toBe(CHANNEL_CANVAS_HANDOFF_TARGET_SYSTEM);
    expect(request.method).toBe('POST');
    expect(request.body.status).toBe('ready');
    expect(request.body.items).toHaveLength(1);
    expect(request.body.items[0].fields.sourceRefs).toEqual([
      'agent:document-agent-architect',
      'canvas:canvas-idea',
    ]);
    expect(request.idempotencyKey).toContain('canvas-idea');
  });

  it('produces a deterministic job id per discussion message', () => {
    const request = buildChannelCanvasHandoffConnectorRequest(baseInput);
    const job = buildProjectManagementConnectorJob(request);

    expect(job.status).toBe('queued');
    expect(job.id).toBe(`connector-job-${request.id}`);
    // 同一消息重复构造 → 同一 job id（幂等）
    const again = buildProjectManagementConnectorJob(buildChannelCanvasHandoffConnectorRequest(baseInput));
    expect(again.id).toBe(job.id);
  });

  it('falls back to a default agent source ref when none provided', () => {
    const request = buildChannelCanvasHandoffConnectorRequest({ ...baseInput, agentRef: undefined });
    expect(request.body.items[0].fields.sourceRefs).toEqual(['agent:signalhub', 'canvas:canvas-idea']);
  });
});

describe('buildChannelCanvasProposedOpportunity', () => {
  it('builds an emerging opportunity with agent evidence markers', () => {
    const opportunity = buildChannelCanvasProposedOpportunity({
      ...baseInput,
      now: '2026-07-05T00:00:00.000Z',
    });

    expect(opportunity.id).toBe('opp-canvas-canvas-idea-document-discussion-canvas-idea-42-agent-architect-0');
    expect(opportunity.status).toBe('emerging');
    expect(opportunity.title).toBe('Idea 验证文档 · 架构师 Agent 机会提案');
    expect(opportunity.channelIds).toEqual(['channel-sales']);
    expect(opportunity.evidenceRefs).toEqual(['agent:document-agent-architect', 'canvas:canvas-idea']);
    expect(opportunity.sourceRefs[0]).toMatchObject({ type: 'manual', id: 'canvas-idea' });
    expect(opportunity.createdAt).toBe('2026-07-05T00:00:00.000Z');
  });
});

describe('receipt summaries', () => {
  it('formats handoff and opportunity receipts', () => {
    expect(formatChannelCanvasHandoffReceiptSummary('connector-job-x')).toBe(
      '已提交交接 · job connector-job-x · 待执行系统回执',
    );
    expect(formatChannelCanvasOpportunityReceiptSummary('机会 X')).toBe('已提议机会：机会 X');
  });
});
