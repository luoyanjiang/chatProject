import type {
  ActionItem,
  KnowledgeCandidate,
  ProjectInitiationPackage,
  ProjectQualityGate,
  TransitionResult,
} from './types';

const makeAuditEvent = (
  action: TransitionResult<unknown>['auditEvent']['action'],
  actor: string,
  targetId: string,
  targetType: TransitionResult<unknown>['auditEvent']['targetType'],
  summary: string,
): TransitionResult<unknown>['auditEvent'] => ({
  id: `audit-${targetId}-${action}`,
  action,
  actor,
  targetId,
  targetType,
  summary,
  createdAt: new Date(0).toISOString(),
});

export function transitionActionItem(
  actionItem: ActionItem,
  decision: 'approve' | 'reject',
  actor: string,
  options: { rejectionReason?: string } = {},
): TransitionResult<ActionItem> {
  const approved = decision === 'approve';
  const item: ActionItem = {
    ...actionItem,
    status: approved ? 'Approved' : 'Rejected',
  };
  const reasonSuffix = !approved && options.rejectionReason ? `，原因：${options.rejectionReason}` : '';

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'action.approved' : 'action.rejected',
      actor,
      actionItem.id,
      'ActionItem',
      `${actor}${approved ? '批准' : '驳回'}行动项：${actionItem.title}${reasonSuffix}`,
    ),
  };
}

export function reviewKnowledgeCandidate(
  candidate: KnowledgeCandidate,
  decision: 'approve' | 'reject',
  actor: string,
): TransitionResult<KnowledgeCandidate> {
  const approved = decision === 'approve';
  const item: KnowledgeCandidate = {
    ...candidate,
    reviewStatus: approved ? 'approved' : 'rejected',
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'knowledge.approved' : 'knowledge.rejected',
      actor,
      candidate.id,
      'KnowledgeCandidate',
      `${actor}${approved ? '确认' : '驳回'}知识候选：${candidate.title}`,
    ),
  };
}

export function submitProjectPackageForApproval(
  projectPackage: ProjectInitiationPackage,
  qualityGate: ProjectQualityGate,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canSubmit = qualityGate.canCreateDraft;
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canSubmit ? 'pending_approval' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canSubmit ? 'project.submitted_for_approval' : 'project.submission_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canSubmit
        ? `${actor}提交立项包进入审批：${projectPackage.summary.title}`
        : `${actor}尝试提交立项包但质量门未通过：${qualityGate.blockers.join('、')}`,
    ),
  };
}

export function approveProjectPackage(
  projectPackage: ProjectInitiationPackage,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canApprove = projectPackage.status === 'pending_approval';
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canApprove ? 'approved' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canApprove ? 'project.approved' : 'project.approval_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canApprove
        ? `${actor}批准立项包进入生产 pipeline：${projectPackage.summary.title}`
        : `${actor}尝试批准立项包但当前状态不可批准：${projectPackage.status}`,
    ),
  };
}
