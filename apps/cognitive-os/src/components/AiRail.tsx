import { ArrowRight, Bot, CheckCircle2, Clock, X } from 'lucide-react';

import { StructuredList } from './commonUi';
import type { calculateReadinessScore } from '../domain/selectors';
import type {
  AiEventPanelContext,
  AuditEvent,
  Channel,
  IdeaRecord,
  ProjectQualityGate,
} from '../domain/types';

const getAuditEventSourceRefs = (event: AuditEvent) =>
  Array.isArray(event.metadata?.sourceRefs)
    ? event.metadata.sourceRefs.filter((ref): ref is string => typeof ref === 'string' && ref.trim().length > 0)
    : [];

export function AiRail({
  selectedChannel,
  selectedIdea,
  readiness,
  qualityGate,
  auditEvents,
  eventContext,
  onClose,
  onOpenContext,
}: {
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  readiness: ReturnType<typeof calculateReadinessScore>;
  qualityGate: ProjectQualityGate;
  auditEvents: AuditEvent[];
  eventContext: AiEventPanelContext;
  onClose: () => void;
  onOpenContext: () => void;
}) {
  return (
    <>
      <div className="rail-header">
        <div className="rail-title">
          <Bot size={20} aria-hidden="true" />
          <div>
            <strong>AI 专家同事</strong>
            <span>事件触发面板</span>
          </div>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="关闭 AI 事件面板">
          <X size={17} aria-hidden="true" />
        </button>
      </div>
      <section className="rail-section">
        <h2>触发建议</h2>
        <p>{eventContext.rationale}</p>
        <div className="ai-event-context">
          <span>{eventContext.sourceLabel}</span>
          <button className="secondary-action" onClick={onOpenContext} type="button">
            {eventContext.primaryActionLabel}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className="rail-section">
        <h2>当前上下文</h2>
        <StructuredList
          items={[
            ['频道', selectedChannel.name],
            ['AI 模式', selectedChannel.aiMode],
            ['Idea', selectedIdea.title],
            ['准备度', `${readiness.overall} · ${readiness.recommendation}`],
          ]}
        />
      </section>
      <section className="rail-section">
        <h2>质量门</h2>
        <ul className="check-list">
          {qualityGate.checks.slice(0, 3).map((check) => (
            <li key={check.label}>
              {check.passed ? <CheckCircle2 size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
              {check.label}
            </li>
          ))}
        </ul>
      </section>
      <section className="rail-section">
        <h2>审计事件</h2>
        {auditEvents.length === 0 ? (
          <p>尚无人工确认动作。</p>
        ) : (
          <div className="audit-list">
            {auditEvents.map((event) => {
              const sourceRefs = getAuditEventSourceRefs(event);

              return (
                <article className="audit-row" key={event.id}>
                  <strong>{event.action}</strong>
                  <span>{event.summary}</span>
                  {sourceRefs.length > 0 && (
                    <div className="action-origin-chain audit-source-refs" aria-label={`审计来源 ${event.id}`}>
                      {sourceRefs.slice(0, 4).map((sourceRef) => (
                        <span className="source-ref-chip" key={sourceRef}>{sourceRef}</span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
