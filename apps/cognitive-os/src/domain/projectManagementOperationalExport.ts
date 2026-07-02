import type { ProjectManagementActionPacket } from './projectManagementActionPackets';
import type { ProjectManagementAgentQueue } from './projectManagementAgentQueue';
import type { ProjectManagementLifecycleProjection } from './projectManagementLifecycleProjection';

export interface ProjectManagementOperationalExportSection {
  id: 'actions' | 'agent' | 'attention' | 'lifecycle';
  rows: Array<{
    detail: string;
    label: string;
    sourceRefs: string[];
    value: string;
  }>;
  title: string;
}

export interface ProjectManagementOperationalExport {
  audit: {
    actionPacketIds: string[];
    idempotencyKey: string;
    redactions: string[];
    sourceRefs: string[];
  };
  generatedAt: string;
  generatedBy: string;
  id: string;
  sections: ProjectManagementOperationalExportSection[];
  summary: {
    actionPacketCount: number;
    agentTaskCount: number;
    approvalRequiredCount: number;
    attentionCount: number;
    highRiskActionCount: number;
    lifecycleStages: Record<string, number>;
    projectCount: number;
  };
  workspaceId: string;
}

const sanitizeSourceRefs = (sourceRefs: string[]) =>
  sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://') && !sourceRef.startsWith('credential:'));

const dedupe = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const exportTimestamp = (now: string) => now.replace(/[-:.]/g, '');

const lifecycleStageLabelByStage: Record<string, string> = {
  approved: '已批准',
  archived: '复盘归档',
  draft: '草稿',
  prioritized: '优先级评审',
  rejected: '退回修订',
  retrospective: '结项复盘',
  submitted: '已提交立项',
  tracking: '执行跟进',
  under_review: '立项评审',
};

export const buildProjectManagementOperationalExport = ({
  actionPackets,
  actorId,
  agentQueue,
  lifecycleProjection,
  now,
  workspaceId,
}: {
  actionPackets: ProjectManagementActionPacket[];
  actorId: string;
  agentQueue: ProjectManagementAgentQueue;
  lifecycleProjection: ProjectManagementLifecycleProjection;
  now: string;
  workspaceId: string;
}): ProjectManagementOperationalExport => {
  const sanitizedSourceRefs = dedupe(
    sanitizeSourceRefs([
      ...lifecycleProjection.projects.flatMap((project) => project.sourceRefs),
      ...lifecycleProjection.attentionQueue.flatMap((item) => item.sourceRefs),
      ...agentQueue.items.flatMap((item) => item.agentInput.sourceRefs),
      ...actionPackets.flatMap((packet) => packet.sourceRefs),
    ]),
  );
  const stageRows = Object.entries(lifecycleProjection.stageCounts)
    .filter(([, count]) => count > 0)
    .map(([stage, count]) => ({
      detail: '项目生命周期阶段聚合，不展开单个项目明细。',
      label: lifecycleStageLabelByStage[stage] ?? stage,
      sourceRefs: [],
      value: `${count}`,
    }));
  const actionPacketIds = actionPackets.map((packet) => packet.id);

  return {
    audit: {
      actionPacketIds,
      idempotencyKey: `project-management-operational-export:${workspaceId}:${actionPackets
        .map((packet) => packet.idempotencyKey)
        .join('|')}`,
      redactions: ['secret_refs', 'raw_llm_output', 'model_credentials'],
      sourceRefs: sanitizedSourceRefs,
    },
    generatedAt: now,
    generatedBy: actorId,
    id: `project-management-operational-export-${workspaceId}-${exportTimestamp(now)}`,
    sections: [
      {
        id: 'lifecycle',
        rows: stageRows,
        title: '生命周期摘要',
      },
      {
        id: 'attention',
        rows: lifecycleProjection.attentionQueue.slice(0, 5).map((item) => ({
          detail: item.nextAction,
          label: item.projectTitle,
          sourceRefs: sanitizeSourceRefs(item.sourceRefs),
          value: item.reason,
        })),
        title: '注意队列',
      },
      {
        id: 'agent',
        rows: agentQueue.items.slice(0, 5).map((item) => ({
          detail: item.expectedHumanConfirmation,
          label: item.projectTitle,
          sourceRefs: sanitizeSourceRefs(item.agentInput.sourceRefs),
          value: item.task,
        })),
        title: 'Agent 任务',
      },
      {
        id: 'actions',
        rows: actionPackets.slice(0, 5).map((packet) => ({
          detail: packet.approvalPolicy,
          label: packet.title,
          sourceRefs: packet.sourceRefs,
          value: packet.suggestedCommand.type,
        })),
        title: '受控动作包',
      },
    ],
    summary: {
      actionPacketCount: actionPackets.length,
      agentTaskCount: agentQueue.summary.total,
      approvalRequiredCount: actionPackets.filter((packet) => packet.requiresApproval).length,
      attentionCount: lifecycleProjection.attentionQueue.length,
      highRiskActionCount: actionPackets.filter((packet) => packet.riskLevel === 'high').length,
      lifecycleStages: lifecycleProjection.stageCounts,
      projectCount: lifecycleProjection.projects.length,
    },
    workspaceId,
  };
};
