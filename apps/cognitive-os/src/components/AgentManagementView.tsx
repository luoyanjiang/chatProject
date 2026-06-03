import { useState, type FormEvent } from 'react';
import { ArrowRight, Bot, Cog, Network, Plus, Users } from 'lucide-react';
import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type { AgentRoleTemplate, ManagedAgentDefinition } from '../domain/types';
import { Badge, PanelHeader, StructuredList } from './commonUi';

export function AgentManagementView({
  agentModelProviders,
  agentModelRoutes,
  agentRoleTemplates,
  managedAgents,
  serviceCredentials,
  onCreateManagedAgent,
  onRemoveManagedAgent,
  onToggleManagedAgentStatus,
}: {
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  agentRoleTemplates: AgentRoleTemplate[];
  managedAgents: ManagedAgentDefinition[];
  serviceCredentials: AgentModelServiceCredential[];
  onCreateManagedAgent: (agent: Omit<ManagedAgentDefinition, 'id' | 'status'>) => void;
  onRemoveManagedAgent: (agentId: string) => void;
  onToggleManagedAgentStatus: (agentId: string) => void;
}) {
  const defaultTemplate = agentRoleTemplates[0];
  const [agentName, setAgentName] = useState('');
  const [agentScope, setAgentScope] = useState('当前工作区');
  const [agentTemplateName, setAgentTemplateName] = useState(defaultTemplate?.name ?? '');
  const [agentMode, setAgentMode] = useState<AgentRoleTemplate['defaultMode']>(defaultTemplate?.defaultMode ?? '协作');
  const [externalAgentName, setExternalAgentName] = useState('');
  const [externalAgentEndpoint, setExternalAgentEndpoint] = useState('');
  const [externalAgentSecretRef, setExternalAgentSecretRef] = useState('');
  const [externalAgentScope, setExternalAgentScope] = useState('频道与文档协作');
  const providerById = new Map(agentModelProviders.map((provider) => [provider.id, provider]));
  const credentialByProviderId = new Map(serviceCredentials.map((credential) => [credential.providerId, credential]));
  const activeManagedAgents = managedAgents.filter((agent) => agent.status === 'active').length;
  const externalManagedAgents = managedAgents.filter((agent) => agent.source === 'external').length;
  const configuredRouteCount = agentModelRoutes.filter((route) => {
    const credential = credentialByProviderId.get(route.providerId);
    return credential?.status === 'configured' || credential?.status === 'reference_only';
  }).length;
  const selectedTemplate =
    agentRoleTemplates.find((template) => template.name === agentTemplateName) ?? defaultTemplate;
  const canCreateAgent = agentName.trim().length > 0 && Boolean(selectedTemplate);
  const canImportExternalAgent = externalAgentName.trim().length > 0 && externalAgentEndpoint.trim().length > 0;
  const participationModes: Array<AgentRoleTemplate['defaultMode']> = ['观察', '响应', '协作', '主持'];

  const createManagedAgent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canCreateAgent || !selectedTemplate) {
      return;
    }

    onCreateManagedAgent({
      mode: agentMode,
      name: agentName.trim(),
      responsibility: selectedTemplate.responsibility,
      scope: agentScope.trim() || '当前工作区',
      source: 'internal',
      templateName: selectedTemplate.name,
    });
    setAgentName('');
    setAgentScope('当前工作区');
  };

  const importExternalAgent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canImportExternalAgent) {
      return;
    }

    onCreateManagedAgent({
      credentialRef: externalAgentSecretRef.trim() || 'secret://agent/external',
      endpoint: externalAgentEndpoint.trim(),
      mode: '响应',
      name: externalAgentName.trim(),
      responsibility: '通过外部 Agent Endpoint 执行特定能力，并回写到频道或文档讨论。',
      scope: externalAgentScope.trim() || '频道与文档协作',
      source: 'external',
      templateName: '外部 Agent',
    });
    setExternalAgentName('');
    setExternalAgentEndpoint('');
    setExternalAgentSecretRef('');
  };

  return (
    <section className="agent-management-workspace" aria-label="Agent 管理工作台">
      <div className="panel wide agent-management-hero">
        <PanelHeader icon={Bot} title="Agent 管理" detail="创建、配置、管理 Agent，并引入外部 Agent 参与频道和文档协作。" />
        <div className="agent-management-summary">
          <span>角色模板 {agentRoleTemplates.length}</span>
          <span>模型路由 {configuredRouteCount}/{agentModelRoutes.length}</span>
          <span>已创建 {managedAgents.length}</span>
          <span>外部 Agent {externalManagedAgents}</span>
          <span>运行中 {activeManagedAgents}</span>
        </div>
      </div>

      <form className="panel agent-management-form" aria-label="创建 Agent" onSubmit={createManagedAgent}>
        <PanelHeader icon={Plus} title="创建 Agent" detail="从内置角色模板创建可邀请的协作 Agent" />
        <label className="channel-create-field">
          <span>Agent 名称</span>
          <input
            aria-label="Agent 名称"
            onChange={(event) => setAgentName(event.target.value)}
            placeholder="例如：预算分析 Agent"
            value={agentName}
          />
        </label>
        <label className="channel-create-field">
          <span>角色模板</span>
          <select
            aria-label="角色模板"
            onChange={(event) => {
              const nextTemplate = agentRoleTemplates.find((template) => template.name === event.target.value);
              setAgentTemplateName(event.target.value);
              if (nextTemplate) {
                setAgentMode(nextTemplate.defaultMode);
              }
            }}
            value={agentTemplateName}
          >
            {agentRoleTemplates.map((template) => (
              <option key={template.id} value={template.name}>
                {template.name}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>默认参与模式</span>
          <select
            aria-label="默认参与模式"
            onChange={(event) => setAgentMode(event.target.value as AgentRoleTemplate['defaultMode'])}
            value={agentMode}
          >
            {participationModes.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>可用范围</span>
          <input
            aria-label="Agent 可用范围"
            onChange={(event) => setAgentScope(event.target.value)}
            placeholder="例如：B2C业务 / 当前工作区"
            value={agentScope}
          />
        </label>
        <div className="agent-template-preview">
          <strong>{selectedTemplate?.name ?? '未选择模板'}</strong>
          <span>{selectedTemplate?.responsibility ?? '选择模板后显示职责说明'}</span>
        </div>
        <button className="primary-action" disabled={!canCreateAgent} type="submit">
          创建 Agent
          <Bot size={16} aria-hidden="true" />
        </button>
      </form>

      <form className="panel agent-management-form" aria-label="引入外部 Agent" onSubmit={importExternalAgent}>
        <PanelHeader icon={Network} title="引入外部 Agent" detail="接入外部 Agent Endpoint，作为可邀请协作者" />
        <label className="channel-create-field">
          <span>外部 Agent 名称</span>
          <input
            aria-label="外部 Agent 名称"
            onChange={(event) => setExternalAgentName(event.target.value)}
            placeholder="例如：外部客服洞察 Agent"
            value={externalAgentName}
          />
        </label>
        <label className="channel-create-field">
          <span>外部 Agent 入口</span>
          <input
            aria-label="外部 Agent 入口"
            onChange={(event) => setExternalAgentEndpoint(event.target.value)}
            placeholder="https://agent.example.com/hook"
            value={externalAgentEndpoint}
          />
        </label>
        <label className="channel-create-field">
          <span>鉴权 Secret Ref</span>
          <input
            aria-label="外部 Agent Secret Ref"
            onChange={(event) => setExternalAgentSecretRef(event.target.value)}
            placeholder="secret://agent/customer-insight"
            value={externalAgentSecretRef}
          />
        </label>
        <label className="channel-create-field">
          <span>能力范围</span>
          <input
            aria-label="外部 Agent 能力范围"
            onChange={(event) => setExternalAgentScope(event.target.value)}
            placeholder="频道、文档、机会调研"
            value={externalAgentScope}
          />
        </label>
        <button className="secondary-action" disabled={!canImportExternalAgent} type="submit">
          引入外部 Agent
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </form>

      <section className="panel wide" aria-label="Agent 目录">
        <PanelHeader icon={Users} title="Agent 目录" detail="内置模板、已创建 Agent 与外部 Agent" />
        <div className="agent-directory-grid">
          {agentRoleTemplates.map((template) => (
            <article className="agent-directory-card template" key={template.id}>
              <div className="agent-directory-head">
                <strong>{template.name}</strong>
                <Badge tone={template.defaultMode === '观察' ? 'neutral' : 'positive'}>{template.defaultMode}</Badge>
              </div>
              <p>{template.responsibility}</p>
              <StructuredList
                items={[
                  ['输出', template.primaryOutput],
                  ['风险上限', template.maxRiskLevel],
                  ['自治边界', template.autonomyBoundary],
                ]}
              />
            </article>
          ))}
          {managedAgents.map((agent) => (
            <article className="agent-directory-card managed" key={agent.id}>
              <div className="agent-directory-head">
                <strong>{agent.name}</strong>
                <Badge tone={agent.status === 'active' ? 'positive' : 'neutral'}>
                  {agent.status === 'active' ? '运行中' : '已暂停'}
                </Badge>
              </div>
              <p>{agent.responsibility}</p>
              <StructuredList
                items={[
                  ['来源', agent.source === 'external' ? '外部 Agent' : agent.templateName],
                  ['模式', agent.mode],
                  ['范围', agent.scope],
                  ['Endpoint', agent.endpoint ?? '内部模板'],
                  ['Secret', agent.credentialRef ?? '继承模型路由'],
                ]}
              />
              <div className="package-actions">
                <button className="secondary-action compact-action" onClick={() => onToggleManagedAgentStatus(agent.id)} type="button">
                  {agent.status === 'active' ? '暂停' : '启用'}
                </button>
                <button className="ghost-action compact-action" onClick={() => onRemoveManagedAgent(agent.id)} type="button">
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel wide" aria-label="Agent 模型路由">
        <PanelHeader icon={Cog} title="Agent 模型路由" detail="不同 Agent 工作负载绑定不同模型与数据外发策略" />
        <div className="agent-route-management-grid">
          {agentModelRoutes.map((route) => {
            const provider = providerById.get(route.providerId);
            const credential = credentialByProviderId.get(route.providerId);

            return (
              <article className="agent-route-management-card" key={route.id}>
                <div className="agent-directory-head">
                  <strong>{route.label}</strong>
                  <Badge tone={provider?.kind === 'local' ? 'accent' : 'positive'}>
                    {provider?.kind === 'local' ? '本地' : '托管'}
                  </Badge>
                </div>
                <StructuredList
                  items={[
                    ['工作负载', route.agentWorkload],
                    ['模型厂商', provider?.displayName ?? route.providerId],
                    ['模型', route.model],
                    ['Credential', credential?.secretRef ?? route.credentialRef],
                    ['外发数据', route.policy.allowExternalData ? '允许，按权限审批' : '禁止外发'],
                    ['敏感审批', route.policy.requiresApprovalForSensitiveData ? '需要审批' : '不需要'],
                  ]}
                />
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}
