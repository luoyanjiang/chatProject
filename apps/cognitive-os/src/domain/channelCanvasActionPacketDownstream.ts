import type {
  Opportunity,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from './types';

/**
 * 行动包三类意图动作接真实下游的纯构造器（P5-5）：从文档讨论行动包上下文构造
 * connector job 交接请求 / opportunity 机会提案，并给出回执摘要文案。
 *
 * 只接线：不改 connector adapter / opportunity 表结构 / ontocore 出站契约。副作用（落库、
 * 审计、setState）由 app 层执行，本模块只产纯数据结构，便于单测与降级判断。
 */

/** 文档交接默认走通用 connector（无需为每个目标系统单独配置即可入队，未部署时降级不阻塞）。 */
export const CHANNEL_CANVAS_HANDOFF_TARGET_SYSTEM: ProjectManagementTargetSystem = 'generic';

export interface ChannelCanvasHandoffConnectorRequestInput {
  agentLabel: string;
  agentRef?: string;
  canvasId: string;
  canvasTitle: string;
  channelId: string;
  messageId: string;
  summary: string;
}

export interface ChannelCanvasProposedOpportunityInput {
  agentLabel: string;
  agentRef?: string;
  canvasId: string;
  canvasTitle: string;
  channelId: string;
  messageId: string;
  now: string;
  summary: string;
}

const compactExternalKey = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'CANVAS';

/** Agent 提议产物的来源标记：`agent:` 标记 AI 提议，`canvas:` 回溯来源文档。 */
export const buildChannelCanvasAgentSourceRefs = (canvasId: string, agentRef?: string): string[] => [
  agentRef ?? 'agent:signalhub',
  `canvas:${canvasId}`,
];

/**
 * 从行动包上下文构造项目管理 connector 交接请求（body=ready 的 adapter payload，可直接入队）。
 * 回执 externalProjectId 由 worker 执行后回填，未回填前回执标 pending。
 */
export function buildChannelCanvasHandoffConnectorRequest({
  agentLabel,
  agentRef,
  canvasId,
  canvasTitle,
  channelId,
  messageId,
  summary,
}: ChannelCanvasHandoffConnectorRequestInput): ProjectManagementConnectorRequest {
  const adapterPayloadId = `canvas-handoff-${canvasId}-${messageId}`;
  const sourceHandoffId = `canvas-${canvasId}`;
  const targetSystem = CHANNEL_CANVAS_HANDOFF_TARGET_SYSTEM;
  const sourceRefs = buildChannelCanvasAgentSourceRefs(canvasId, agentRef);
  const traceability = {
    projectPackageId: sourceHandoffId,
    pipelineId: adapterPayloadId,
    evidenceRefs: sourceRefs,
    assumptionIds: [],
    riskIds: [],
    knowledgeIds: [],
  };

  return {
    id: `connector-request-${adapterPayloadId}`,
    adapterPayloadId,
    sourceHandoffId,
    targetSystem,
    idempotencyKey: `canvas-handoff:${targetSystem}:${canvasId}:${messageId}`,
    method: 'POST',
    endpoint: `/connectors/${targetSystem}/projects`,
    attempt: 1,
    body: {
      id: adapterPayloadId,
      sourceHandoffId,
      targetSystem,
      displayName: '通用交接',
      status: 'ready',
      project: {
        key: `CANVAS-${compactExternalKey(canvasId)}`,
        name: `${canvasTitle} 交接`,
        description: summary,
        fields: {
          sourceSystem: 'SignalHub',
          channelId,
          agentLabel,
        },
      },
      items: [
        {
          externalKey: `canvas-handoff-item-${messageId}`,
          title: `${agentLabel} 交接：${canvasTitle}`,
          body: summary,
          status: 'todo',
          labels: ['ai-handoff', 'signalhub'],
          fields: {
            sourceCanvasId: canvasId,
            sourceRefs,
          },
          traceability,
        },
      ],
      stageGates: [],
      documents: [],
    },
  };
}

/**
 * 从行动包上下文构造机会提案（AI 提议，带 `agent:` 来源标记，落 emerging 状态待人工进入机会流程）。
 */
export function buildChannelCanvasProposedOpportunity({
  agentLabel,
  agentRef,
  canvasId,
  canvasTitle,
  channelId,
  messageId,
  now,
  summary,
}: ChannelCanvasProposedOpportunityInput): Opportunity {
  const title = `${canvasTitle} · ${agentLabel} 机会提案`;

  return {
    id: `opp-canvas-${canvasId}-${messageId}`,
    title,
    summary,
    status: 'emerging',
    channelIds: [channelId],
    signalIds: [],
    sourceRefs: [
      {
        type: 'manual',
        id: canvasId,
        label: agentLabel,
      },
    ],
    evidenceRefs: buildChannelCanvasAgentSourceRefs(canvasId, agentRef),
    ontologyRefs: [],
    relatedIdeaIds: [],
    hypothesisIds: [],
    knowledgeInteractionIds: [],
    heatScore: 0.6,
    evidenceStrength: 0.5,
    knowledgeSupport: 0,
    businessImpact: 0.5,
    riskLevel: 'L1',
    createdAt: now,
    updatedAt: now,
  };
}

/** 交接回执摘要：job 已入队，等待执行系统回执（externalProjectId 未回填前标 pending）。 */
export const formatChannelCanvasHandoffReceiptSummary = (jobId: string) =>
  `已提交交接 · job ${jobId} · 待执行系统回执`;

/** 机会提案回执摘要。 */
export const formatChannelCanvasOpportunityReceiptSummary = (title: string) => `已提议机会：${title}`;
