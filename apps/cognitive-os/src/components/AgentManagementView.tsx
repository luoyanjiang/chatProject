import { useState, type FormEvent } from 'react';
import { ArrowRight, Bot, Cog, Network, Plus, Users, X } from 'lucide-react';
import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type {
  AgentMemoryHorizon,
  AgentMemoryRecord,
  AgentRoleTemplate,
  AgentSkillDefinition,
  Channel,
  ChannelMessage,
  ManagedAgentDefinition,
} from '../domain/types';
import { AgentMarketplaceView } from './AgentMarketplaceView';
import { PersonalAgentBuilderView } from './PersonalAgentBuilderView';
import { Badge, PanelHeader, StructuredList } from './commonUi';

const defaultPromptTemplate = '你是 SignalHub 本地 Agent，请基于可见上下文、技能和中长期记忆给出可审阅输出。';

const localAgentSkillId = (agentName: string, skillName: string) =>
  `agent-skill-${agentName}-${skillName}`
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'agent-skill-local';

const memoryWriteHorizonLabel = (horizon: AgentMemoryHorizon | 'both' | undefined) => {
  if (horizon === 'both') {
    return '中期 + 长期';
  }
  if (horizon === 'long') {
    return '长期';
  }
  return '中期';
};

const parseMemorySourceRefs = (value: string, fallbackAgentId: string) => {
  const refs = value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  return refs.length > 0 ? refs : [`managed-agent:${fallbackAgentId}`];
};

const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

interface AgentPenetrationPreview {
  agent: ManagedAgentDefinition;
  channel?: Channel;
  memories: AgentMemoryRecord[];
  messages: ChannelMessage[];
  prompt: string;
  skills: AgentSkillDefinition[];
  sourceRefs: string[];
}

type AgentManagementMainScene = 'builder' | 'marketplace';
type AgentManagementPanelMode = 'create' | 'directory' | 'import' | 'memory' | 'preview' | 'routes' | null;

