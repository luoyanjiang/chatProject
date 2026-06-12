import { Bot, CheckCircle2, PlayCircle, Send, Workflow } from 'lucide-react';
import { useState } from 'react';

import {
  type PersonalAgentWorkflowDraftNode,
  validatePersonalAgentWorkflowDraft,
} from '../domain/channelWorkflowDrafts';
import type { Channel } from '../domain/types';
import { Badge, PanelHeader, StructuredList } from './commonUi';

const builderSections = [
  '基础信息',
  '触发器',
  '上下文注入规则',
  '人设/约束',
  'Agent 调用节点',
  '人工确认',
  '输出动作',
  '评价收集',
];

interface PersonalAgentBuilderViewProps {
  channels?: Pick<Channel, 'id' | 'name'>[];
  fallbackChannel?: Pick<Channel, 'id' | 'name'>;
}

export function PersonalAgentBuilderView({ channels = [], fallbackChannel }: PersonalAgentBuilderViewProps) {
  const [isSandboxVisible, setIsSandboxVisible] = useState(false);
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saved' | 'submitted'>('idle');
  const primaryChannel = channels[0] ?? fallbackChannel;
  const channelId = primaryChannel?.id ?? 'channel-sales';
  const channelName = primaryChannel?.name ?? '当前频道';
  const contextScope = {
    channelId,
    permissionScope: [`channel:${channelId}`],
    sourceRefs: [`channel:${channelId}`, 'channel-message:message-sales-1'],
    topicRefs: ['topic-price-gap'],
  };
  const nodes: PersonalAgentWorkflowDraftNode[] = [
    {
      config: {
        contextScope,
        permissionScope: contextScope.permissionScope,
        sourceRefs: contextScope.sourceRefs,
      },
      id: 'personal-agent-node-context',
      label: '上下文注入规则',
      type: 'context_injector',
    },
    {
      config: {
        persona: {
          constraints: ['只生成可审阅输出', '外部提交必须经过人工确认'],
          role: '预算分析同事',
        },
      },
      id: 'personal-agent-node-persona',
      label: '人设/约束',
      type: 'persona_setter',
    },
    {
      config: {
        agent: {
          agentId: 'personal-agent-budget-roi',
          allowedActions: ['summarize', 'draft_message'],
          blockedActions: ['publish_agent', 'submit_to_ontocore'],
          contextRefs: [`context:${channelId}`],
          promptTemplate: '基于频道上下文判断 ROI 证明链路，输出证据缺口和下一步建议。',
          purpose: '生成预算审批阻塞分析',
          source: 'internal',
        },
      },
      id: 'personal-agent-node-call',
      label: 'Agent 调用节点',
      type: 'agent_caller',
    },
    {
      config: {
        checkpoint: {
          checkpointReason: '确认是否把个人智能体输出写入频道或文档。',
          decisionOptions: ['approved', 'needs_changes', 'rejected'],
          requiredReviewerRole: 'channel_admin',
        },
        humanCheckpointRequired: true,
      },
      id: 'personal-agent-node-human',
      label: '人工确认',
      type: 'human_in_loop',
    },
    {
      config: {
        routes: [
          {
            id: 'personal-agent-route-message',
            idempotencyKey: `personal-agent:${channelId}:message`,
            payloadRef: 'agent-output:personal-agent-budget-roi:summary',
            requiresCheckpoint: true,
            target: 'message',
          },
        ],
      },
      id: 'personal-agent-node-route',
      label: '输出动作',
      type: 'output_router',
    },
    {
      config: {
        evaluation: {
          proposalTarget: 'agent_management',
          ratingOptions: ['采纳', '部分采纳', '退回'],
        },
      },
      id: 'personal-agent-node-evaluation',
      label: '评价收集',
      type: 'evaluation_collector',
    },
  ];
  const validation = validatePersonalAgentWorkflowDraft({
    contextScope,
    externalSubmissionStatus: draftStatus === 'submitted' ? 'submitted' : 'draft',
    nodes,
    status: 'draft',
    title: '预算 ROI 个人智能体草稿',
    trigger: '频道里出现预算审批阻塞信号',
  });

  return (
    <section className="panel wide" aria-label="个人智能体草稿构建器">
      <PanelHeader
        icon={Workflow}
        title="个人智能体草稿构建器"
        detail="用 SignalHub 本地上下文、prompt、skill 和人工确认点设计个人智能体草稿，再提交到外部 Agent 管理系统评估。"
      />
      <div className="agent-management-summary">
        <span>目标频道 {channelName}</span>
        <span>节点 {nodes.length}</span>
        <span>校验 {validation.isValid ? '通过' : `${validation.errors.length} 项待补`}</span>
        <span>状态 {draftStatus === 'submitted' ? '已提交申请' : draftStatus === 'saved' ? '本地草稿' : '编辑中'}</span>
      </div>
      <div className="agent-directory-grid">
        {builderSections.map((section, index) => (
          <article className="agent-directory-card template" key={section}>
            <div className="agent-directory-head">
              <strong>{section}</strong>
              <Badge tone={index < 2 ? 'accent' : 'positive'}>{index + 1}</Badge>
            </div>
            <p>
              {section === '触发器'
                ? '频道里出现预算审批阻塞信号'
                : section === '上下文注入规则'
                  ? `${channelName} 可见消息、主题和来源引用`
                  : section === '人工确认'
                    ? '外部写入和提交前必须由频道管理员确认'
                    : '作为个人智能体草稿的一部分保存，不直接创建线上运行实例。'}
            </p>
          </article>
        ))}
      </div>
      <div className="package-actions">
        <button className="secondary-action" onClick={() => setIsSandboxVisible(true)} type="button">
          测试运行
          <PlayCircle size={16} aria-hidden="true" />
        </button>
        <button className="secondary-action" onClick={() => setDraftStatus('saved')} type="button">
          保存草稿
          <CheckCircle2 size={16} aria-hidden="true" />
        </button>
        <button className="primary-action" onClick={() => setDraftStatus('submitted')} type="button">
          提交到 Agent 管理系统
          <Send size={16} aria-hidden="true" />
        </button>
      </div>
      {draftStatus === 'saved' && <p className="composer-status">草稿已保存到 SignalHub 本地</p>}
      {draftStatus === 'submitted' && <p className="composer-status">已生成外部 Agent 管理系统提交申请</p>}
      {isSandboxVisible && (
        <section className="agent-template-preview" aria-label="个人智能体沙箱测试结果">
          <strong>沙箱测试</strong>
          <span>本地测试只预览上下文、输出和建议动作，不创建生产 Agent。</span>
          <StructuredList
            items={[
              ['input context used', `${channelName} / channel-message:message-sales-1 / topic-price-gap`],
              ['agent output preview', '预算审批阻塞更接近 ROI 证明不足，建议补充预算委员会反证材料。'],
              ['source refs', contextScope.sourceRefs.join('、')],
              ['action suggestions', '写入频道消息、写入文档、收集评价'],
              [
                'validation errors',
                validation.errors.length > 0 ? validation.errors.map((error) => error.code).join('、') : '无',
              ],
              ['evaluation collection preview', '采纳 / 部分采纳 / 退回，并沉淀改进建议'],
            ]}
          />
        </section>
      )}
      <div className="agent-template-preview">
        <strong>边界</strong>
        <span>
          SignalHub 保存个人智能体草稿、沙箱测试结果和提交申请；正式上线、版本生命周期和运行时治理由外部 Agent 管理系统确认。
        </span>
        <Bot size={16} aria-hidden="true" />
      </div>
    </section>
  );
}
