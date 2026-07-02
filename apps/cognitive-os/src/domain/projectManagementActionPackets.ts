import type { ProjectManagementAgentQueueItem } from './projectManagementAgentQueue';
import type { ProjectManagementLifecycleAttentionItem } from './projectManagementLifecycleProjection';

export type ProjectManagementActionPacketKind =
  | 'priority_parameter_review'
  | 'project_channel_follow_up'
  | 'retrospective_learning_handoff'
  | 'risk_coordination';

export type ProjectManagementActionTarget =
  | 'external_delivery_system'
  | 'ontocore_learning'
  | 'project_channel'
  | 'project_management_committee';

export type ProjectManagementActionRiskLevel = 'high' | 'low' | 'medium';

export interface ProjectManagementActionPacket {
  actorId: string;
  approvalPolicy: string;
  createdAt: string;
  id: string;
  idempotencyKey: string;
  kind: ProjectManagementActionPacketKind;
  projectId: string;
  projectTitle: string;
  requiresApproval: boolean;
  riskLevel: ProjectManagementActionRiskLevel;
  sourceRefs: string[];
  suggestedCommand: {
    payload: Record<string, boolean | number | string | string[]>;
    type: 'channel_message_draft' | 'committee_review' | 'external_sync_request' | 'knowledge_return_request';
  };
  summary: string;
  target: ProjectManagementActionTarget;
  title: string;
}

export interface ProjectManagementActionPacketsResult {
  packets: ProjectManagementActionPacket[];
  summary: {
    byTarget: Record<ProjectManagementActionTarget, number>;
    highRisk: number;
    requiresApproval: number;
    total: number;
  };
}

interface ProjectManagementActionPacketSeed
  extends Omit<ProjectManagementActionPacket, 'createdAt' | 'id' | 'idempotencyKey' | 'sourceRefs'> {
  sourceRefs: string[];
}

const emptyTargetCounts = (): Record<ProjectManagementActionTarget, number> => ({
  external_delivery_system: 0,
  ontocore_learning: 0,
  project_channel: 0,
  project_management_committee: 0,
});

const riskWeight: Record<ProjectManagementActionRiskLevel, number> = {
  high: 3,
  low: 1,
  medium: 2,
};

const kindWeight: Record<ProjectManagementActionPacketKind, number> = {
  risk_coordination: 100,
  priority_parameter_review: 80,
  project_channel_follow_up: 60,
  retrospective_learning_handoff: 40,
};

const sanitizeSourceRefs = (sourceRefs: string[]) =>
  sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://') && !sourceRef.startsWith('credential:'));

const dedupe = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const buildIdempotencyKey = ({
  kind,
  projectId,
  sourceRefs,
}: {
  kind: ProjectManagementActionPacketKind;
  projectId: string;
  sourceRefs: string[];
}) => `project-management-action:${projectId}:${kind}:${sourceRefs.join('|') || 'no-source'}`;

const createPacket = (seed: ProjectManagementActionPacketSeed, now: string): ProjectManagementActionPacket => {
  const sourceRefs = dedupe(sanitizeSourceRefs(seed.sourceRefs));

  return {
    ...seed,
    createdAt: now,
    id: `project-action-${seed.projectId}-${seed.kind}`,
    idempotencyKey: buildIdempotencyKey({
      kind: seed.kind,
      projectId: seed.projectId,
      sourceRefs,
    }),
    sourceRefs,
  };
};

