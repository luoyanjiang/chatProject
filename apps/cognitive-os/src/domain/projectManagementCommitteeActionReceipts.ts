import type {
  ProjectManagementCommitteeFollowThrough,
  ProjectManagementCommitteeFollowThroughAction,
} from './projectManagementCommitteeFollowThrough';
import type { ProjectManagementGovernanceCadenceGroupKey } from './projectManagementGovernanceCadence';
import type { ProjectManagementScenarioKey } from './projectPriority';

export type ProjectManagementCommitteeActionReceiptStatus = 'acknowledged' | 'at_risk' | 'escalated' | 'pending';

export interface ProjectManagementCommitteeActionReceipt {
  actionId: string;
  channelTarget: string;
  dueAt: string;
  evidenceRefs: string[];
  id: string;
  label: string;
  laneKey: ProjectManagementGovernanceCadenceGroupKey;
  ownerRole: string;
  receiptStatus: ProjectManagementCommitteeActionReceiptStatus;
  requiredIntervention: string;
  scenario: ProjectManagementScenarioKey;
  urgency: number;
}

export interface ProjectManagementCommitteeActionReceiptLane {
  acknowledgedCount: number;
  atRiskCount: number;
  escalationCount: number;
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  pendingCount: number;
  receipts: ProjectManagementCommitteeActionReceipt[];
  scenario: ProjectManagementScenarioKey;
}

export interface ProjectManagementCommitteeActionReceipts {
  broadcastReminder: {
    body: string;
    title: string;
  };
  escalationQueue: ProjectManagementCommitteeActionReceipt[];
  generatedAt: string;
  lanes: ProjectManagementCommitteeActionReceiptLane[];
  receipts: ProjectManagementCommitteeActionReceipt[];
  summary: {
    acknowledgedActions: number;
    atRiskActions: number;
    escalationActions: number;
    laneCount: number;
    pendingActions: number;
    totalActions: number;
  };
}

const laneLabels: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: '自动化外接守护',
  execution_resource: '执行风险协调',
  intake: '立项评审闭环',
  priority_publish: '优先级发布回执',
  retrospective_learning: '复盘学习回流',
};

const receiptWeight: Record<ProjectManagementCommitteeActionReceiptStatus, number> = {
  escalated: 4,
  at_risk: 3,
  pending: 2,
  acknowledged: 1,
};

const sanitizeEvidenceRefs = (evidenceRefs: string[]) =>
  Array.from(
    new Set(evidenceRefs.filter((evidenceRef) => !evidenceRef.startsWith('secret://') && !evidenceRef.startsWith('credential:'))),
  );

const hoursUntil = (now: string, dueAt: string) => (new Date(dueAt).getTime() - new Date(now).getTime()) / (60 * 60 * 1000);

const statusFromAction = (
  action: ProjectManagementCommitteeFollowThroughAction,
  now: string,
): ProjectManagementCommitteeActionReceiptStatus => {
  if (action.status === 'ready_to_send') {
    return 'acknowledged';
  }

  const remainingHours = hoursUntil(now, action.dueAt);

  if (remainingHours <= 0) {
    return 'escalated';
  }

  if (action.status === 'blocked' || remainingHours <= 12) {
    return 'at_risk';
  }

  return 'pending';
};

const interventionForReceipt = (
  action: ProjectManagementCommitteeFollowThroughAction,
  status: ProjectManagementCommitteeActionReceiptStatus,
) => {
  if (status === 'escalated' && action.label === '高风险项目处理') {
    return '升级到项目管理委员会主持人，并同步项目频道风险讨论。';
  }

  if (status === 'escalated') {
    return `升级给${action.ownerRole}负责人，并要求在原频道补充处理结论。`;
  }

  if (status === 'at_risk') {
    return `提醒${action.ownerRole}确认处理口径，避免进入逾期升级。`;
  }

  if (status === 'pending') {
    return `等待${action.ownerRole}在 ${action.channelTarget} 回执。`;
  }

  return '已具备同步条件，保持低频巡检。';
};

const buildReceipt = ({
  action,
  now,
}: {
  action: ProjectManagementCommitteeFollowThroughAction;
  now: string;
}): ProjectManagementCommitteeActionReceipt => {
  const receiptStatus = statusFromAction(action, now);

  return {
    actionId: action.id,
    channelTarget: action.channelTarget,
    dueAt: action.dueAt,
    evidenceRefs: sanitizeEvidenceRefs(action.evidenceRefs),
    id: `committee-action-receipt-${action.id.replace(/^committee-follow-through-/, '')}`,
    label: action.label,
    laneKey: action.laneKey,
    ownerRole: action.ownerRole,
    receiptStatus,
    requiredIntervention: interventionForReceipt(action, receiptStatus),
    scenario: action.scenario,
    urgency: action.urgency,
  };
};

const sortReceipts = (receipts: ProjectManagementCommitteeActionReceipt[]) =>
  [...receipts].sort(
    (left, right) =>
      receiptWeight[right.receiptStatus] - receiptWeight[left.receiptStatus] ||
      right.urgency - left.urgency ||
      new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime(),
  );

const buildBroadcastReminder = ({
  escalationActions,
  pendingActions,
}: {
  escalationActions: number;
  pendingActions: number;
}) => ({
  body:
    escalationActions > 0
      ? `当前 ${escalationActions} 项会后动作需要升级处理，PMO 应先处理阻塞和逾期回执。`
      : pendingActions > 0
        ? `当前 ${pendingActions} 项会后动作等待 Owner 回执，暂无逾期升级。`
        : '所有会后动作已具备同步条件，无需升级。',
  title: '项目委员会会后回执提醒',
});

export const buildProjectManagementCommitteeActionReceipts = ({
  followThrough,
  now,
}: {
  followThrough: ProjectManagementCommitteeFollowThrough;
  now: string;
}): ProjectManagementCommitteeActionReceipts => {
  const receipts = sortReceipts(followThrough.actions.map((action) => buildReceipt({ action, now })));
  const lanes = followThrough.lanes.map((lane) => {
    const laneReceipts = receipts.filter((receipt) => receipt.laneKey === lane.key);

    return {
      acknowledgedCount: laneReceipts.filter((receipt) => receipt.receiptStatus === 'acknowledged').length,
      atRiskCount: laneReceipts.filter((receipt) => receipt.receiptStatus === 'at_risk').length,
      escalationCount: laneReceipts.filter((receipt) => receipt.receiptStatus === 'escalated').length,
      key: lane.key,
      label: laneLabels[lane.key],
      pendingCount: laneReceipts.filter((receipt) => receipt.receiptStatus === 'pending').length,
      receipts: laneReceipts,
      scenario: lane.scenario,
    };
  });
  const acknowledgedActions = receipts.filter((receipt) => receipt.receiptStatus === 'acknowledged').length;
  const atRiskActions = receipts.filter((receipt) => receipt.receiptStatus === 'at_risk').length;
  const escalationActions = receipts.filter((receipt) => receipt.receiptStatus === 'escalated').length;
  const pendingActions = receipts.filter((receipt) => receipt.receiptStatus === 'pending').length;

  return {
    broadcastReminder: buildBroadcastReminder({
      escalationActions,
      pendingActions,
    }),
    escalationQueue: receipts.filter((receipt) => receipt.receiptStatus === 'escalated'),
    generatedAt: now,
    lanes,
    receipts,
    summary: {
      acknowledgedActions,
      atRiskActions,
      escalationActions,
      laneCount: lanes.length,
      pendingActions,
      totalActions: receipts.length,
    },
  };
};
