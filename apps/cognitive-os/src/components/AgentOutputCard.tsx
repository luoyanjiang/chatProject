import { useState } from 'react';
import { Bot, CheckCircle2, ChevronDown, ChevronRight, MessageSquarePlus, MoreHorizontal, Sparkles, ThumbsUp } from 'lucide-react';

import type {
  AgentOutputAdoptionStatus,
  AgentOutputScores,
  AgentRegistrationView,
} from '../domain/agentUsage';
import type { RiskLevel } from '../domain/types';
import { Badge } from './commonUi';

export type AgentOutputConfirmationState = 'pending_human_confirmation' | 'confirmed' | 'rejected' | 'not_required';

export interface AgentOutputCardActionSuggestion {
  description: string;
  id: string;
  label: string;
  riskLevel: RiskLevel;
  status: 'pending_confirmation' | 'confirmed' | 'rejected';
}

export interface AgentOutputCardOutput {
  content: string;
  id: string;
  title: string;
}

export interface AgentOutputEvaluationPayload {
  adoptionStatus: AgentOutputAdoptionStatus;
  outputId: string;
  scores: AgentOutputScores;
}

const confirmationStateLabels: Record<AgentOutputConfirmationState, string> = {
  confirmed: '已人工确认',
  not_required: '无需确认',
  pending_human_confirmation: '等待人工确认',
  rejected: '已退回',
};

const actionStatusLabels: Record<AgentOutputCardActionSuggestion['status'], string> = {
  confirmed: '已确认',
  pending_confirmation: '待确认',
  rejected: '已退回',
};

const evaluationOptions: Array<{
  adoptionStatus: AgentOutputAdoptionStatus;
  label: string;
  scores: AgentOutputScores;
}> = [
  {
    adoptionStatus: 'accepted',
    label: '采纳',
    scores: {
      accuracy: 5,
      actionability: 5,
      contextUsage: 5,
      overallSatisfaction: 5,
      relevance: 5,
    },
  },
  {
    adoptionStatus: 'partial',
    label: '部分采纳',
    scores: {
      accuracy: 4,
      actionability: 4,
      contextUsage: 4,
      overallSatisfaction: 4,
      relevance: 4,
    },
  },
  {
    adoptionStatus: 'rejected',
    label: '退回',
    scores: {
      accuracy: 2,
      actionability: 2,
      contextUsage: 2,
      overallSatisfaction: 2,
      relevance: 2,
    },
  },
];

