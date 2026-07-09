import type { ProjectPriorityItem, ProjectPriorityReviewStatus } from './projectPriority';
import type {
  ProjectChannelStage,
  ProjectInitiationSnapshot,
  ProjectOverviewInput,
  ProjectPriorityGrade,
  ProjectResourcePressure,
  ProjectRiskLevel,
} from './projectChannelGovernance';
import { projectResourcePressureLabelByLevel } from './projectPriorityDisplayModel';
import type { ProjectInitiationSnapshotReviewStatus } from './projectPriorityInitiationReviewModel';

export const resolveOverviewStage = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus): ProjectChannelStage => {
  if (item.status === 'approved') {
    return 'executing';
  }

  if (item.status === 'submitted' && reviewStatus === 'ready') {
    return 'priority_review';
  }

  if (item.status === 'submitted') {
    return 'under_committee_review';
  }

  if (reviewStatus === 'needs_review') {
    return 'revision_requested';
  }

  return 'submitted_for_initiation';
};

export const resolveOverviewRiskLevel = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus): ProjectRiskLevel => {
  if (reviewStatus === 'blocked') {
    return 'critical';
  }

  if (reviewStatus === 'needs_review' || (item.risks?.length ?? 0) > 0) {
    return 'warning';
  }

  return 'normal';
};

export const resolveOverviewResourcePressure = (effortAxis: number): ProjectResourcePressure => {
  if (effortAxis >= 5) {
    return 'high';
  }

  if (effortAxis >= 3) {
    return 'medium';
  }

  return 'low';
};

export const resolveOverviewGrade = (rank: number): ProjectPriorityGrade => {
  if (rank <= 1) {
    return 'S';
  }

  if (rank <= 3) {
    return 'A';
  }

  if (rank <= 5) {
    return 'B';
  }

  return 'C';
};

export const resolveOverviewProgress = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus) => {
  if (item.status === 'approved') {
    return 72;
  }

  if (item.status === 'submitted' && reviewStatus === 'ready') {
    return 48;
  }

  if (item.status === 'submitted') {
    return 34;
  }

  return reviewStatus === 'ready' ? 24 : 16;
};

export const resolveOverviewStageFromInitiationStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectChannelStage => {
  if (reviewStatus === 'approved') {
    return 'initiation_approved';
  }

  if (reviewStatus === 'revision_requested') {
    return 'revision_requested';
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 'under_committee_review';
  }

  return 'submitted_for_initiation';
};

export const resolveOverviewProgressFromInitiationStatus = (reviewStatus: ProjectInitiationSnapshotReviewStatus) => {
  if (reviewStatus === 'approved') {
    return 52;
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 35;
  }

  if (reviewStatus === 'revision_requested') {
    return 20;
  }

  return 24;
};

export const resolveOverviewRiskLevelFromInitiationStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectRiskLevel => {
  if (reviewStatus === 'revision_requested') {
    return 'critical';
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 'warning';
  }

  return 'normal';
};

export const resolveOverviewResourcePressureFromInitiationSnapshot = (
  snapshot: ProjectInitiationSnapshot,
): ProjectResourcePressure => {
  const normalizedEstimate = snapshot.resourceEstimate.toLowerCase();
  const numericEstimate = Number.parseFloat(normalizedEstimate.match(/\d+(?:\.\d+)?/)?.[0] ?? '');

  if (Number.isFinite(numericEstimate)) {
    if (numericEstimate >= 6) {
      return 'high';
    }

    if (numericEstimate >= 2) {
      return 'medium';
    }
  }

  if (normalizedEstimate.includes('高') || normalizedEstimate.includes('多团队')) {
    return 'high';
  }

  if (normalizedEstimate.includes('低') || normalizedEstimate.includes('轻量')) {
    return 'low';
  }

  return 'medium';
};

export const resolveOverviewRiskStars = (project: ProjectOverviewInput) => {
  if (project.riskLevel === 'critical' || (project.progressPercent <= 20 && project.resourcePressure === 'high')) {
    return 5;
  }

  if (project.progressPercent <= 25) {
    return 4;
  }

  if (project.riskLevel === 'warning') {
    return project.resourcePressure === 'high' ? 4 : 3;
  }

  if (project.resourcePressure === 'high') {
    return 3;
  }

  return project.resourcePressure === 'medium' ? 2 : 1;
};

export const buildOverviewRiskDetails = (project: ProjectOverviewInput) => {
  const progressDetail =
    project.progressPercent < 30
      ? `进度落后：当前进度 ${project.progressPercent}%，已低于同阶段项目的正常推进节奏，需要 Owner 在项目频道补充阻塞项、调整里程碑或申请资源协调。`
      : `进度状态：当前进度 ${project.progressPercent}%，需要持续跟踪关键里程碑和需求完成率。`;
  const ownerDetail =
    project.resourcePressure === 'high'
      ? `项目 Owner 描述：${project.title} 当前资源竞争强，研发和业务评审窗口容易互相挤压，建议委员会确认是否升级协调。`
      : `项目 Owner 描述：${project.title} 已识别阶段性风险，Owner 需要在项目频道持续更新风险说明和缓解动作。`;
  const resourceDetail =
    project.resourcePressure === 'high'
      ? '资源压力：高压力，可能影响本期可承诺范围和交付日期。'
      : `资源压力：${projectResourcePressureLabelByLevel[project.resourcePressure]}，保持例会复核即可。`;

  return [progressDetail, ownerDetail, resourceDetail];
};
