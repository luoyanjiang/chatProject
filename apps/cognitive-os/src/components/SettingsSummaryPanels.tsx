import { Activity, ArrowRight, Cog, Gauge, ShieldCheck } from 'lucide-react';

import { PanelHeader, StructuredList } from './commonUi';
import type {
  CognitiveOsApiContract,
  CognitiveOsApiMode,
  CognitiveOsBackendHealth,
  CognitiveOsBackendReadiness,
} from '../domain/backendApi';
import type { ExternalCollaborationGovernanceSummary } from './settingsModel';

const backendReadinessCheckLabels: Record<string, string> = {
  enterprise_rbac: '企业 RBAC',
  generic_project_management_connector: 'Generic 项目管理',
  jira_project_management_connector: 'Jira 项目管理',
  plane_project_management_connector: 'Plane 项目管理',
  resource_repository: '资源仓库',
  workspace_store: 'Workspace Store',
};

export function SettingsSystemOverviewPanel({
  apiMode,
  channelCount,
  followedChannelCount,
  joinedChannelCount,
}: {
  apiMode: CognitiveOsApiMode;
  channelCount: number;
  followedChannelCount: number;
  joinedChannelCount: number;
}) {
  return (
    <div className="panel">
      <PanelHeader icon={Cog} title="系统设置" detail="全局配置，不继承频道对象选择" />
      <StructuredList
        items={[
          ['API 模式', apiMode.mode],
          ['Workspace', apiMode.workspaceId],
          ['后端地址', apiMode.mode === 'backend' ? apiMode.backendBaseUrl : 'localStorage mock'],
          ['频道数', `${channelCount} 个`],
          ['我的频道', `${joinedChannelCount} 个`],
          ['已关注', `${followedChannelCount} 个`],
        ]}
      />
    </div>
  );
}

export function SettingsOperationsPanel({ onOpenOperations }: { onOpenOperations: () => void }) {
  return (
    <div className="panel">
      <PanelHeader icon={Gauge} title="后台运营" detail="管理员运行与观测入口" />
      <StructuredList
        items={[
          ['Worker', 'backend cycle'],
          ['Connector', 'job / retry / dead-letter'],
          ['Outbox', '批次执行与审计'],
        ]}
      />
      <div className="package-actions">
        <button className="secondary-action" onClick={onOpenOperations} type="button">
          打开后台运营
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function SettingsSharedPermissionSummaryPanel({
  documentChannelScopeCount,
  externalCollaborationChannelCount,
  externalCollaborationGovernanceSummary,
  listChannelScopeCount,
}: {
  documentChannelScopeCount: number;
  externalCollaborationChannelCount: number;
  externalCollaborationGovernanceSummary: ExternalCollaborationGovernanceSummary;
  listChannelScopeCount: number;
}) {
  return (
    <section className="panel" aria-label="共享权限摘要">
      <PanelHeader icon={ShieldCheck} title="共享权限摘要" detail="文档、Lists 与跨频道证据边界" />
      <div className="connector-config-meta">
        <span>{`外部协作频道 ${externalCollaborationChannelCount} 个`}</span>
        <span>{`文档共享 ${documentChannelScopeCount} 个频道内可见`}</span>
        <span>{`Lists 共享 ${listChannelScopeCount} 个频道内可见`}</span>
        <span>跨频道证据审批 需要来源频道和目标频道管理员确认</span>
        <span>{externalCollaborationGovernanceSummary.retentionCoverageLabel}</span>
        <span>{externalCollaborationGovernanceSummary.exportScopeLabel}</span>
        <span>{externalCollaborationGovernanceSummary.sensitiveCueLabel}</span>
      </div>
      <StructuredList
        items={[
          ['外部频道默认', 'external visibility / metadata-only AI memory'],
          ['外部数据保留', externalCollaborationGovernanceSummary.retentionPolicyRefsLabel],
          ['外部导出', '仅显式共享文档/List、频道审计和授权消息'],
          ['敏感信息提示', '共享前确认敏感信息，AI 长期记忆默认只保留元数据'],
          ['文档权限', '继承频道成员可见范围'],
          ['Lists 权限', '继承频道成员可见范围'],
          ['跨频道证据', 'AI 可发现，推荐前双管理员确认'],
        ]}
      />
    </section>
  );
}

export function SettingsBackendBoundaryPanel({
  apiMode,
  backendApiContract,
  backendHealth,
  backendReadiness,
}: {
  apiMode: CognitiveOsApiMode;
  backendApiContract?: CognitiveOsApiContract;
  backendHealth?: CognitiveOsBackendHealth;
  backendReadiness?: CognitiveOsBackendReadiness;
}) {
  const readyCheckCount =
    backendReadiness?.checks.filter((check) => check.status === 'ready' || check.status === 'configured').length ?? 0;

  return (
    <div className="panel">
      <PanelHeader icon={Activity} title="后端运行边界" detail={apiMode.mode === 'backend' ? 'Backend connected' : 'Local prototype'} />
      <StructuredList
        items={[
          ['健康状态', apiMode.mode === 'backend' ? (backendHealth?.ok ? 'healthy' : '未确认') : 'localStorage mock'],
          ['服务', backendHealth?.service ?? (apiMode.mode === 'backend' ? '等待 /api/health' : '未启用后端')],
          ['就绪状态', apiMode.mode === 'backend' ? (backendReadiness?.ok ? 'ready' : '等待 /api/readiness') : 'localStorage mock'],
          [
            '就绪检查',
            backendReadiness ? `${readyCheckCount}/${backendReadiness.checks.length} ready` : '0/0 ready',
          ],
          ['API Contract', backendApiContract?.schemaVersion ?? '未加载'],
          ['Endpoint Groups', backendApiContract ? `${backendApiContract.endpointGroups.length} 组` : '0 组'],
        ]}
      />
      {backendReadiness && (
        <div className="connector-config-meta">
          {backendReadiness.checks.map((check) => (
            <span key={check.name}>
              {backendReadinessCheckLabels[check.name] ?? check.name} · {check.status}
            </span>
          ))}
        </div>
      )}
      <div className="connector-config-meta">
        {(backendApiContract?.endpointGroups ?? []).map((group) => (
          <span key={group.group}>
            {group.group} · {group.endpoints.length}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SettingsGovernanceBoundaryPanel() {
  return (
    <div className="panel wide">
      <PanelHeader icon={ShieldCheck} title="治理边界" detail="频道内授权优先，全局只管理默认规则" />
      <div className="settings-grid">
        <article>
          <strong>频道管理员</strong>
          <span>负责拉人、AI 角色、知识推荐确认和高风险动作审批。</span>
        </article>
        <article>
          <strong>AI 默认身份</strong>
          <span>进入频道时默认是专家同事；可由管理员指定为调研员、观察员或执行代理。</span>
        </article>
        <article>
          <strong>跨频道引用</strong>
          <span>允许 AI 发现关联，但推荐内容必须符合权限并经过当前频道管理员确认。</span>
        </article>
      </div>
    </div>
  );
}
