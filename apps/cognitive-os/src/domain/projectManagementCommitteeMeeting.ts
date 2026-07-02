import type {
  ProjectManagementGovernanceCadence,
  ProjectManagementGovernanceCadenceGroup,
  ProjectManagementGovernanceCadenceGroupKey,
  ProjectManagementGovernanceCadenceItem,
  ProjectManagementGovernanceCadenceStatus,
} from './projectManagementGovernanceCadence';

export type ProjectManagementCommitteeDecisionType =
  | 'approval'
  | 'calibration'
  | 'coordination'
  | 'follow_up'
  | 'handoff'
  | 'learning'
  | 'review';

export interface ProjectManagementCommitteeMeetingSlot {
  decisionType: ProjectManagementCommitteeDecisionType;
  durationMinutes: number;
  groupKey: ProjectManagementGovernanceCadenceGroupKey;
  id: string;
  label: string;
  ownerRole: string;
  requiredOutput: string;
  sourceRefs: string[];
  status: ProjectManagementGovernanceCadenceStatus;
  summary: string;
  urgency: number;
}

export interface ProjectManagementCommitteeMeetingPhase {
  blocked: number;
  durationMinutes: number;
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  slots: ProjectManagementCommitteeMeetingSlot[];
}

export interface ProjectManagementCommitteeMeetingMinutesDraft {
  id: string;
  sections: Array<{
    body: string;
    heading: string;
  }>;
  title: string;
}

export interface ProjectManagementCommitteeMeeting {
  committeeName: string;
  decisionQueue: ProjectManagementCommitteeMeetingSlot[];
  facilitatorId: string;
  generatedAt: string;
  minutesDraft: ProjectManagementCommitteeMeetingMinutesDraft;
  phases: ProjectManagementCommitteeMeetingPhase[];
  slots: ProjectManagementCommitteeMeetingSlot[];
  summary: {
    blockedSlots: number;
    decisionSlots: number;
    followUpSlots: number;
    phaseCount: number;
    readySlots: number;
    totalMinutes: number;
    totalSlots: number;
  };
}

const decisionTypeByItemId: Record<string, ProjectManagementCommitteeDecisionType> = {
  'action-approval': 'approval',
  'automation-confirmation': 'handoff',
  'brd-evidence': 'review',
  'decision-queue': 'calibration',
  'effect-recovery': 'follow_up',
  'execution-ownership': 'follow_up',
  'external-dry-run': 'handoff',
  'external-mapping': 'handoff',
  'high-risk': 'coordination',
  'initiation-review': 'approval',
  'knowledge-return': 'learning',
  'learning-archive': 'learning',
  'priority-calibration': 'calibration',
  'publish-receipts': 'follow_up',
  'requirement-progress': 'follow_up',
  'resource-conflicts': 'coordination',
  'retrospective-doc': 'learning',
  'reviewer-votes': 'approval',
  'revision-loop': 'review',
  's-grade-protection': 'coordination',
};

const requiredOutputByDecisionType: Record<ProjectManagementCommitteeDecisionType, string> = {
  approval: '形成通过、退回或补证结论，并记录投票口径。',
  calibration: '确认评分参数、排序等级和发布说明。',
  coordination: '确认风险处理动作、责任人和截止时间。',
  follow_up: '生成项目频道跟进事项和 Owner 截止时间。',
  handoff: '确认是否允许进入自动化、外部系统或动作包写入。',
  learning: '确认复盘材料、经验边界和知识回流责任人。',
  review: '确认材料缺口、复提条件和下一轮评审入口。',
};

const statusWeight: Record<ProjectManagementGovernanceCadenceStatus, number> = {
  blocked: 3,
  attention: 2,
  ready: 1,
};

