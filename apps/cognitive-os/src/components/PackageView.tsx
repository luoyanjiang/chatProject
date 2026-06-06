import { ArrowRight, BrainCircuit, CheckCircle2, CircleAlert, GitBranch, PackageCheck } from 'lucide-react';

import { PanelHeader, StructuredList } from './commonUi';
import type { AdminApprovalToken } from '../domain/identityAccess';
import type { buildProjectInitiationPackage } from '../domain/selectors';
import type { ProjectQualityGate } from '../domain/types';

export function PackageView({
  approvalGrant,
  approvalGrantStatus,
  projectPackage,
  qualityGate,
  requiresApprovalGrant,
  onApprove,
  onMintApprovalToken,
  onSubmit,
}: {
  approvalGrant?: AdminApprovalToken;
  approvalGrantStatus?: string;
  projectPackage: ReturnType<typeof buildProjectInitiationPackage>;
  qualityGate: ProjectQualityGate;
  requiresApprovalGrant: boolean;
  onApprove: () => void;
  onMintApprovalToken: () => void;
  onSubmit: () => void;
}) {
  const canApprove =
    projectPackage.status === 'pending_approval' && (!requiresApprovalGrant || Boolean(approvalGrant));

  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={PackageCheck} title="ProjectInitiationPackage" detail={projectPackage.status} />
        <div className="package-summary">
          <div>
            <span>项目标题</span>
            <strong>{projectPackage.summary.title}</strong>
          </div>
          <div>
            <span>项目类型</span>
            <strong>{projectPackage.projectType}</strong>
          </div>
          <div>
            <span>准备度</span>
            <strong>{projectPackage.summary.readinessScore}</strong>
          </div>
        </div>
        <p className="body-copy">{projectPackage.summary.oneLiner}</p>
        <div className="package-actions">
          <button
            className="secondary-action"
            disabled={!requiresApprovalGrant || projectPackage.status !== 'pending_approval' || Boolean(approvalGrant)}
            onClick={onMintApprovalToken}
            type="button"
          >
            {approvalGrant ? '已获得频道授权' : '获取频道管理员授权'}
          </button>
          <button
            className="primary-action"
            disabled={!qualityGate.canCreateDraft || projectPackage.status !== 'draft'}
            onClick={onSubmit}
            type="button"
          >
            {projectPackage.status === 'draft' ? '提交审批' : '已提交审批'}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button
            className="secondary-action"
            disabled={!canApprove}
            onClick={onApprove}
            type="button"
          >
            {projectPackage.status === 'approved' ? '已批准' : '审批通过'}
          </button>
        </div>
        <p className="notice-text">
          审批治理：{requiresApprovalGrant ? '后端模式需要频道管理员 scoped token' : '本地模拟审批'}
          {approvalGrantStatus ? ` · ${approvalGrantStatus}` : ''}
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={qualityGate.canCreateDraft ? CheckCircle2 : CircleAlert}
          title="立项质量门"
          detail={qualityGate.canCreateDraft ? '可生成项目草案' : '需要补齐材料'}
        />
        <div className="gate-list">
          {qualityGate.checks.map((check) => (
            <div className={check.passed ? 'gate-row passed' : 'gate-row blocked'} key={check.label}>
              {check.passed ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
              <span>{check.label}</span>
            </div>
          ))}
        </div>
        {qualityGate.knowledgeConflictRefs.length > 0 && (
          <p className="notice-text">
            知识冲突引用：{qualityGate.knowledgeConflictRefs.join('、')}
          </p>
        )}
      </div>

      <div className="panel">
        <PanelHeader icon={CheckCircle2} title="假设与指标" detail={`${projectPackage.assumptions.length} 个假设`} />
        <StructuredList
          items={[
            ['假设', projectPackage.assumptions.map((item) => item.statement).join('；')],
            ['指标', projectPackage.successMetrics.join('、')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={CircleAlert} title="风险与知识引用" detail={`${projectPackage.risks.length} 个风险`} />
        <StructuredList
          items={[
            ['风险', projectPackage.risks.map((item) => item.description).join('；')],
            ['知识引用', projectPackage.knowledgeLinks.map((item) => item.id).join('、')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader
          icon={GitBranch}
          title="来源链路"
          detail={projectPackage.traceability.opportunityId ?? '未绑定机会'}
        />
        <StructuredList
          items={[
            ['Signal', projectPackage.traceability.signalIds.join('、') || '待绑定'],
            ['Opportunity', projectPackage.traceability.opportunityId ?? '待绑定'],
            ['Idea', projectPackage.traceability.ideaId],
            ['Evidence', projectPackage.traceability.evidenceRefs.join('、') || '待补充'],
            ['Agent 调研产物', projectPackage.traceability.agentResearchArtifactIds?.join('、') || '无'],
            ['Hypotheses', projectPackage.traceability.hypothesisIds.join('、') || '待补充'],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader
          icon={BrainCircuit}
          title="假设台账"
          detail={`${projectPackage.hypothesisLedger.length} 条`}
        />
        <div className="gate-list">
          {projectPackage.hypothesisLedger.map((hypothesis) => (
            <div className="gate-row passed" key={hypothesis.id}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                {hypothesis.statement} · {hypothesis.status}
              </span>
            </div>
          ))}
        </div>
        <p className="notice-text">
          证据图 {projectPackage.evidenceGraph.nodeRefs.length} 节点 · {projectPackage.evidenceGraph.links.length} 关系 · 决策日志{' '}
          {projectPackage.decisionLog.length} 条
        </p>
      </div>
    </section>
  );
}
