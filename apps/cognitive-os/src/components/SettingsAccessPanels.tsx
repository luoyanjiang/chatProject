import { useMemo, useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { RoleBindingStatus } from './settingsModel';
import type { CognitiveOsApiMode } from '../domain/backendApi';
import {
  buildEnterpriseRolePermissionMatrix,
  type EnterprisePrincipalType,
  type EnterpriseRole,
  type EnterpriseRoleBinding,
  type EnterpriseScope,
} from '../domain/enterpriseAccess';

const enterpriseRoleDisplayNames: Record<EnterpriseRole, string> = {
  ai_operator: 'AI 操作员',
  auditor: '审计员',
  channel_admin: '频道管理员',
  channel_member: '频道成员',
  compliance_admin: '合规管理员',
  external_service: '外部服务账号',
  idea_owner: 'Idea Owner',
  integration_admin: '集成管理员',
  project_owner: '项目 Owner',
  tenant_owner: '租户 Owner',
  workspace_admin: '工作区管理员',
};

export function SettingsRoleBindingsPanel({
  apiMode,
  roleBindings,
  onAddExternalScannerRoleBinding,
  onCreateRoleBinding,
  onDeleteRoleBinding,
  onToggleRoleBindingStatus,
}: {
  apiMode: CognitiveOsApiMode;
  roleBindings: EnterpriseRoleBinding[];
  onAddExternalScannerRoleBinding: () => void;
  onCreateRoleBinding: (binding: EnterpriseRoleBinding) => void;
  onDeleteRoleBinding: (bindingId: string) => void;
  onToggleRoleBindingStatus: (bindingId: string, status: RoleBindingStatus) => void;
}) {
  const enterprisePermissionMatrix = useMemo(() => buildEnterpriseRolePermissionMatrix(), []);
  const [rolePrincipalId, setRolePrincipalId] = useState('');
  const [rolePrincipalType, setRolePrincipalType] = useState<EnterprisePrincipalType>('service_account');
  const [roleValue, setRoleValue] = useState<EnterpriseRole>('integration_admin');
  const [roleScopeType, setRoleScopeType] = useState<EnterpriseScope['type']>('workspace');
  const [roleScopeId, setRoleScopeId] = useState(apiMode.workspaceId);
  const roleOptions = enterprisePermissionMatrix.map((entry) => entry.role);
  const principalTypeOptions: EnterprisePrincipalType[] = ['user', 'group', 'service_account', 'ai_principal'];
  const scopeTypeOptions: EnterpriseScope['type'][] = ['tenant', 'workspace', 'channel', 'idea', 'project_package', 'connector'];

  const submitRoleBinding = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const principalId = rolePrincipalId.trim();
    const scopeId = roleScopeId.trim();
    if (!principalId || !scopeId) {
      return;
    }

    const id = `rb-${principalId}-${roleValue}-${roleScopeType}-${scopeId}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    onCreateRoleBinding({
      id,
      principalId,
      principalType: rolePrincipalType,
      role: roleValue,
      scope: {
        id: scopeId,
        type: roleScopeType,
      },
      status: 'active',
      tenantId: 'tenant-acme',
      workspaceId: apiMode.workspaceId,
    });
    setRolePrincipalId('');
    setRoleScopeId(apiMode.workspaceId);
    setRoleScopeType('workspace');
  };

  return (
    <div className="panel">
      <PanelHeader icon={ShieldCheck} title="RBAC 角色绑定" detail={`${roleBindings.length} 条绑定`} />
      <form className="rbac-binding-form" onSubmit={submitRoleBinding}>
        <label className="channel-create-field">
          <span>主体 ID</span>
          <input
            aria-label="主体 ID"
            onChange={(event) => setRolePrincipalId(event.target.value)}
            placeholder="例如：svc-jira-sync"
            value={rolePrincipalId}
          />
        </label>
        <label className="channel-create-field">
          <span>主体类型</span>
          <select
            aria-label="主体类型"
            onChange={(event) => setRolePrincipalType(event.target.value as EnterprisePrincipalType)}
            value={rolePrincipalType}
          >
            {principalTypeOptions.map((principalType) => (
              <option key={principalType} value={principalType}>
                {principalType}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>角色</span>
          <select
            aria-label="角色"
            onChange={(event) => setRoleValue(event.target.value as EnterpriseRole)}
            value={roleValue}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {enterpriseRoleDisplayNames[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>Scope 类型</span>
          <select
            aria-label="Scope 类型"
            onChange={(event) => setRoleScopeType(event.target.value as EnterpriseScope['type'])}
            value={roleScopeType}
          >
            {scopeTypeOptions.map((scopeType) => (
              <option key={scopeType} value={scopeType}>
                {scopeType}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>Scope ID</span>
          <input
            aria-label="Scope ID"
            onChange={(event) => setRoleScopeId(event.target.value)}
            placeholder={apiMode.workspaceId}
            value={roleScopeId}
          />
        </label>
        <button className="primary-action" disabled={!rolePrincipalId.trim() || !roleScopeId.trim()} type="submit">
          创建角色绑定
        </button>
      </form>
      <div className="package-actions">
        <button className="secondary-action" onClick={onAddExternalScannerRoleBinding} type="button">
          新增服务账号绑定
        </button>
      </div>
      <div className="rbac-binding-list">
        {roleBindings.length === 0 && (
          <article className="artifact-row">
            <span>暂无角色绑定。生产环境应先配置 tenant_owner / workspace_admin。</span>
            <Badge tone="warn">empty</Badge>
          </article>
        )}
        {roleBindings.map((binding) => (
          <article className="artifact-row rbac-binding-row" key={binding.id}>
            <div>
              <strong>{binding.principalId}</strong>
              <span>
                {binding.principalType} · {binding.scope.type}:{binding.scope.id}
              </span>
            </div>
            <div className="row-badges">
              <Badge tone={binding.role === 'external_service' ? 'positive' : 'neutral'}>{binding.role}</Badge>
              <Badge tone={(binding.status ?? 'active') === 'active' ? 'positive' : 'neutral'}>
                {binding.status ?? 'active'}
              </Badge>
            </div>
            <div className="permission-chip-row" aria-label={`${binding.principalId} 绑定权限`}>
              {(binding.allowedActions ?? []).map((action) => (
                <span className="allowed" key={action}>
                  {action}
                </span>
              ))}
              {binding.allowedActions?.length ? null : <span>继承角色默认权限</span>}
            </div>
            <div className="package-actions">
              <button
                aria-label={
                  (binding.status ?? 'active') === 'active'
                    ? `禁用 ${binding.principalId} 角色绑定`
                    : `恢复 ${binding.principalId} 角色绑定`
                }
                className="secondary-action"
                onClick={() =>
                  onToggleRoleBindingStatus(binding.id, (binding.status ?? 'active') === 'active' ? 'disabled' : 'active')
                }
                type="button"
              >
                {(binding.status ?? 'active') === 'active' ? '禁用' : '恢复'}
              </button>
              <button
                aria-label={`删除 ${binding.principalId} 角色绑定`}
                className="ghost-action"
                onClick={() => onDeleteRoleBinding(binding.id)}
                type="button"
              >
                删除
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function SettingsEnterprisePermissionMatrixPanel() {
  const enterprisePermissionMatrix = useMemo(() => buildEnterpriseRolePermissionMatrix(), []);

  return (
    <div className="panel wide">
      <PanelHeader
        icon={ShieldCheck}
        title="企业权限矩阵"
        detail={`${enterprisePermissionMatrix.length} 个角色 · 后端授权事实来源`}
      />
      <div className="enterprise-permission-grid">
        {enterprisePermissionMatrix.map((entry) => (
          <article className="enterprise-permission-card" key={entry.role}>
            <div className="enterprise-permission-head">
              <strong>{entry.role}</strong>
              <Badge tone={entry.actions.includes('rbac.manage') ? 'warn' : 'neutral'}>
                {entry.actions.length} actions
              </Badge>
            </div>
            <div className="permission-chip-row" aria-label={`${entry.role} 权限动作`}>
              {entry.actions.map((action) => (
                <span className="allowed" key={action}>
                  {action}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
