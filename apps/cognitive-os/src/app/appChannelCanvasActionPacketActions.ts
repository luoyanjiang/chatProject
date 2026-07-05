import type { Dispatch, SetStateAction } from 'react';

import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';
import {
  persistConnectorJobQueueResources,
  type BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import {
  buildChannelCanvasHandoffConnectorRequest,
  buildChannelCanvasProposedOpportunity,
  formatChannelCanvasHandoffReceiptSummary,
  formatChannelCanvasOpportunityReceiptSummary,
} from '../domain/channelCanvasActionPacketDownstream';
import { buildProjectManagementConnectorJob } from '../domain/projectManagementConnectors';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  Opportunity,
} from '../domain/types';
import type {
  ChannelCanvasActionPacketDownstreamInput,
  ChannelCanvasActionPacketDownstreamResult,
} from '../components/channelWorkArtifactTypes';

interface CreateChannelCanvasActionPacketActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  channelActor?: ChannelMember;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannel: Channel;
  setOpportunityRows: Dispatch<SetStateAction<Opportunity[]>>;
}

/**
 * 行动包三类意图动作接真实下游（P5-5）的 app 层执行器：
 * - handoff_deliveryhub → connector job 队列（`connector_requests` + `connector_jobs` 落库，审计 `connector.job_queued`）
 * - propose_opportunity → `opportunities` 表（setState + upsert 落库，审计 `opportunity.proposed`）
 *
 * query_ontocore 为只读，在 hook 内经 P5-3 resolve 端点直接完成，不经此执行器。
 * 只接线：复用既有 connector job 构造/落库 + opportunity 表；未部署（mock 模式）由
 * persistBackendResourceMutation 优雅降级（本地 setState 生效，backend 落库跳过），不阻塞确认流。
 */
export function createChannelCanvasActionPacketActions({
  addAuditEvent,
  channelActor,
  persistBackendResourceMutation,
  selectedChannel,
  setOpportunityRows,
}: CreateChannelCanvasActionPacketActionsOptions) {
  const actorLabel = channelActor?.name ?? channelActor?.id ?? 'SignalHub User';

  const persistAuditEvent = (event: AuditEvent) => {
    addAuditEvent(event, { openPanel: false });
    persistBackendResourceMutation((api) => api.upsertResource<AuditEvent>('audit_events', event, event.id), {
      operation: event.action,
      resourceId: event.id,
      resourceTable: 'audit_events',
    });
  };

  const executeHandoff = (
    input: ChannelCanvasActionPacketDownstreamInput,
  ): ChannelCanvasActionPacketDownstreamResult => {
    const request = buildChannelCanvasHandoffConnectorRequest({
      agentLabel: input.agentLabel,
      agentRef: input.agentRef,
      canvasId: input.canvasId,
      canvasTitle: input.canvasTitle,
      channelId: selectedChannel.id,
      messageId: input.messageId,
      summary: input.summary,
    });
    const job = buildProjectManagementConnectorJob(request);

    persistBackendResourceMutation((api) => persistConnectorJobQueueResources(api, { job, request }), {
      operation: 'connector.job_queued',
      resourceId: job.id,
      resourceTable: 'connector_requests/connector_jobs',
    });

    persistAuditEvent({
      action: 'connector.job_queued',
      actor: actorLabel,
      createdAt: input.executedAt,
      id: `audit-connector-job-queued-${job.id}`,
      metadata: {
        agentLabel: input.agentLabel,
        canvasId: input.canvasId,
        channelId: selectedChannel.id,
        jobId: job.id,
        requestId: request.id,
        targetSystem: request.targetSystem,
      },
      summary: `${actorLabel} 提交 ${input.agentLabel} 交接作业入队：${input.canvasTitle}`,
      targetId: job.id,
      targetType: 'ProjectManagementConnectorJob',
    });

    return {
      receiptId: job.id,
      summary: formatChannelCanvasHandoffReceiptSummary(job.id),
    };
  };

  const executeProposeOpportunity = (
    input: ChannelCanvasActionPacketDownstreamInput,
  ): ChannelCanvasActionPacketDownstreamResult => {
    const opportunity = buildChannelCanvasProposedOpportunity({
      agentLabel: input.agentLabel,
      agentRef: input.agentRef,
      canvasId: input.canvasId,
      canvasTitle: input.canvasTitle,
      channelId: selectedChannel.id,
      messageId: input.messageId,
      now: input.executedAt,
      summary: input.summary,
    });

    setOpportunityRows((current) =>
      current.some((item) => item.id === opportunity.id) ? current : [opportunity, ...current],
    );
    persistBackendResourceMutation(
      (api) => api.upsertResource<Opportunity>('opportunities', opportunity, opportunity.id),
      {
        operation: 'opportunity.proposed',
        resourceId: opportunity.id,
        resourceTable: 'opportunities',
      },
    );

    persistAuditEvent({
      action: 'opportunity.proposed',
      actor: actorLabel,
      createdAt: input.executedAt,
      id: `audit-opportunity-proposed-${opportunity.id}`,
      metadata: {
        agentLabel: input.agentLabel,
        canvasId: input.canvasId,
        channelId: selectedChannel.id,
      },
      summary: `${actorLabel} 确认 ${input.agentLabel} 机会提案：${opportunity.title}`,
      targetId: opportunity.id,
      targetType: 'Opportunity',
    });

    return {
      receiptId: opportunity.id,
      summary: formatChannelCanvasOpportunityReceiptSummary(opportunity.title),
    };
  };

  /**
   * 执行行动包写入类下游意图动作（handoff / opportunity）；只读查询与新建 List 条目不经此执行器，
   * 未识别的 kind 返回 undefined（hook 据此降级为意图占位回执，不阻塞确认）。
   */
  const handleExecuteChannelCanvasActionPacketDownstream = (
    input: ChannelCanvasActionPacketDownstreamInput,
  ): ChannelCanvasActionPacketDownstreamResult | undefined => {
    switch (input.kind) {
      case 'handoff_deliveryhub':
        return executeHandoff(input);
      case 'propose_opportunity':
        return executeProposeOpportunity(input);
      default:
        return undefined;
    }
  };

  return { handleExecuteChannelCanvasActionPacketDownstream };
}
