import { useState } from 'react';
import { Bot, CheckCircle2, MessageSquarePlus, Sparkles, ThumbsUp } from 'lucide-react';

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
  sourceRefs,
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
  sourceRefs: string[];
  onConfirmAction: (actionId: string) => void;
  onEvaluate: (payload: AgentOutputEvaluationPayload) => void;
  onRecommend: (agentId: string) => void;
  onSuggestImprovement: (payload: { outputId: string; summary: string }) => void;
}) {
  const [improvementSummary, setImprovementSummary] = useState('');
  const canSubmitImprovement = improvementSummary.trim().length > 0;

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
    <article className="agent-output-card" aria-label={`Agent 输出：${output.title}`}>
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

      <section className="agent-output-card-section" aria-label="Agent 建议动作">
        <div className="agent-output-section-title">
          <CheckCircle2 size={15} aria-hidden="true" />
          <strong>建议动作</strong>
        </div>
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
      </section>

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
      </section>
    </article>
  );
}
