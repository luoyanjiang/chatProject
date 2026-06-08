import { ShieldCheck } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type {
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorReadiness,
  ProjectManagementTargetSystem,
} from '../domain/types';

export function ConnectorConfigurationPanel({
  configs,
  definitions,
  readinessByTarget,
  onMarkConfigured,
  onSetMode,
  onToggleEnabled,
}: {
  configs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  definitions: ProjectManagementConnectorDefinition[];
  readinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  onMarkConfigured: (targetSystem: ProjectManagementTargetSystem) => void;
  onSetMode: (targetSystem: ProjectManagementTargetSystem, mode: ProjectManagementConnectorConfig['mode']) => void;
  onToggleEnabled: (targetSystem: ProjectManagementTargetSystem) => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={ShieldCheck} title="连接器配置" detail="实时推送前置条件" />
      <div className="connector-config-grid">
        {definitions.map((definition) => {
          const config = configs[definition.targetSystem];
          const readiness = readinessByTarget[definition.targetSystem];

          return (
            <article className="connector-config-card" key={definition.targetSystem}>
              <div className="connector-config-heading">
                <div>
                  <h3>{definition.displayName}</h3>
                  <p>
                    {definition.authMode} · {definition.defaultEndpoint}
                  </p>
                </div>
                <Badge
                  tone={readiness.status === 'ready' ? 'positive' : readiness.status === 'mock_only' ? 'accent' : 'warn'}
                >
                  {readiness.status}
                </Badge>
              </div>
              <div className="connector-config-meta">
                <span>模式 {config.mode}</span>
                <span>启用 {config.enabled ? '是' : '否'}</span>
                <span>缺失 {readiness.missingSecrets.join(' / ') || '无'}</span>
                <span>校验 {config.lastValidatedAt ?? '未校验'}</span>
              </div>
              <p>{readiness.summary}</p>
              <div className="workflow-actions connector-config-actions">
                <button
                  className="secondary-action"
                  disabled={readiness.status === 'ready'}
                  onClick={() => onMarkConfigured(definition.targetSystem)}
                  type="button"
                >
                  标记已配置
                </button>
                <button
                  className="ghost-action"
                  disabled={config.mode === 'mock'}
                  onClick={() => onSetMode(definition.targetSystem, 'mock')}
                  type="button"
                >
                  转模拟
                </button>
                <button className="ghost-action" onClick={() => onToggleEnabled(definition.targetSystem)} type="button">
                  {config.enabled ? '停用' : '启用'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
