import type {
  ProjectManagementCommitteeEscalationIntervention,
  ProjectManagementCommitteeEscalationLevel,
  ProjectManagementCommitteeEscalationPlan,
} from './projectManagementCommitteeEscalationPlan';
import type { ProjectManagementGovernanceCadenceGroupKey } from './projectManagementGovernanceCadence';
import type { ProjectManagementScenarioKey } from './projectPriority';

export type ProjectManagementCommitteeClosureStatus = 'archive_ready' | 'evidence_required' | 'monitoring';

export interface ProjectManagementCommitteeClosureEvidenceItem {
  closureStatus: ProjectManagementCommitteeClosureStatus;
  evidenceChecklist: string[];
  evidenceRefs: string[];
  id: string;
  interventionId: string;
  interventionLevel: ProjectManagementCommitteeEscalationLevel;
  label: string;
  laneKey: ProjectManagementGovernanceCadenceGroupKey;
  ownerRole: string;
  scenario: ProjectManagementScenarioKey;
  weakEvidence: boolean;
}

export interface ProjectManagementCommitteeClosureEvidenceLane {
  archiveReadyCount: number;
  evidenceRequiredCount: number;
  items: ProjectManagementCommitteeClosureEvidenceItem[];
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  scenario: ProjectManagementScenarioKey;
}

export interface ProjectManagementCommitteeClosureEvidence {
  digest: {
    body: string;
    title: string;
  };
  evidenceQueue: ProjectManagementCommitteeClosureEvidenceItem[];
  generatedAt: string;
  generatedBy: string;
  items: ProjectManagementCommitteeClosureEvidenceItem[];
  lanes: ProjectManagementCommitteeClosureEvidenceLane[];
  summary: {
    archiveReadyItems: number;
    evidenceRequiredItems: number;
    laneCount: number;
    monitorItems: number;
    totalItems: number;
    weakEvidenceItems: number;
  };
}

const laneLabels: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: '自动化外接守护',
  execution_resource: '执行风险协调',
  intake: '立项评审闭环',
  priority_publish: '优先级发布回执',
  retrospective_learning: '复盘学习回流',
};

const closureStatusWeight: Record<ProjectManagementCommitteeClosureStatus, number> = {
  evidence_required: 3,
  monitoring: 2,
  archive_ready: 1,
};

const closureStatusForIntervention = (
  intervention: ProjectManagementCommitteeEscalationIntervention,
): ProjectManagementCommitteeClosureStatus => {
  if (intervention.interventionLevel === 'committee_escalation' || intervention.interventionLevel === 'owner_nudge') {
    return 'evidence_required';
  }

  if (intervention.interventionLevel === 'watch') {
    return 'monitoring';
  }

  return 'archive_ready';
};

const checklistForIntervention = (
  intervention: ProjectManagementCommitteeEscalationIntervention,
  closureStatus: ProjectManagementCommitteeClosureStatus,
) => {
  if (closureStatus === 'archive_ready') {
    return ['已确认回执', '低频巡检记录'];
  }

  if (closureStatus === 'monitoring') {
    return ['观察原因', '下一次检查时间'];
  }

  if (intervention.label === '高风险项目处理') {
    return ['风险处理结论', 'Owner 回执截图或链接', '下一次检查时间'];
  }

  if (intervention.interventionLevel === 'committee_escalation') {
    return ['升级处理结论', '责任人确认', '后续更新时间'];
  }

  return ['Owner 回执', '临期原因', '补证截止时间'];
};

const sanitizeEvidenceRefs = (evidenceRefs: string[]) =>
  Array.from(
    new Set(evidenceRefs.filter((evidenceRef) => !evidenceRef.startsWith('secret://') && !evidenceRef.startsWith('credential:'))),
  );

const buildItem = (
  intervention: ProjectManagementCommitteeEscalationIntervention,
): ProjectManagementCommitteeClosureEvidenceItem => {
  const closureStatus = closureStatusForIntervention(intervention);

  return {
    closureStatus,
    evidenceChecklist: checklistForIntervention(intervention, closureStatus),
    evidenceRefs: sanitizeEvidenceRefs(intervention.evidenceRefs),
    id: `committee-closure-evidence-${intervention.id.replace(/^committee-escalation-/, '')}`,
    interventionId: intervention.id,
    interventionLevel: intervention.interventionLevel,
    label: intervention.label,
    laneKey: intervention.laneKey,
    ownerRole: intervention.ownerRole,
    scenario: intervention.scenario,
    weakEvidence: closureStatus === 'evidence_required',
  };
};

const sortItems = (items: ProjectManagementCommitteeClosureEvidenceItem[]) =>
  [...items].sort(
    (left, right) =>
      closureStatusWeight[right.closureStatus] - closureStatusWeight[left.closureStatus] ||
      Number(right.label === '高风险项目处理') - Number(left.label === '高风险项目处理'),
  );

const buildDigest = ({
  archiveReadyItems,
  evidenceRequiredItems,
}: {
  archiveReadyItems: number;
  evidenceRequiredItems: number;
}) => ({
  body:
    evidenceRequiredItems > 0
      ? `${evidenceRequiredItems} 项需要补齐闭环证据，再进入复盘或低频巡检。`
      : `${archiveReadyItems} 项可归档，保留轻量巡检记录即可。`,
  title: '项目委员会处置闭环证据',
});

export const buildProjectManagementCommitteeClosureEvidence = ({
  escalationPlan,
  generatedBy,
  now,
}: {
  escalationPlan: ProjectManagementCommitteeEscalationPlan;
  generatedBy: string;
  now: string;
}): ProjectManagementCommitteeClosureEvidence => {
  const items = sortItems(escalationPlan.interventions.map(buildItem));
  const lanes = escalationPlan.lanes.map((lane) => {
    const laneItems = items.filter((item) => item.laneKey === lane.key);

    return {
      archiveReadyCount: laneItems.filter((item) => item.closureStatus === 'archive_ready').length,
      evidenceRequiredCount: laneItems.filter((item) => item.closureStatus === 'evidence_required').length,
      items: laneItems,
      key: lane.key,
      label: laneLabels[lane.key],
      scenario: lane.scenario,
    };
  });
  const archiveReadyItems = items.filter((item) => item.closureStatus === 'archive_ready').length;
  const evidenceRequiredItems = items.filter((item) => item.closureStatus === 'evidence_required').length;
  const monitorItems = items.filter((item) => item.closureStatus === 'monitoring').length;
  const weakEvidenceItems = items.filter((item) => item.weakEvidence).length;

  return {
    digest: buildDigest({
      archiveReadyItems,
      evidenceRequiredItems,
    }),
    evidenceQueue: items.filter((item) => item.closureStatus === 'evidence_required'),
    generatedAt: now,
    generatedBy,
    items,
    lanes,
    summary: {
      archiveReadyItems,
      evidenceRequiredItems,
      laneCount: lanes.length,
      monitorItems,
      totalItems: items.length,
      weakEvidenceItems,
    },
  };
};
