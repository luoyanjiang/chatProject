import { CheckCircle2, CircleAlert, ShieldCheck } from 'lucide-react';

import type { IdeaRecord } from '../domain/types';

export function IdeaEvidenceSignalSummary({ idea }: { idea: IdeaRecord }) {
  const counterEvidence = idea.counterEvidence ?? [];

  return (
    <section className="idea-signal-summary" role="group" aria-label="Idea 证据信号分组">
      <article className="idea-signal-column evidence">
        <div className="channel-card-header compact">
          <CheckCircle2 size={16} aria-hidden="true" />
          <h3>支持证据</h3>
          <span>{idea.evidence.length} 条</span>
        </div>
        <div className="signal-chip-list">
          {idea.evidence.map((evidence) => (
            <div className="signal-chip" key={evidence.id}>
              <strong>{evidence.label}</strong>
              <span>强度 {Math.round(evidence.strength * 100)}/100</span>
            </div>
          ))}
        </div>
      </article>
      <article className="idea-signal-column counter-evidence">
        <div className="channel-card-header compact">
          <CircleAlert size={16} aria-hidden="true" />
          <h3>反证</h3>
          <span>{counterEvidence.length} 条</span>
        </div>
        <div className="signal-chip-list">
          {counterEvidence.length > 0 ? (
            counterEvidence.map((item) => (
              <div className="signal-chip" key={item.id}>
                <strong>{item.label}</strong>
                <span>{item.sourceMessageId ? '来自讨论消息' : '反证材料'} · 强度 {Math.round(item.strength * 100)}/100</span>
              </div>
            ))
          ) : (
            <p className="empty-inline">暂无结构化反证</p>
          )}
        </div>
      </article>
      <article className="idea-signal-column risk">
        <div className="channel-card-header compact">
          <ShieldCheck size={16} aria-hidden="true" />
          <h3>风险</h3>
          <span>{idea.risks.length} 个</span>
        </div>
        <div className="signal-chip-list">
          {idea.risks.map((risk) => (
            <div className="signal-chip" key={risk}>
              <strong>{risk}</strong>
              <span>执行约束</span>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