export function AgentManagementView({
  agentMemories,
  agentSkills,
  agentModelProviders,
  agentModelRoutes,
  agentRoleTemplates,
  channelMessages,
  channels,
  managedAgents,
  serviceCredentials,
  onCreateManagedAgent,
  onCreateAgentMemory,
  onRemoveManagedAgent,
  onToggleManagedAgentStatus,
}: {
  agentMemories: AgentMemoryRecord[];
  agentSkills: AgentSkillDefinition[];
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  agentRoleTemplates: AgentRoleTemplate[];
  channelMessages: ChannelMessage[];
  channels: Channel[];
  managedAgents: ManagedAgentDefinition[];
  serviceCredentials: AgentModelServiceCredential[];
  onCreateAgentMemory: (memory: Omit<AgentMemoryRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onCreateManagedAgent: (
    agent: Omit<ManagedAgentDefinition, 'id' | 'status'>,
    skills?: AgentSkillDefinition[],
  ) => void;
  onRemoveManagedAgent: (agentId: string) => void;
  onToggleManagedAgentStatus: (agentId: string) => void;
}) {
  const defaultTemplate = agentRoleTemplates[0];
  const [activeMainScene, setActiveMainScene] = useState<AgentManagementMainScene>('marketplace');
  const [agentName, setAgentName] = useState('');
  const [agentScope, setAgentScope] = useState('当前工作区');
  const [agentTemplateName, setAgentTemplateName] = useState(defaultTemplate?.name ?? '');
  const [agentMode, setAgentMode] = useState<AgentRoleTemplate['defaultMode']>(defaultTemplate?.defaultMode ?? '协作');
  const [agentPromptTemplate, setAgentPromptTemplate] = useState(defaultPromptTemplate);
  const [agentSkillName, setAgentSkillName] = useState('');
  const [agentSkillPromptSnippet, setAgentSkillPromptSnippet] = useState('');
  const [agentMemoryWriteHorizon, setAgentMemoryWriteHorizon] =
    useState<AgentMemoryHorizon | 'both'>('medium');
  const [memoryAgentId, setMemoryAgentId] = useState('');
  const [memoryHorizon, setMemoryHorizon] = useState<AgentMemoryHorizon>('medium');
  const [memorySummary, setMemorySummary] = useState('');
  const [memorySourceRefs, setMemorySourceRefs] = useState('');
  const [externalAgentName, setExternalAgentName] = useState('');
  const [externalAgentEndpoint, setExternalAgentEndpoint] = useState('');
  const [externalAgentSecretRef, setExternalAgentSecretRef] = useState('');
  const [externalAgentScope, setExternalAgentScope] = useState('频道与文档协作');
  const [previewAgentId, setPreviewAgentId] = useState('');
  const [previewChannelId, setPreviewChannelId] = useState('');
  const [agentPenetrationPreview, setAgentPenetrationPreview] = useState<AgentPenetrationPreview>();
  const [activeAgentPanel, setActiveAgentPanel] = useState<AgentManagementPanelMode>(() =>
    agentRoleTemplates.length > 0 || managedAgents.length > 0 ? 'directory' : 'create',
  );
  const [agentManagementStatus, setAgentManagementStatus] = useState('');
  const providerById = new Map(agentModelProviders.map((provider) => [provider.id, provider]));
  const credentialByProviderId = new Map(serviceCredentials.map((credential) => [credential.providerId, credential]));
  const activeManagedAgents = managedAgents.filter((agent) => agent.status === 'active').length;
  const externalManagedAgents = managedAgents.filter((agent) => agent.source === 'external').length;
  const availableAgentCount = agentRoleTemplates.length + managedAgents.length;
  const configuredRouteCount = agentModelRoutes.filter((route) => {
    const credential = credentialByProviderId.get(route.providerId);
    return credential?.status === 'configured' || credential?.status === 'reference_only';
  }).length;
  const selectedTemplate =
    agentRoleTemplates.find((template) => template.name === agentTemplateName) ?? defaultTemplate;
  const canCreateAgent = agentName.trim().length > 0 && Boolean(selectedTemplate);
  const selectedMemoryAgent = managedAgents.find((agent) => agent.id === memoryAgentId) ?? managedAgents[0];
  const canCreateMemory = Boolean(selectedMemoryAgent) && memorySummary.trim().length > 0;
  const canImportExternalAgent = externalAgentName.trim().length > 0 && externalAgentEndpoint.trim().length > 0;
  const selectedPreviewAgent = managedAgents.find((agent) => agent.id === previewAgentId) ?? managedAgents[0];
  const selectedPreviewChannel = channels.find((channel) => channel.id === previewChannelId) ?? channels[0];
  const canGeneratePreview = Boolean(selectedPreviewAgent && selectedPreviewChannel);
  const participationModes: Array<AgentRoleTemplate['defaultMode']> = ['观察', '响应', '协作', '主持'];
  const openAgentPanel = (panel: Exclude<AgentManagementPanelMode, null>) => {
    setAgentManagementStatus('');
    setActiveAgentPanel((current) => (current === panel ? null : panel));
  };

  const createManagedAgent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canCreateAgent || !selectedTemplate) {
      return;
    }

    const skillName = agentSkillName.trim();
    const skillPromptSnippet = agentSkillPromptSnippet.trim();
    const createdSkill =
      skillName && skillPromptSnippet
        ? {
            id: localAgentSkillId(agentName, skillName),
            allowedTaskKinds: ['discussion_intervention'],
            description: `供 ${agentName.trim()} 在频道讨论和工作流 Agent 节点中使用的本地技能。`,
            name: skillName,
            promptSnippet: skillPromptSnippet,
            sourceRefs: [`agent-skill:${localAgentSkillId(agentName, skillName)}`],
          } satisfies AgentSkillDefinition
        : undefined;

    onCreateManagedAgent({
      contextPolicy: {
        includeChannelMessages: true,
        includeMemories: true,
        maxMessages: 6,
        memoryHorizons: ['medium', 'long'],
        sourceRefs: selectedTemplate ? [`agent-template:${selectedTemplate.id}`] : [],
      },
      memoryPolicy: {
        enabled: true,
        longTermImportanceThreshold: 0.8,
        maxRecords: 8,
        writeHorizon: agentMemoryWriteHorizon,
      },
      mode: agentMode,
      name: agentName.trim(),
      promptTemplate: agentPromptTemplate.trim() || defaultPromptTemplate,
      responsibility: selectedTemplate.responsibility,
      scope: agentScope.trim() || '当前工作区',
      source: 'internal',
      skillIds: createdSkill ? [createdSkill.id] : [],
      templateName: selectedTemplate.name,
    }, createdSkill ? [createdSkill] : []);
    setAgentManagementStatus(`已创建 ${agentName.trim()}，可继续在目录中管理。`);
    setActiveAgentPanel('directory');
    setAgentName('');
    setAgentScope('当前工作区');
    setAgentPromptTemplate(defaultPromptTemplate);
    setAgentSkillName('');
    setAgentSkillPromptSnippet('');
    setAgentMemoryWriteHorizon('medium');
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
    setAgentManagementStatus(`已接入 ${externalAgentName.trim()}，可以继续分配到频道协作。`);
    setActiveAgentPanel('directory');
    setExternalAgentName('');
    setExternalAgentEndpoint('');
    setExternalAgentSecretRef('');
  };

  const createAgentMemory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMemoryAgent || !canCreateMemory) {
      return;
    }

    onCreateAgentMemory({
      agentId: selectedMemoryAgent.id,
      horizon: memoryHorizon,
      importance: memoryHorizon === 'long' ? 0.85 : 0.6,
      sourceRefs: parseMemorySourceRefs(memorySourceRefs, selectedMemoryAgent.id),
      summary: memorySummary.trim(),
    });
    setAgentManagementStatus(`已为 ${selectedMemoryAgent.name} 写入${memoryHorizon === 'long' ? '长期' : '中期'}记忆。`);
    setActiveAgentPanel('memory');
    setMemorySummary('');
    setMemorySourceRefs('');
  };

  const createPenetrationPreview = () => {
    if (!selectedPreviewAgent || !selectedPreviewChannel) {
      return;
    }

    const contextPolicy = selectedPreviewAgent.contextPolicy;
    const skillIds = new Set(selectedPreviewAgent.skillIds ?? []);
    const skills = agentSkills.filter((skill) => skillIds.has(skill.id));
    const includeMemories = contextPolicy?.includeMemories ?? true;
    const includeChannelMessages = contextPolicy?.includeChannelMessages ?? true;
    const memoryHorizons = contextPolicy?.memoryHorizons ?? ['medium', 'long'];
    const maxMessages = contextPolicy?.maxMessages ?? 6;
    const memories = includeMemories
      ? agentMemories
          .filter((memory) => memory.agentId === selectedPreviewAgent.id)
          .filter((memory) => !memory.channelId || memory.channelId === selectedPreviewChannel.id)
          .filter((memory) => memoryHorizons.includes(memory.horizon))
          .sort((left, right) => right.importance - left.importance || right.updatedAt.localeCompare(left.updatedAt))
          .slice(0, selectedPreviewAgent.memoryPolicy?.maxRecords ?? 8)
      : [];
    const messages = includeChannelMessages
      ? channelMessages
          .filter((message) => message.channelId === selectedPreviewChannel.id)
          .slice(0, Math.max(0, maxMessages))
      : [];
    const sourceRefs = uniqueStrings([
      `managed-agent:${selectedPreviewAgent.id}`,
      `channel:${selectedPreviewChannel.id}`,
      ...(contextPolicy?.sourceRefs ?? []),
      ...skills.flatMap((skill) => skill.sourceRefs),
      ...memories.flatMap((memory) => memory.sourceRefs),
      ...messages.map((message) => `channel-message:${message.id}`),
    ]);

    setAgentPenetrationPreview({
      agent: selectedPreviewAgent,
      channel: selectedPreviewChannel,
      memories,
      messages,
      prompt: [
        selectedPreviewAgent.promptTemplate ?? defaultPromptTemplate,
        skills.length > 0 ? `技能：${skills.map((skill) => `${skill.name} - ${skill.promptSnippet}`).join('；')}` : '',
        memories.length > 0 ? `记忆：${memories.map((memory) => memory.summary).join('；')}` : '',
        messages.length > 0 ? `频道上下文：${messages.map((message) => message.content).join(' / ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      skills,
      sourceRefs,
    });
    setAgentManagementStatus(`已生成 ${selectedPreviewAgent.name} 的穿透测试包。`);
    setActiveAgentPanel('preview');
  };

  const renderAgentManagementPanel = () => {
    if (!activeAgentPanel) {
      return null;
    }

    return (
      <aside className="agent-management-side-panel" aria-label="Agent 工作台详情">
        <header className="agent-management-side-panel-header">
          <div>
            <span>Details</span>
            <h3>
              {activeAgentPanel === 'create'
                ? '创建个人智能体草稿'
                : activeAgentPanel === 'import'
                  ? '接入外部 Agent'
                  : activeAgentPanel === 'memory'
                    ? '写入 Agent 记忆'
                    : activeAgentPanel === 'preview'
                      ? 'Agent 穿透测试'
                      : activeAgentPanel === 'routes'
                        ? 'Agent 本地调用路由'
                        : '可用 Agent 目录'}
            </h3>
          </div>
          <button aria-label="关闭 Agent 工作台详情" className="icon-button" onClick={() => setActiveAgentPanel(null)} type="button">
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {agentManagementStatus ? (
          <p className="agent-management-status" aria-live="polite">
            {agentManagementStatus}
          </p>
        ) : null}

        <div className="agent-management-side-panel-body">
          {activeAgentPanel === 'create' ? (
            <form className="agent-management-form" aria-label="创建个人智能体草稿" onSubmit={createManagedAgent}>
              <PanelHeader icon={Plus} title="创建个人智能体草稿" detail="从内置角色模板创建可邀请的协作 Agent 草稿" />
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
              <label className="channel-create-field">
                <span>本地 Agent Prompt</span>
                <textarea
                  aria-label="本地 Agent Prompt"
                  onChange={(event) => setAgentPromptTemplate(event.target.value)}
                  rows={3}
                  value={agentPromptTemplate}
                />
              </label>
              <label className="channel-create-field">
                <span>本地 Skill 名称</span>
                <input
                  aria-label="本地 Skill 名称"
                  onChange={(event) => setAgentSkillName(event.target.value)}
                  placeholder="例如：ROI 证据链分析"
                  value={agentSkillName}
                />
              </label>
              <label className="channel-create-field">
                <span>本地 Skill Prompt 片段</span>
                <textarea
                  aria-label="本地 Skill Prompt 片段"
                  onChange={(event) => setAgentSkillPromptSnippet(event.target.value)}
                  placeholder="例如：优先识别预算委员会、ROI、反证和下一步验证动作。"
                  rows={3}
                  value={agentSkillPromptSnippet}
                />
              </label>
              <label className="channel-create-field">
                <span>记忆写入策略</span>
                <select
                  aria-label="记忆写入策略"
                  onChange={(event) => setAgentMemoryWriteHorizon(event.target.value as AgentMemoryHorizon | 'both')}
                  value={agentMemoryWriteHorizon}
                >
                  <option value="medium">中期</option>
                  <option value="long">长期</option>
                  <option value="both">中期 + 长期</option>
                </select>
              </label>
              <div className="agent-template-preview">
                <strong>{selectedTemplate?.name ?? '未选择模板'}</strong>
                <span>{selectedTemplate?.responsibility ?? '选择模板后显示职责说明'}</span>
              </div>
              <button className="primary-action" disabled={!canCreateAgent} type="submit">
                创建个人智能体草稿
                <Bot size={16} aria-hidden="true" />
              </button>
            </form>
          ) : null}

          {activeAgentPanel === 'import' ? (
            <form className="agent-management-form" aria-label="接入外部 Agent" onSubmit={importExternalAgent}>
              <PanelHeader icon={Network} title="接入外部 Agent" detail="提交外部 Agent Endpoint 接入申请，作为可邀请协作者" />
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
                接入外部 Agent
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
          ) : null}

          {activeAgentPanel === 'memory' ? (
            <form className="agent-management-form" aria-label="写入 Agent 记忆" onSubmit={createAgentMemory}>
              <PanelHeader icon={Bot} title="写入 Agent 记忆" detail="为本地 Agent 种子化中长期上下文，用于穿透测试" />
              <label className="channel-create-field">
                <span>记忆所属 Agent</span>
                <select
                  aria-label="记忆所属 Agent"
                  disabled={managedAgents.length === 0}
                  onChange={(event) => setMemoryAgentId(event.target.value)}
                  value={selectedMemoryAgent?.id ?? ''}
                >
                  {managedAgents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="channel-create-field">
                <span>记忆期限</span>
                <select
                  aria-label="记忆期限"
                  onChange={(event) => setMemoryHorizon(event.target.value as AgentMemoryHorizon)}
                  value={memoryHorizon}
                >
                  <option value="medium">中期</option>
                  <option value="long">长期</option>
                </select>
              </label>
              <label className="channel-create-field">
                <span>记忆摘要</span>
                <textarea
                  aria-label="记忆摘要"
                  onChange={(event) => setMemorySummary(event.target.value)}
                  placeholder="例如：预算委员会长期要求 ROI 证明链路和反证材料。"
                  rows={3}
                  value={memorySummary}
                />
              </label>
              <label className="channel-create-field">
                <span>记忆来源引用</span>
                <input
                  aria-label="记忆来源引用"
                  onChange={(event) => setMemorySourceRefs(event.target.value)}
                  placeholder="例如：channel-message:message-sales-1"
                  value={memorySourceRefs}
                />
              </label>
              <button className="secondary-action" disabled={!canCreateMemory} type="submit">
                写入 Agent 记忆
                <Plus size={16} aria-hidden="true" />
              </button>
            </form>
          ) : null}

          {activeAgentPanel === 'preview' ? (
            <section aria-label="Agent 穿透测试">
              <PanelHeader icon={Bot} title="Agent 穿透测试" detail="预览本地 Agent 将读取的 prompt、skill、记忆和频道上下文。" />
              <div className="agent-route-management-grid">
                <label className="channel-create-field">
                  <span>穿透测试 Agent</span>
                  <select
                    aria-label="穿透测试 Agent"
                    disabled={managedAgents.length === 0}
                    onChange={(event) => setPreviewAgentId(event.target.value)}
                    value={selectedPreviewAgent?.id ?? ''}
                  >
                    {managedAgents.map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="channel-create-field">
                  <span>穿透测试频道</span>
                  <select
                    aria-label="穿透测试频道"
                    disabled={channels.length === 0}
                    onChange={(event) => setPreviewChannelId(event.target.value)}
                    value={selectedPreviewChannel?.id ?? ''}
                  >
                    {channels.map((channel) => (
                      <option key={channel.id} value={channel.id}>
                        {channel.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="secondary-action" disabled={!canGeneratePreview} onClick={createPenetrationPreview} type="button">
                生成穿透测试包
                <Bot size={16} aria-hidden="true" />
              </button>
              {agentPenetrationPreview ? (
                <section className="agent-template-preview" aria-label="Agent 穿透测试结果">
                  <strong>{agentPenetrationPreview.agent.name}</strong>
                  <span>{agentPenetrationPreview.channel?.name ?? '未选择频道'}</span>
                  <StructuredList
                    items={[
                      ['Prompt', agentPenetrationPreview.prompt],
                      ['Skill', agentPenetrationPreview.skills.map((skill) => skill.name).join('、') || '未绑定'],
                      ['记忆', agentPenetrationPreview.memories.map((memory) => memory.summary).join('；') || '暂无'],
                      ['频道消息', agentPenetrationPreview.messages.map((message) => message.content).join(' / ') || '暂无'],
                      ['Source refs', agentPenetrationPreview.sourceRefs.join('、')],
                    ]}
                  />
                </section>
              ) : null}
            </section>
          ) : null}

          {activeAgentPanel === 'directory' ? (
            <section aria-label="可用 Agent 目录">
              <PanelHeader icon={Users} title="可用 Agent 目录" detail="内置模板、个人草稿与外部接入 Agent" />
              <div className="agent-management-summary">
                <span>可用 Agent {availableAgentCount}</span>
                <span>个人草稿 {managedAgents.filter((agent) => agent.source === 'internal').length}</span>
                <span>外部接入 {externalManagedAgents}</span>
              </div>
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
                {managedAgents.map((agent) => {
                  const agentLocalMemories = agentMemories.filter((memory) => memory.agentId === agent.id);
                  const latestMemorySummary = agentLocalMemories[0]?.summary;

                  return (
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
                          ['Prompt', agent.promptTemplate ?? '继承默认本地 Prompt'],
                          [
                            'Skill',
                            agent.skillIds
                              ?.map((skillId) => agentSkills.find((skill) => skill.id === skillId)?.name ?? skillId)
                              .join('、') || '未绑定',
                          ],
                          ['记忆写入', memoryWriteHorizonLabel(agent.memoryPolicy?.writeHorizon)],
                          ['本地记忆', agentLocalMemories.length > 0 ? `${agentLocalMemories.length} 条` : '未写入'],
                          ['最近记忆', latestMemorySummary ?? '暂无'],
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
                  );
                })}
              </div>
            </section>
          ) : null}

          {activeAgentPanel === 'routes' ? (
            <section aria-label="Agent 本地调用路由">
              <PanelHeader icon={Cog} title="Agent 本地调用路由" detail="SignalHub 本地穿透测试使用的模型调用与数据外发策略概览" />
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
          ) : null}
        </div>
      </aside>
    );
  };

  return (
    <section className="agent-management-workspace" aria-label="Agent 使用与接入工作台">
      <div className={`agent-management-layout${activeAgentPanel ? ' with-panel' : ''}`}>
        <div className="agent-management-main">
          <div className="panel wide agent-management-hero">
            <PanelHeader
              icon={Bot}
              title="Agent 使用与接入"
              detail="发现、试用、创建个人智能体草稿，并把外部 Agent 接入频道和文档协作。"
            />
            <div className="agent-management-summary">
              <span>角色模板 {agentRoleTemplates.length}</span>
              <span>本地调用路由 {configuredRouteCount}/{agentModelRoutes.length}</span>
              <span>已创建 {managedAgents.length}</span>
              <span>外部 Agent {externalManagedAgents}</span>
              <span>运行中 {activeManagedAgents}</span>
            </div>
          </div>

          <section className="panel wide agent-management-actions" aria-label="Agent 场景入口">
            <div className="segmented agent-management-scene-switcher" role="group" aria-label="Agent 主场景">
              <button
                className={activeMainScene === 'marketplace' ? 'segment active' : 'segment'}
                onClick={() => setActiveMainScene('marketplace')}
                type="button"
              >
                Agent 广场
              </button>
              <button
                className={activeMainScene === 'builder' ? 'segment active' : 'segment'}
                onClick={() => setActiveMainScene('builder')}
                type="button"
              >
                个人智能体草稿
              </button>
            </div>

            <div className="agent-management-action-grid" role="group" aria-label="Agent 操作入口">
              <button
                aria-label="打开创建个人智能体草稿"
                className={activeAgentPanel === 'create' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => {
                  setActiveMainScene('builder');
                  openAgentPanel('create');
                }}
                type="button"
              >
                <Plus size={16} aria-hidden="true" />
                <strong>创建个人智能体</strong>
                <span>用角色模板生成本地草稿。</span>
              </button>
              <button
                aria-label="打开接入外部 Agent"
                className={activeAgentPanel === 'import' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => openAgentPanel('import')}
                type="button"
              >
                <Network size={16} aria-hidden="true" />
                <strong>接入外部 Agent</strong>
                <span>提交 endpoint 与 secret 引用。</span>
              </button>
              <button
                aria-label="打开写入 Agent 记忆"
                className={activeAgentPanel === 'memory' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => openAgentPanel('memory')}
                type="button"
              >
                <Bot size={16} aria-hidden="true" />
                <strong>写入记忆</strong>
                <span>{`${agentMemories.length} 条本地记忆可用于验证。`}</span>
              </button>
              <button
                aria-label="打开 Agent 穿透测试"
                className={activeAgentPanel === 'preview' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => openAgentPanel('preview')}
                type="button"
              >
                <Bot size={16} aria-hidden="true" />
                <strong>穿透测试</strong>
                <span>检查 prompt、skill 与上下文读取。</span>
              </button>
              <button
                aria-label="打开可用 Agent 目录"
                className={activeAgentPanel === 'directory' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => openAgentPanel('directory')}
                type="button"
              >
                <Users size={16} aria-hidden="true" />
                <strong>查看目录</strong>
                <span>{`${availableAgentCount} 个可用 Agent。`}</span>
              </button>
              <button
                aria-label="打开 Agent 本地调用路由"
                className={activeAgentPanel === 'routes' ? 'agent-management-action-card active' : 'agent-management-action-card'}
                onClick={() => openAgentPanel('routes')}
                type="button"
              >
                <Cog size={16} aria-hidden="true" />
                <strong>本地路由</strong>
                <span>{`${configuredRouteCount}/${agentModelRoutes.length} 已配置。`}</span>
              </button>
            </div>
          </section>

          {activeMainScene === 'marketplace' ? (
            <AgentMarketplaceView
              agentRoleTemplates={agentRoleTemplates}
              channels={channels}
              managedAgents={managedAgents}
              onOpenCreateAgentDraft={() => {
                setActiveMainScene('builder');
                openAgentPanel('create');
              }}
              onOpenImportExternalAgent={() => openAgentPanel('import')}
            />
          ) : (
            <PersonalAgentBuilderView channels={channels} />
          )}
        </div>

        {renderAgentManagementPanel()}
      </div>
    </section>
  );
}
