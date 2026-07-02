import type {
  ProjectManagementCommitteeActionReceipt,
  ProjectManagementCommitteeActionReceiptStatus,
  ProjectManagementCommitteeActionReceipts,
} from './projectManagementCommitteeActionReceipts';
import type { ProjectManagementGovernanceCadenceGroupKey } from './projectManagementGovernanceCadence';
import type { ProjectManagementScenarioKey } from './projectPriority';

export type ProjectManagementCommitteeEscalationActionMode =
  | 'archive_note'
  | 'scheduled_check'
  | 'sync_huddle'
  | 'thread_reminder';

export type ProjectManagementCommitteeEscalationLevel =
  | 'committee_escalation'
  | 'owner_nudge'
  | 'resolved'
  | 'watch';

export interface ProjectManagementCommitteeEscalationIntervention {
  actionMode: ProjectManagementCommitteeEscalationActionMode;
  actionReceiptId: string;
  dueAt: string;
  evidenceRefs: string[];
  id: string;
  interventionLevel: ProjectManagementCommitteeEscalationLevel;
  label: string;
  laneKey: ProjectManagementGovernanceCadenceGroupKey;
  nextStep: string;
  ownerRole: string;
  receiptStatus: ProjectManagementCommitteeActionReceiptStatus;
  scenario: ProjectManagementScenarioKey;
  urgency: number;
}

export interface ProjectManagementCommitteeEscalationLane {
  immediateCount: number;
  interventions: ProjectManagementCommitteeEscalationIntervention[];
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  scenario: ProjectManagementScenarioKey;
}

export interface ProjectManagementCommitteeEscalationPlan {
  digest: {
    body: string;
    title: string;
  };
  generatedAt: string;
  generatedBy: string;
  immediateQueue: ProjectManagementCommitteeEscalationIntervention[];
  interventions: ProjectManagementCommitteeEscalationIntervention[];
  lanes: ProjectManagementCommitteeEscalationLane[];
  summary: {
    atRiskInterventions: number;
    committeeEscalations: number;
    laneCount: number;
    resolvedInterventions: number;
    totalInterventions: number;
    watchInterventions: number;
  };
}

const laneLabels: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: '自动化外接守护',
  execution_resource: '执行风险协调',
  intake: '立项评审闭环',
  priority_publish: '优先级发布回执',
  retrospective_learning: '复盘学习回流',
};

const levelWeight: Record<ProjectManagementCommitteeEscalationLevel, number> = {
  committee_escalation: 4,
  owner_nudge: 3,
  watch: 2,
  resolved: 1,
};

const escalationLevelByReceiptStatus: Record<
  ProjectManagementCommitteeActionReceiptStatus,
  ProjectManagementCommitteeEscalationLevel
> = {
  acknowledged: 'resolved',
  at_risk: 'owner_nudge',
  escalated: 'committee_escalation',
  pending: 'watch',
};

const actionModeByEscalationLevel: Record<
  ProjectManagementCommitteeEscalationLevel,
  ProjectManagementCommitteeEscalationActionMode
> = {
  committee_escalation: 'sync_huddle',
  owner_nudge: 'thread_reminder',
  resolved: 'archive_note',
  watch: 'scheduled_check',
};

const sanitizeEvidenceRefs = (evidenceRefs: string[]) =>
  Array.from(
    new Set(evidenceRefs.filter((evidenceRef) => !evidenceRef.startsWith('secret://') && !evidenceRef.startsWith('credential:'))),
  );

const nextStepForIntervention = (
  receipt: ProjectManagementCommitteeActionReceipt,
  interventionLevel: ProjectManagementCommitteeEscalationLevel,
) => {
  if (interventionLevel === 'committee_escalation' && receipt.label === '高风险项目处理') {
    return '15 分钟内拉齐 PMO、Owner 和风险讨论上下文，确认是否调整范围、资源或里程碑。';
  }

  if (interventionLevel === 'committee_escalation') {
    return `由 PMO 直接升级给${receipt.ownerRole}，要求给出处理结论和下一次更新时间。`;
  }

  if (interventionLevel === 'owner_nudge') {
    return `在原频道提醒${receipt.ownerRole}补回执，并标记临期原因。`;
  }

  if (interventionLevel === 'watch') {
    return `保持观察，下一轮检查 ${receipt.channelTarget} 是否已有 Owner 回执。`;
  }

  return '保留已确认记录，进入低频巡检。';
};