export function AgentOutputCard({
  actionSuggestions,
  agent,
  confirmationState,
  contextUsed,
  output,
  presentation = 'full',
  sourceRefs,
  statusMessage,
  onConfirmAction,
  onEvaluate,
  onRecommend,
  onSuggestImprovement,
}: {
  actionSuggestions: AgentOutputCardActionSuggestion[];
  agent: AgentRegistrationView;
  confirmationState: AgentOutputConfirmationState;
  contextUsed: string[];
  output: AgentOutputCardOutput;
  presentation?: 'compact' | 'full';
  sourceRefs: string[];
  statusMessage?: string;
  onConfirmAction: (actionId: string) => void;
  onEvaluate: (payload: AgentOutputEvaluationPayload) => void;
  onRecommend: (agentId: string) => void;
  onSuggestImprovement: (payload: { outputId: string; summary: string }) => void;
}) {
  const isCompactPresentation = presentation === 'compact';
  const [improvementSummary, setImprovementSummary] = useState('');
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(!isCompactPresentation);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const canSubmitImprovement = improvementSummary.trim().length > 0;
  const compactVisibleActions = isCompactPresentation ? actionSuggestions.slice(0, 2) : actionSuggestions;
  const compactOverflowActions = isCompactPresentation ? actionSuggestions.slice(2) : [];
  const detailSummaryItems = [
    `上下文 ${contextUsed.length}`,
    `来源 ${sourceRefs.length}`,
    `能力 ${agent.capabilities.length}`,
  ];

  const submitImprovement = () => {
    const summary = improvementSummary.trim();
    if (!summary) {
      return;
    }

    onSuggestImprovement({
      outputId: output.id,
      summary,
    });
    setImprovementSummary('');
  };

  return (
    <article
      aria-label={`Agent 输出：${output.title}`}
      className={isCompactPresentation ? 'agent-output-card compact' : 'agent-output-card'}
    >
      <header className="agent-output-card-header">
        <div className="agent-output-card-identity">
          <span className="agent-output-card-avatar" aria-hidden="true">
            <Bot size={17} />
          </span>
          <div>
            <strong>{agent.name}</strong>
            <span>
              {agent.source} · v{agent.version}
            </span>
          </div>
        </div>
        <div className="row-badges agent-output-card-badges">
          <Badge tone={confirmationState === 'pending_human_confirmation' ? 'warn' : 'positive'}>
            {confirmationStateLabels[confirmationState]}
          </Badge>
          <Badge tone={agent.dataAccessLevel === 'read_all' ? 'warn' : 'accent'}>{agent.dataAccessLevel}</Badge>
        </div>
      </header>

      <section className="agent-output-card-section" aria-label="Agent 输出内容">
        <h3>{output.title}</h3>
        <p>{output.content}</p>
      </section>

      {!isCompactPresentation && (
        <section className="agent-output-card-section agent-output-summary-section" aria-label="Agent 详情摘要">
          <div className="agent-output-summary-strip">
            <div className="agent-output-summary-pills" aria-label="Agent 详情摘要标签">
              {detailSummaryItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            <button
              aria-expanded={isDetailsOpen}
              aria-label={isDetailsOpen ? '收起 Agent 上下文与来源' : '查看 Agent 上下文与来源'}
              className="ghost-action compact-action agent-output-summary-toggle"
              onClick={() => setIsDetailsOpen((current) => !current)}
              type="button"
            >
              {isDetailsOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
              {isDetailsOpen ? '收起详情' : '查看详情'}
            </button>
          </div>
        </section>
      )}

      <section
        className={
          isCompactPresentation
            ? 'agent-output-card-section agent-output-actions-section compact'
            : 'agent-output-card-section agent-output-actions-section'
        }
        aria-label="Agent 建议动作"
      >
        <div className={isCompactPresentation ? 'agent-output-compact-actions-row' : 'agent-output-section-title'}>
          <CheckCircle2 size={15} aria-hidden="true" />
          <strong>建议动作</strong>
        </div>
        {isCompactPresentation ? (
          <div className="agent-output-compact-toolbar">
            <div className="agent-output-action-strip">
              {compactVisibleActions.map((action) => (
                <button
                  aria-label={action.status === 'pending_confirmation' ? `确认动作：${action.label}` : `${actionStatusLabels[action.status]}：${action.label}`}
                  className={
                    action.status === 'pending_confirmation'
                      ? 'agent-output-inline-action pending'
                      : 'agent-output-inline-action resolved'
                  }
                  disabled={action.status !== 'pending_confirmation'}
                  key={action.id}
                  onClick={() => {
                    onConfirmAction(action.id);
                    setIsActionMenuOpen(false);
                  }}
                  title={action.description}
                  type="button"
                >
                  <span>{action.status === 'pending_confirmation' ? action.label : actionStatusLabels[action.status]}</span>
                </button>
              ))}
              {compactOverflowActions.length > 0 && (
                <span className="agent-output-action-menu">
                  <button
                    aria-expanded={isActionMenuOpen}
                    aria-label="查看其他建议动作"
                    className="agent-output-inline-action more"
                    onClick={() => setIsActionMenuOpen((current) => !current)}
                    title="查看其他建议动作"
                    type="button"
                  >
                    <MoreHorizontal size={14} aria-hidden="true" />
                  </button>
                  {isActionMenuOpen && (
                    <span className="agent-output-compact-menu" role="menu" aria-label="其他建议动作">
                      {compactOverflowActions.map((action) => (
                        <button
                          aria-label={action.status === 'pending_confirmation' ? `确认动作：${action.label}` : `${actionStatusLabels[action.status]}：${action.label}`}
                          disabled={action.status !== 'pending_confirmation'}
                          key={`${action.id}-menu`}
                          onClick={() => {
                            onConfirmAction(action.id);
                            setIsActionMenuOpen(false);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          {action.status === 'pending_confirmation' ? action.label : `${actionStatusLabels[action.status]}：${action.label}`}
                        </button>
                      ))}
                    </span>
                  )}
                </span>
              )}
            </div>
            <div className="agent-output-compact-toggles">
              <button
                aria-label={isDetailsOpen ? '收起详情' : '查看详情'}
                className="ghost-action compact-action"
                onClick={() => setIsDetailsOpen((current) => !current)}
                type="button"
              >
                {isDetailsOpen ? '收起' : '详情'}
              </button>
              <button
                aria-label={isFeedbackOpen ? '收起评价' : '评价与改进'}
                className="ghost-action compact-action"
                onClick={() => setIsFeedbackOpen((current) => !current)}
                type="button"
              >
                {isFeedbackOpen ? '收起评价' : '评价'}
              </button>
            </div>
          </div>
        ) : (
          <div className="agent-output-action-grid">
            {actionSuggestions.map((action) => (
              <article className="agent-output-action" key={action.id}>
                <div>
                  <strong>{action.label}</strong>
                  <p>{action.description}</p>
                </div>
                <div className="row-badges">
                  <Badge tone={action.riskLevel === 'L0' || action.riskLevel === 'L1' ? 'neutral' : 'warn'}>
                    {action.riskLevel}
                  </Badge>
                  <Badge tone={action.status === 'pending_confirmation' ? 'warn' : 'positive'}>
                    {actionStatusLabels[action.status]}
                  </Badge>
                </div>
                <button
                  className="secondary-action compact-action"
                  disabled={action.status !== 'pending_confirmation'}
                  onClick={() => onConfirmAction(action.id)}
                  type="button"
                >
                  确认动作：{action.label}
                  <CheckCircle2 size={15} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {isDetailsOpen && (
        <>
          <section className="agent-output-card-section" aria-label="Agent 上下文与来源">
            <div className="agent-output-context-grid">
              <div>
                <strong>上下文</strong>
                <div className="agent-output-token-list">
                  {contextUsed.map((context) => (
                    <span key={context}>{context}</span>
                  ))}
                </div>
              </div>
              <div>
                <strong>来源</strong>
                <div className="agent-output-token-list">
                  {sourceRefs.map((sourceRef) => (
                    <span key={sourceRef}>{sourceRef}</span>
                  ))}
                </div>
              </div>
              <div>
                <strong>能力</strong>
                <div className="agent-output-token-list">
                  {agent.capabilities.map((capability) => (
                    <span key={capability}>{capability}</span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {isCompactPresentation && (
            <section className="agent-output-card-section" aria-label="Agent 动作说明">
              <div className="agent-output-compact-note-list">
                {actionSuggestions.map((action) => (
                  <article className="agent-output-action-note" key={`${action.id}-note`}>
                    <div>
                      <strong>{action.label}</strong>
                      <p>{action.description}</p>
                    </div>
                    <div className="row-badges">
                      <Badge tone={action.riskLevel === 'L0' || action.riskLevel === 'L1' ? 'neutral' : 'warn'}>
                        {action.riskLevel}
                      </Badge>
                      <Badge tone={action.status === 'pending_confirmation' ? 'warn' : 'positive'}>
                        {actionStatusLabels[action.status]}
                      </Badge>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {isFeedbackOpen && (
        <section className="agent-output-card-section" aria-label="Agent 输出评价">
          <div className="agent-output-section-title">
            <ThumbsUp size={15} aria-hidden="true" />
            <strong>评价与推荐</strong>
          </div>
          <div className="package-actions agent-output-evaluation-actions">
            {evaluationOptions.map((option) => (
              <button
                className="secondary-action compact-action"
                key={option.adoptionStatus}
                onClick={() =>
                  onEvaluate({
                    adoptionStatus: option.adoptionStatus,
                    outputId: output.id,
                    scores: option.scores,
                  })
                }
                type="button"
              >
                评价：{option.label}
                <ThumbsUp size={15} aria-hidden="true" />
              </button>
            ))}
            <button className="ghost-action compact-action" onClick={() => onRecommend(agent.id)} type="button">
              推荐此 Agent
              <Sparkles size={15} aria-hidden="true" />
            </button>
          </div>
          <label className="agent-output-improvement-field">
            <span>改进建议</span>
            <textarea
              aria-label="改进建议"
              onChange={(event) => setImprovementSummary(event.target.value)}
              placeholder="补充这个 Agent 应如何改进 prompt、skill、上下文或动作建议。"
              rows={3}
              value={improvementSummary}
            />
          </label>
          <button
            className="secondary-action compact-action"
            disabled={!canSubmitImprovement}
            onClick={submitImprovement}
            type="button"
          >
            提交改进建议
            <MessageSquarePlus size={15} aria-hidden="true" />
          </button>
          {statusMessage && (
            <div className="agent-output-feedback-status" role="status">
              {statusMessage}
            </div>
          )}
        </section>
      )}
    </article>
  );
}
