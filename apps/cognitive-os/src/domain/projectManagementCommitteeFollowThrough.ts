import type {
  ProjectManagementCommitteeMeeting,
  ProjectManagementCommitteeMeetingSlot,
} from './projectManagementCommitteeMeeting';
import type { ProjectManagementGovernanceCadenceGroupKey } from './projectManagementGovernanceCadence';
import type { ProjectManagementScenarioKey } from './projectPriority';

export type ProjectManagementCommitteeFollowThroughStatus = 'blocked' | 'due_next' | 'ready_to_send';

export interface ProjectManagementCommitteeFollowThroughAction {
  actionKind: 'approval' | 'automation_guardrail' | 'channel_follow_up' | 'learning_capture' | 'resource_coordination';
  channelTarget: string;
  dueAt: string;
  evidenceRefs: string[];
  id: string;
  label: string;
  laneKey: ProjectManagementGovernanceCadenceGroupKey;
  meetingSlotId: string;
  ownerRole: string;
  prompt: string;
  scenario: ProjectManagementScenarioKey;
  status: ProjectManagementCommitteeFollowThroughStatus;
  urgency: number;
}

export interface ProjectManagementCommitteeFollowThroughLane {
  actions: ProjectManagementCommitteeFollowThroughAction[];
  blocked: number;
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  scenario: ProjectManagementScenarioKey;
}