const packetFromAttention = (
  item: ProjectManagementLifecycleAttentionItem,
  actorId: string,
): ProjectManagementActionPacketSeed => {
  if (item.reasonCode === 'tracking_high_risk') {
    return {
      actorId,
      approvalPolicy: 'PMO 和项目管理委员会确认后才能写入项目频道或外部项目系统。',
      kind: 'risk_coordination',
      projectId: item.projectId,
      projectTitle: item.projectTitle,
      requiresApproval: true,
      riskLevel: 'high',
      sourceRefs: item.sourceRefs,
      suggestedCommand: {
        payload: {
          projectId: item.projectId,
          projectTitle: item.projectTitle,
          riskLevel: 'high',
        },
        type: 'committee_review',
      },
      summary: item.nextAction,
      target: 'project_management_committee',
      title: `${item.projectTitle} 风险协调`,
    };
  }

  if (item.reasonCode === 'retrospective_learning_pending') {
    return {
      actorId,
      approvalPolicy: '复盘人确认事实和经验边界后才能进入知识回流。',
      kind: 'retrospective_learning_handoff',
      projectId: item.projectId,
      projectTitle: item.projectTitle,
      requiresApproval: true,
      riskLevel: 'medium',
      sourceRefs: item.sourceRefs,
      suggestedCommand: {
        payload: {
          projectId: item.projectId,
          projectTitle: item.projectTitle,
          reasonCode: item.reasonCode,
        },
        type: 'knowledge_return_request',
      },
      summary: item.nextAction,
      target: 'ontocore_learning',
      title: `${item.projectTitle} 复盘知识回流`,
    };
  }

  return {
    actorId,
    approvalPolicy: '项目 Owner 在项目频道确认后再写入讨论区。',
    kind: 'project_channel_follow_up',
    projectId: item.projectId,
    projectTitle: item.projectTitle,
    requiresApproval: false,
    riskLevel: item.reasonCode === 'initiation_rejected' ? 'medium' : 'low',
    sourceRefs: item.sourceRefs,
    suggestedCommand: {
      payload: {
        projectId: item.projectId,
        projectTitle: item.projectTitle,
        reasonCode: item.reasonCode,
      },
      type: 'channel_message_draft',
    },
    summary: item.nextAction,
    target: 'project_channel',
    title: `${item.projectTitle} 项目频道跟进`,
  };
};

const packetFromAgentTask = (
  item: ProjectManagementAgentQueueItem,
  actorId: string,
): ProjectManagementActionPacketSeed => {
  const sourceRefs = [...item.agentInput.sourceRefs, `agent-task:${item.id}`];

  if (item.task === 'tracking_risk_review') {
    const isHighRisk = item.priority === 'P0';

    return {
      actorId,
      approvalPolicy: 'PMO 和项目管理委员会确认后才能写入项目频道或外部项目系统。',
      kind: 'risk_coordination',
      projectId: item.projectId,
      projectTitle: item.projectTitle,
      requiresApproval: true,
      riskLevel: isHighRisk ? 'high' : 'medium',
      sourceRefs,
      suggestedCommand: {
        payload: {
          projectId: item.projectId,
          projectTitle: item.projectTitle,
          riskLevel: isHighRisk ? 'high' : 'medium',
          task: item.task,
        },
        type: 'committee_review',
      },
      summary: item.reason,
      target: 'project_management_committee',
      title: `${item.projectTitle} 风险协调`,
    };
  }

  if (item.task === 'priority_parameter_suggestion') {
    return {
      actorId,
      approvalPolicy: '项目管理委员会确认模型参数后才能发布优先级。',
      kind: 'priority_parameter_review',
      projectId: item.projectId,
      projectTitle: item.projectTitle,
      requiresApproval: true,
      riskLevel: 'medium',
      sourceRefs,
      suggestedCommand: {
        payload: {
          projectId: item.projectId,
          projectTitle: item.projectTitle,
          task: item.task,
        },
        type: 'committee_review',
      },
      summary: item.reason,
      target: 'project_management_committee',
      title: `${item.projectTitle} 优先级参数复核`,
    };
  }

  if (item.task === 'retrospective_synthesis') {
    return {
      actorId,
      approvalPolicy: '复盘人确认事实和经验边界后才能进入知识回流。',
      kind: 'retrospective_learning_handoff',
      projectId: item.projectId,
      projectTitle: item.projectTitle,
      requiresApproval: true,
      riskLevel: 'medium',
      sourceRefs,
      suggestedCommand: {
        payload: {
          projectId: item.projectId,
          projectTitle: item.projectTitle,
          task: item.task,
        },
        type: 'knowledge_return_request',
      },
      summary: item.reason,
      target: 'ontocore_learning',
      title: `${item.projectTitle} 复盘知识回流`,
    };
  }

  return {
    actorId,
    approvalPolicy: 'Owner 或评委确认 BRD 可评审后才能进入立项池投票。',
    kind: 'project_channel_follow_up',
    projectId: item.projectId,
    projectTitle: item.projectTitle,
    requiresApproval: true,
    riskLevel: 'medium',
    sourceRefs,
    suggestedCommand: {
      payload: {
        projectId: item.projectId,
        projectTitle: item.projectTitle,
        task: item.task,
      },
      type: 'channel_message_draft',
    },
    summary: item.reason,
    target: 'project_channel',
    title: `${item.projectTitle} BRD 补齐跟进`,
  };
};

