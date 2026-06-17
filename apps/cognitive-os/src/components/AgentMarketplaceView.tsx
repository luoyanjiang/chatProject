import { Bot, ExternalLink, PlayCircle, Plus, Sparkles, Star, Users } from 'lucide-react';
import { useState } from 'react';

import type { AgentRoleTemplate, Channel, ManagedAgentDefinition } from '../domain/types';
import { Badge, PanelHeader, StructuredList } from './commonUi';

interface MarketplaceAgentCard {
  adoptionRate: string;
  description: string;
  id: string;
  name: string;
  sourceLabel: string;
  weeklyUsage: number;
}

const buildMarketplaceCards = (
  managedAgents: ManagedAgentDefinition[],
  agentRoleTemplates: AgentRoleTemplate[],
): MarketplaceAgentCard[] => {
  const managedCards = managedAgents.slice(0, 3).map((agent, index) => ({
    adoptionRate: `${86 - index * 4}%`,
    description: agent.responsibility,
    id: agent.id,
    name: agent.name,
    sourceLabel: agent.source === 'external' ? '外部 Agent' : '本地草稿',
    weeklyUsage: 42 - index * 7,
  }));

  const templateCards = agentRoleTemplates.slice(0, Math.max(0, 3 - managedCards.length)).map((template, index) => ({
    adoptionRate: `${82 - index * 3}%`,
    description: template.responsibility,
    id: `template-${template.id}`,
    name: `${template.name} Agent`,
    sourceLabel: '组织推荐',
    weeklyUsage: 31 - index * 5,
  }));

  return [...managedCards, ...templateCards];
};

export function AgentMarketplaceView({
  agentRoleTemplates,
  channels,
  managedAgents,
  onOpenCreateAgentDraft,
  onOpenImportExternalAgent,
}: {
  agentRoleTemplates: AgentRoleTemplate[];
  channels: Channel[];
  managedAgents: ManagedAgentDefinition[];
  onOpenCreateAgentDraft?: () => void;
  onOpenImportExternalAgent?: () => void;
}) {
  const [addedAgentId, setAddedAgentId] = useState<string>();
  const [trialAgentId, setTrialAgentId] = useState<string>();
  const cards = buildMarketplaceCards(managedAgents, agentRoleTemplates);
  const primaryChannelName = channels[0]?.name ?? '当前频道';

  return (
    <section className="panel wide" aria-label="Agent 广场">
      <PanelHeader
        icon={Sparkles}
        title="Agent 广场"
        detail="发现、试用和推荐可接入 SignalHub 协作场景的 Agent；生产生命周期仍由外部 Agent 管理系统负责。"
      />
      <div className="agent-management-summary">
        <span>组织推荐 {agentRoleTemplates.length}</span>
        <span>本周新增高分 Agent {Math.max(1, cards.length)}</span>
        <span>基于频道主题推荐 {primaryChannelName}</span>
        <span>个人 Agent 草稿 {managedAgents.filter((agent) => agent.source === 'internal').length}</span>
      </div>
      <div className="package-actions">
        <button className="primary-action" onClick={onOpenImportExternalAgent} type="button">
          接入外部 Agent
          <ExternalLink size={16} aria-hidden="true" />
        </button>
        <button className="secondary-action" onClick={onOpenCreateAgentDraft} type="button">
          创建个人智能体草稿
          <Bot size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="agent-directory-grid">
        {cards.map((agent) => (
          <article className="agent-directory-card managed" key={agent.id}>
            <div className="agent-directory-head">
              <strong>{agent.name}</strong>
              <Badge tone={agent.sourceLabel === '外部 Agent' ? 'accent' : 'positive'}>{agent.sourceLabel}</Badge>
            </div>
            <p>{agent.description}</p>
            <StructuredList
              items={[
                ['采纳率', agent.adoptionRate],
                ['本周使用', `${agent.weeklyUsage} 次`],
                ['适配频道', primaryChannelName],
              ]}
            />
            <div className="package-actions">
              <button
                className="primary-action compact-action"
                onClick={() => setAddedAgentId(agent.id)}
                type="button"
              >
                {addedAgentId === agent.id ? '已添加到频道' : '添加到频道'}
                <Plus size={15} aria-hidden="true" />
              </button>
              <button className="secondary-action compact-action" type="button">
                查看评价
                <Star size={15} aria-hidden="true" />
              </button>
              <button
                className="ghost-action compact-action"
                onClick={() => setTrialAgentId(agent.id)}
                type="button"
              >
                {trialAgentId === agent.id ? '试用中' : '试用'}
                <PlayCircle size={15} aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
      <section className="agent-template-preview" aria-label="评价与改进建议">
        <strong>评价与改进建议</strong>
        <span>频道内采纳、退回、推荐和改进建议会沉淀为 SignalHub 本地使用信号，再提交给外部 Agent 管理路径。</span>
        <StructuredList
          items={[
            ['组织推荐', '来自频道评价、使用频次和人工推荐'],
            ['外部 Agent', '仅保存接入申请和使用反馈，不接管生命周期'],
            ['个人 Agent 草稿', '用于本地验证 prompt、skill 和上下文读取策略'],
          ]}
        />
        <div className="package-actions">
          <button className="secondary-action compact-action" type="button">
            推荐给团队
            <Users size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
    </section>
  );
}