export interface ProjectManagementCommitteeFollowThrough {
  actions: ProjectManagementCommitteeFollowThroughAction[];
  broadcastDraft: {
    body: string;
    title: string;
  };
  generatedAt: string;
  lanes: ProjectManagementCommitteeFollowThroughLane[];
  publishedBy: string;
  summary: {
    blockedActions: number;
    dueSoonActions: number;
    laneCount: number;
    minutesRef: string;
    publishableActions: number;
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

const scenarioByGroup: Record<ProjectManagementGovernanceCadenceGroupKey, ProjectManagementScenarioKey> = {
  automation_external: 'handoff',
  execution_resource: 'handoff',
  intake: 'intake',
  priority_publish: 'priority',
  retrospective_learning: 'learning',
};

const statusWeight: Record<ProjectManagementCommitteeFollowThroughStatus, number> = {
  blocked: 3,
  due_next: 2,
  ready_to_send: 1,
};

const statusFromSlot = (slot: ProjectManagementCommitteeMeetingSlot): ProjectManagementCommitteeFollowThroughStatus => {
  if (slot.status === 'blocked') {
    return 'blocked';
  }

  if (slot.status === 'attention') {
    return 'due_next';
  }

  return 'ready_to_send';
};

const dueHoursForSlot = (slot: ProjectManagementCommitteeMeetingSlot) => {
  if (slot.status === 'blocked' && slot.urgency >= 90) {
    return 12;
  }

  if (slot.status === 'blocked') {
    return 24;
  }

  if (slot.status === 'attention') {
    return 48;
  }

  return 120;
};

const addHoursIso = (now: string, hours: number) => new Date(new Date(now).getTime() + hours * 60 * 60 * 1000).toISOString();

const channelTargetForSlot = (slot: ProjectManagementCommitteeMeetingSlot) => {
  if (slot.id === 'meeting-slot-high-risk') {
    return '项目频道 / 风险讨论';
  }

  if (slot.groupKey === 'execution_resource') {
    return '项目管理频道 / 资源协调';
  }

  if (slot.groupKey === 'priority_publish') {
    return '项目管理频道 / 优先级发布';
  }

  if (slot.groupKey === 'automation_external') {
    return '频道治理 / 外部系统设置';
  }

  if (slot.groupKey === 'retrospective_learning') {
    return '项目频道 / 复盘文档';
  }

  return '项目频道 / 立项讨论';
};

const actionKindForSlot = (slot: ProjectManagementCommitteeMeetingSlot): ProjectManagementCommitteeFollowThroughAction['actionKind'] => {
  if (slot.groupKey === 'automation_external') {
    return 'automation_guardrail';
  }

  if (slot.groupKey === 'retrospective_learning') {
    return 'learning_capture';
  }

  if (slot.groupKey === 'execution_resource') {
    return 'resource_coordination';
  }

  if (slot.decisionType === 'approval' || slot.decisionType === 'review') {
    return 'approval';
  }

  return 'channel_follow_up';
};

const buildAction = ({
  minutesRef,
  now,
  slot,
}: {
  minutesRef: string;
  now: string;
  slot: ProjectManagementCommitteeMeetingSlot;
}): ProjectManagementCommitteeFollowThroughAction => {
  const status = statusFromSlot(slot);

  return {
    actionKind: actionKindForSlot(slot),
    channelTarget: channelTargetForSlot(slot),
    dueAt: addHoursIso(now, dueHoursForSlot(slot)),
    evidenceRefs: [minutesRef, ...slot.sourceRefs],
    id: `committee-follow-through-${slot.id.replace(/^meeting-slot-/, '')}`,
    label: slot.label,
    laneKey: slot.groupKey,
    meetingSlotId: slot.id,
    ownerRole: slot.ownerRole,
    prompt: `${slot.requiredOutput} ${slot.summary}`,
    scenario: scenarioByGroup[slot.groupKey],
    status,
    urgency: slot.urgency,
  };
};

const sortActions = (actions: ProjectManagementCommitteeFollowThroughAction[]) =>
  [...actions].sort(
    (left, right) =>
      statusWeight[right.status] - statusWeight[left.status] ||
      new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime() ||
      right.urgency - left.urgency,
  );

const buildBroadcastDraft = ({
  blockedActions,
  dueSoonActions,
  meeting,
}: {
  blockedActions: number;
  dueSoonActions: number;
  meeting: ProjectManagementCommitteeMeeting;
}) => ({
  body:
    blockedActions > 0
      ? `本次会议形成 ${meeting.summary.totalSlots} 项会后动作，其中 ${blockedActions} 项阻塞需要 Owner 当日响应。`
      : dueSoonActions > 0
        ? `本次会议形成 ${meeting.summary.totalSlots} 项会后动作，重点跟进 ${dueSoonActions} 项待确认事项。`
        : `本次会议形成 ${meeting.summary.totalSlots} 项低频同步动作，可按频道节奏发布。`,
  title: `${meeting.committeeName}会后动作同步`,
});

export const buildProjectManagementCommitteeFollowThrough = ({
  meeting,
  now,
  publishedBy,
}: {
  meeting: ProjectManagementCommitteeMeeting;
  now: string;
  publishedBy: string;
}): ProjectManagementCommitteeFollowThrough => {
  const minutesRef = meeting.minutesDraft.id;
  const actions = sortActions(meeting.slots.map((slot) => buildAction({ minutesRef, now, slot })));
  const lanes = meeting.phases.map((phase) => {
    const laneActions = actions.filter((action) => action.laneKey === phase.key);

    return {
      actions: laneActions,
      blocked: laneActions.filter((action) => action.status === 'blocked').length,
      key: phase.key,
      label: laneLabels[phase.key],
      scenario: scenarioByGroup[phase.key],
    };
  });
  const blockedActions = actions.filter((action) => action.status === 'blocked').length;
  const dueSoonActions = actions.filter((action) => action.status !== 'ready_to_send').length;
  const publishableActions = actions.filter((action) => action.status === 'ready_to_send').length;

  return {
    actions,
    broadcastDraft: buildBroadcastDraft({
      blockedActions,
      dueSoonActions,
      meeting,
    }),
    generatedAt: now,
    lanes,
    publishedBy,
    summary: {
      blockedActions,
      dueSoonActions,
      laneCount: lanes.length,
      minutesRef,
      publishableActions,
      totalActions: actions.length,
    },
  };
};
