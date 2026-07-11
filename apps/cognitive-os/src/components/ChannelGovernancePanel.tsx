import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

import {
  getProjectPriorityModel,
  projectPriorityModels,
  type ProjectPriorityModelId,
} from '../domain/projectPriority';
import {
  resolveTenantExecutionModeLabel,
  type TenantProjectExecutionMode,
} from '../domain/projectChannelGovernance';
import type { ChannelGovernancePolicy } from '../domain/types';
import { Badge, StructuredList } from './commonUi';

export function ChannelGovernancePanel({
  policy,
  projectPriorityModelId,
  onProjectPriorityModelChange,
}: {
  policy: ChannelGovernancePolicy;
  projectPriorityModelId?: ProjectPriorityModelId;
  onProjectPriorityModelChange?: (modelId: ProjectPriorityModelId) => void;
}) {
  const permissionLabels = [
    ['邀请', 'canInviteMembers'],
    ['AI 角色', 'canManageAiRoles'],
    ['知识确认', 'canApproveKnowledge'],
    ['高风险', 'canApproveHighRiskActions'],
    ['提议知识', 'canProposeKnowledge'],
    ['跨频道推荐', 'canRecommendCrossChannelContent'],
    ['仪表盘编辑', 'canEditProjectDashboard'],
  ] as const;
  const selectedProjectPriorityModel = projectPriorityModelId
    ? getProjectPriorityModel(projectPriorityModelId)
    : undefined;
  const [projectExecutionMode, setProjectExecutionMode] = useState<TenantProjectExecutionMode>('signalhub_basic');
  const projectExecutionModeOptions: TenantProjectExecutionMode[] = ['signalhub_basic', 'external_managed', 'hybrid'];

  return (
    <>
      <div className="channel-card-header compact">
        <ShieldCheck size={17} aria-hidden="true" />
        <h3>治理与权限</h3>
        <span>{policy.aiParticipation.mode}</span>
      </div>
      <div className="governance-grid">
        <section className="governance-section">
          <h4>AI 参与边界</h4>
          <StructuredList
            items={[
              ['管理员', policy.admins.join('、')],
              ['AI 角色', policy.aiParticipants.join('、')],
              ['可观察', policy.aiParticipation.canObserve ? '允许' : '禁止'],
              ['被 @ 响应', policy.aiParticipation.canRespondWhenMentioned ? '允许' : '禁止'],
              ['主动建议', policy.aiParticipation.canProactivelySuggest ? '允许' : '需请求'],
              ['主动执行', policy.aiParticipation.canActWithoutMention ? '主持模式允许' : '需触发事件'],
            ]}
          />
        </section>

        {selectedProjectPriorityModel && onProjectPriorityModelChange ? (
          <section className="governance-section project-priority-governance-section">
            <h4>项目优先级模型</h4>
            <label className="project-priority-model-picker">
              <span>当前评估模型</span>
              <select
                aria-label="项目优先级模型"
                value={selectedProjectPriorityModel.id}
                onChange={(event) => onProjectPriorityModelChange(event.currentTarget.value as ProjectPriorityModelId)}
              >
                {projectPriorityModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="notice-text">{selectedProjectPriorityModel.description}</p>
            <div className="permission-chip-row" aria-label="项目优先级模型字段">
              {selectedProjectPriorityModel.fields.map((field) => (
                <span key={field.key}>{field.label}</span>
              ))}
            </div>
          </section>
        ) : null}

        {selectedProjectPriorityModel ? (
          <section className="governance-section project-execution-governance-section">
            <h4>项目执行模式</h4>
            <label className="project-priority-model-picker">
              <span>租户项目执行模式</span>
              <select
                aria-label="租户项目执行模式"
                value={projectExecutionMode}
                onChange={(event) => setProjectExecutionMode(event.currentTarget.value as TenantProjectExecutionMode)}
              >
                {projectExecutionModeOptions.map((mode) => (
                  <option key={mode} value={mode}>
                    {resolveTenantExecutionModeLabel(mode)}
                  </option>
                ))}
              </select>
            </label>
            <p className="notice-text">
              {projectExecutionMode === 'signalhub_basic'
                ? '需求 List、负责人和工作流状态保留在 SignalHub，外部写入保持关闭。'
                : projectExecutionMode === 'external_managed'
                  ? 'SignalHub 只保留立项、评审和组合治理视图，执行真相由外部项目系统维护。'
                  : 'SignalHub 管理立项和关键需求映射，执行细节可同步到外部项目系统。'}
            </p>
            <div className="permission-chip-row" aria-label="项目执行系统目标">
              <span className="allowed">SignalHub Lists</span>
              <span>Jira</span>
              <span>DeliveryHub</span>
            </div>
          </section>
        ) : null}

        <section className="governance-section">
          <h4>知识同步权限</h4>
          <StructuredList
            items={[
              ['可见范围', policy.knowledgeSync.visibility],
              ['审核状态', policy.knowledgeSync.reviewStatus],
              ['可同步', policy.knowledgeSync.canSyncToKnowledgeBase ? '允许' : '等待管理员确认'],
              ['审批要求', policy.knowledgeSync.requiresAdminApproval ? '必须频道管理员确认' : '可自动同步'],
              ['确认人', policy.knowledgeRecommendation.approverIds.join('、') || '未配置'],
              ['确认动作', policy.knowledgeRecommendation.confirmationAction],
            ]}
          />
        </section>

        <section className="governance-section">
          <h4>角色与能力</h4>
          <div className="risk-rule-list">
            {policy.roleAssignments.map((assignment) => (
              <article className="risk-rule-row" key={assignment.memberId}>
                <Badge tone={assignment.kind === 'ai' ? 'accent' : assignment.governanceRole === 'channel_admin' ? 'positive' : 'neutral'}>
                  {assignment.governanceRole}
                </Badge>
                <div>
                  <strong>{assignment.name}</strong>
                  <span>
                    {assignment.role} · 知识确认 {assignment.canApproveKnowledge ? '允许' : '禁止'} · 高风险审批{' '}
                    {assignment.canApproveHighRiskActions ? '允许' : '禁止'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>邀请审批记录</h4>
          {policy.invitationRecords.length === 0 ? (
            <p className="notice-text">当前频道没有待处理或已结束的邀请记录。</p>
          ) : (
            <div className="risk-rule-list">
              {policy.invitationRecords.map((record) => (
                <article className="risk-rule-row" key={record.memberId}>
                  <Badge tone={record.status === 'pending' ? 'warn' : record.status === 'accepted' ? 'positive' : 'neutral'}>
                    {record.status}
                  </Badge>
                  <div>
                    <strong>{record.name}</strong>
                    <span>
                      {record.role} · 邀请人 {record.invitedByName ?? record.invitedBy ?? '未知'} ·{' '}
                      {record.decidedAt ?? record.invitedAt ?? '未记录'}
                    </span>
                    <span>{record.nextAction}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="governance-section">
          <h4>AI 角色目录</h4>
          {policy.aiRoleDirectory.length === 0 ? (
            <p className="notice-text">当前频道还没有 AI 角色。</p>
          ) : (
            <div className="risk-rule-list">
              {policy.aiRoleDirectory.map((role) => (
                <article className="risk-rule-row" key={role.memberId}>
                  <Badge tone="accent">{role.aiMode}</Badge>
                  <div>
                    <strong>{role.name}</strong>
                    <span>{role.role}</span>
                    <div className="permission-chip-row" aria-label={`${role.name} AI 能力`}>
                      <span>{role.canObserve ? '可观察' : '不可观察'}</span>
                      <span>{role.canRespondWhenMentioned ? '@ 响应' : '不响应'}</span>
                      <span>{role.canProactivelySuggest ? '主动建议' : '仅被动'}</span>
                      <span>{role.canActWithoutMention ? '主动执行' : '需触发'}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="governance-section">
          <h4>成员权限矩阵</h4>
          <div className="permission-matrix-list">
            {policy.permissionMatrix.map((row) => (
              <article className="permission-matrix-row" key={row.memberId}>
                <div>
                  <strong>{row.name}</strong>
                  <span>{row.governanceRole}</span>
                </div>
                <div className="permission-chip-row" aria-label={`${row.name} 权限`}>
                  {permissionLabels.map(([label, key]) => (
                    <span className={row[key] ? 'allowed' : ''} key={key}>
                      {label}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>跨频道推荐</h4>
          <StructuredList
            items={[
              ['主动发现关联', policy.crossChannelReferences.canDiscoverRelatedContent ? '允许' : '禁止'],
              ['直接推荐入频道', policy.crossChannelReferences.canRecommendIntoChannel ? '允许' : '等待确认'],
              ['来源频道确认', policy.crossChannelReferences.requiresSourceAdminConfirmation ? '需要' : '不需要'],
              ['目标频道确认', policy.crossChannelReferences.requiresTargetAdminConfirmation ? '需要' : '不需要'],
              ['可见范围', policy.crossChannelReferences.visibility],
              ['确认动作', policy.crossChannelReferences.confirmationAction],
            ]}
          />
        </section>

        <section className="governance-section">
          <h4>高风险审批链</h4>
          <div className="risk-rule-list">
            {policy.approvalChain.map((step) => (
              <article className="risk-rule-row" key={step.riskLevel}>
                <Badge tone={step.requiredApproverCount > 0 ? 'warn' : 'positive'}>{step.riskLevel}</Badge>
                <div>
                  <strong>{step.actionScope}</strong>
                  <span>
                    {step.approvalMode} · {step.requiredApproverRole} · {step.requiredApproverCount} 人确认
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>风险等级规则</h4>
          <div className="risk-rule-list">
            {policy.riskRules.map((rule) => (
              <article className="risk-rule-row" key={rule.riskLevel}>
                <Badge tone={rule.requiresAdminApproval ? 'warn' : 'positive'}>{rule.riskLevel}</Badge>
                <div>
                  <strong>{rule.defaultDecision}</strong>
                  <span>{rule.description}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