const mergePacket = (
  left: ProjectManagementActionPacket,
  right: ProjectManagementActionPacket,
): ProjectManagementActionPacket => {
  const riskLevel = riskWeight[left.riskLevel] >= riskWeight[right.riskLevel] ? left.riskLevel : right.riskLevel;
  const sourceRefs = dedupe([...left.sourceRefs, ...right.sourceRefs]);
  const target = left.requiresApproval ? left.target : right.target;
  const suggestedCommand = left.requiresApproval ? left.suggestedCommand : right.suggestedCommand;

  return {
    ...left,
    approvalPolicy: left.requiresApproval ? left.approvalPolicy : right.approvalPolicy,
    idempotencyKey: buildIdempotencyKey({
      kind: left.kind,
      projectId: left.projectId,
      sourceRefs,
    }),
    requiresApproval: left.requiresApproval || right.requiresApproval,
    riskLevel,
    sourceRefs,
    suggestedCommand,
    summary: dedupe([left.summary, right.summary]).join(' '),
    target,
  };
};

export const buildProjectManagementActionPackets = ({
  actorId,
  agentQueueItems,
  attentionItems,
  now,
}: {
  actorId: string;
  agentQueueItems: ProjectManagementAgentQueueItem[];
  attentionItems: ProjectManagementLifecycleAttentionItem[];
  now: string;
}): ProjectManagementActionPacketsResult => {
  const packetsByKey = new Map<string, ProjectManagementActionPacket>();

  const seeds = [
    ...attentionItems.map((item) => packetFromAttention(item, actorId)),
    ...agentQueueItems.map((item) => packetFromAgentTask(item, actorId)),
  ];

  for (const seed of seeds) {
    const packet = createPacket(seed, now);
    const key = `${packet.projectId}:${packet.kind}`;
    const existing = packetsByKey.get(key);
    packetsByKey.set(key, existing ? mergePacket(existing, packet) : packet);
  }

  const packets = Array.from(packetsByKey.values()).sort((left, right) => {
    const approvalDelta = Number(right.requiresApproval) - Number(left.requiresApproval);
    const riskDelta = riskWeight[right.riskLevel] - riskWeight[left.riskLevel];
    const kindDelta = kindWeight[right.kind] - kindWeight[left.kind];

    return approvalDelta || riskDelta || kindDelta || left.projectTitle.localeCompare(right.projectTitle, 'zh-CN');
  });
  const byTarget = emptyTargetCounts();

  for (const packet of packets) {
    byTarget[packet.target] += 1;
  }

  return {
    packets,
    summary: {
      byTarget,
      highRisk: packets.filter((packet) => packet.riskLevel === 'high').length,
      requiresApproval: packets.filter((packet) => packet.requiresApproval).length,
      total: packets.length,
    },
  };
};