const buildIntervention = (receipt: ProjectManagementCommitteeActionReceipt): ProjectManagementCommitteeEscalationIntervention => {
  const interventionLevel = escalationLevelByReceiptStatus[receipt.receiptStatus];

  return {
    actionMode: actionModeByEscalationLevel[interventionLevel],
    actionReceiptId: receipt.id,
    dueAt: receipt.dueAt,
    evidenceRefs: sanitizeEvidenceRefs(receipt.evidenceRefs),
    id: `committee-escalation-${receipt.id.replace(/^committee-action-receipt-/, '')}`,
    interventionLevel,
    label: receipt.label,
    laneKey: receipt.laneKey,
    nextStep: nextStepForIntervention(receipt, interventionLevel),
    ownerRole: receipt.ownerRole,
    receiptStatus: receipt.receiptStatus,
    scenario: receipt.scenario,
    urgency: receipt.urgency,
  };
};

const sortInterventions = (interventions: ProjectManagementCommitteeEscalationIntervention[]) =>
  [...interventions].sort(
    (left, right) =>
      levelWeight[right.interventionLevel] - levelWeight[left.interventionLevel] ||
      right.urgency - left.urgency ||
      new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime(),
  );

const buildDigest = ({
  committeeEscalations,
  ownerNudges,
}: {
  committeeEscalations: number;
  ownerNudges: number;
}) => ({
  body:
    committeeEscalations > 0
      ? `${committeeEscalations} 项需要委员会级处置，${ownerNudges} 项需要 Owner 临期确认。`
      : ownerNudges > 0
        ? `${ownerNudges} 项需要 Owner 临期确认，暂不触发委员会级处置。`
        : '所有回执进入观察或已闭环状态，保持低频巡检。',
  title: '项目委员会升级处置摘要',
});

export const buildProjectManagementCommitteeEscalationPlan = ({
  actionReceipts,
  generatedBy,
  now,
}: {
  actionReceipts: ProjectManagementCommitteeActionReceipts;
  generatedBy: string;
  now: string;
}): ProjectManagementCommitteeEscalationPlan => {
  const interventions = sortInterventions(actionReceipts.receipts.map(buildIntervention));
  const lanes = actionReceipts.lanes.map((lane) => {
    const laneInterventions = interventions.filter((intervention) => intervention.laneKey === lane.key);

    return {
      immediateCount: laneInterventions.filter(
        (intervention) =>
          intervention.interventionLevel === 'committee_escalation' || intervention.interventionLevel === 'owner_nudge',
      ).length,
      interventions: laneInterventions,
      key: lane.key,
      label: laneLabels[lane.key],
      scenario: lane.scenario,
    };
  });
  const committeeEscalations = interventions.filter(
    (intervention) => intervention.interventionLevel === 'committee_escalation',
  ).length;
  const atRiskInterventions = interventions.filter((intervention) => intervention.interventionLevel === 'owner_nudge').length;
  const watchInterventions = interventions.filter((intervention) => intervention.interventionLevel === 'watch').length;
  const resolvedInterventions = interventions.filter((intervention) => intervention.interventionLevel === 'resolved').length;

  return {
    digest: buildDigest({
      committeeEscalations,
      ownerNudges: atRiskInterventions,
    }),
    generatedAt: now,
    generatedBy,
    immediateQueue: interventions.filter(
      (intervention) => intervention.interventionLevel === 'committee_escalation' || intervention.interventionLevel === 'owner_nudge',
    ),
    interventions,
    lanes,
    summary: {
      atRiskInterventions,
      committeeEscalations,
      laneCount: lanes.length,
      resolvedInterventions,
      totalInterventions: interventions.length,
      watchInterventions,
    },
  };
};