const sanitizeSourceRefs = (sourceRefs: string[]) =>
  Array.from(
    new Set(sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://') && !sourceRef.startsWith('credential:'))),
  );

const durationForItem = (item: ProjectManagementGovernanceCadenceItem) => {
  if (item.status === 'blocked') {
    return 7;
  }

  if (item.status === 'attention') {
    return 5;
  }

  return 4;
};

const buildSlot = (item: ProjectManagementGovernanceCadenceItem): ProjectManagementCommitteeMeetingSlot => {
  const decisionType = decisionTypeByItemId[item.id] ?? 'follow_up';

  return {
    decisionType,
    durationMinutes: durationForItem(item),
    groupKey: item.groupKey,
    id: `meeting-slot-${item.id}`,
    label: item.label,
    ownerRole: item.ownerRole,
    requiredOutput: requiredOutputByDecisionType[decisionType],
    sourceRefs: sanitizeSourceRefs(item.sourceRefs),
    status: item.status,
    summary: item.summary,
    urgency: item.urgency,
  };
};

const sortSlotsForMeeting = (slots: ProjectManagementCommitteeMeetingSlot[]) =>
  [...slots].sort(
    (left, right) =>
      statusWeight[right.status] - statusWeight[left.status] ||
      right.urgency - left.urgency ||
      right.durationMinutes - left.durationMinutes,
  );

const buildPhase = (group: ProjectManagementGovernanceCadenceGroup): ProjectManagementCommitteeMeetingPhase => {
  const slots = group.items.map(buildSlot);

  return {
    blocked: slots.filter((slot) => slot.status === 'blocked').length,
    durationMinutes: slots.reduce((total, slot) => total + slot.durationMinutes, 0),
    key: group.key,
    label: group.label,
    slots,
  };
};

const buildDecisionQueue = (slots: ProjectManagementCommitteeMeetingSlot[]) => {
  const actionable = sortSlotsForMeeting(slots).filter((slot) => slot.status !== 'ready');

  return actionable.length > 0 ? actionable.slice(0, 8) : slots.filter((slot) => slot.id === 'meeting-slot-s-grade-protection');
};

const buildMinutesDraft = ({
  cadence,
  committeeName,
  generatedAt,
  phases,
}: {
  cadence: ProjectManagementGovernanceCadence;
  committeeName: string;
  generatedAt: string;
  phases: ProjectManagementCommitteeMeetingPhase[];
}): ProjectManagementCommitteeMeetingMinutesDraft => ({
  id: `project-committee-meeting-minutes-${generatedAt.replace(/[:.]/g, '-')}`,
  sections: [
    {
      body: cadence.summary.nextMeetingFocus,
      heading: '本次会议焦点',
    },
    {
      body: phases.map((phase) => `${phase.label}：${phase.blocked} 个阻塞，预计 ${phase.durationMinutes} 分钟。`).join(' '),
      heading: '阶段议程',
    },
    {
      body:
        cadence.summary.blocked > 0
          ? '会后必须同步阻塞项责任人、截止时间和项目频道讨论链接。'
          : '本轮可进入发布、归档或低频巡检，并保留轻量同步记录。',
      heading: '会后动作',
    },
  ],
  title: `${committeeName}会议纪要草稿`,
});

export const buildProjectManagementCommitteeMeeting = ({
  cadence,
  committeeName,
  facilitatorId,
  now,
}: {
  cadence: ProjectManagementGovernanceCadence;
  committeeName: string;
  facilitatorId: string;
  now: string;
}): ProjectManagementCommitteeMeeting => {
  const phases = cadence.groups.map(buildPhase);
  const slots = phases.flatMap((phase) => phase.slots);
  const decisionQueue = buildDecisionQueue(slots);
  const totalMinutes = slots.reduce((total, slot) => total + slot.durationMinutes, 0);

  return {
    committeeName,
    decisionQueue,
    facilitatorId,
    generatedAt: now,
    minutesDraft: buildMinutesDraft({
      cadence,
      committeeName,
      generatedAt: now,
      phases,
    }),
    phases,
    slots,
    summary: {
      blockedSlots: slots.filter((slot) => slot.status === 'blocked').length,
      decisionSlots: slots.filter((slot) => slot.status !== 'ready').length,
      followUpSlots: slots.filter((slot) => slot.decisionType === 'follow_up' || slot.decisionType === 'learning').length,
      phaseCount: phases.length,
      readySlots: slots.filter((slot) => slot.status === 'ready').length,
      totalMinutes,
      totalSlots: slots.length,
    },
  };
};
