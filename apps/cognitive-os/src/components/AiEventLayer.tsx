import { Bot } from 'lucide-react';

import { AiRail } from './AiRail';
import type { calculateReadinessScore } from '../domain/selectors';
import type {
  AiEventPanelContext,
  AuditEvent,
  Channel,
  IdeaRecord,
  ProjectQualityGate,
} from '../domain/types';

export function AiEventLayer({
  auditEvents,
  eventContext,
  isDrawerVisible,
  isToastVisible,
  qualityGate,
  readiness,
  selectedChannel,
  selectedIdea,
  triggerCount,
  onClose,
  onOpen,
  onOpenContext,
}: {
  auditEvents: AuditEvent[];
  eventContext: AiEventPanelContext;
  isDrawerVisible: boolean;
  isToastVisible: boolean;
  qualityGate: ProjectQualityGate;
  readiness: ReturnType<typeof calculateReadinessScore>;
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  triggerCount: number;
  onClose: () => void;
  onOpen: () => void;
  onOpenContext: () => void;
}) {
  return (
    <>
      {isToastVisible && (
        <button
          aria-label="打开 AI 事件通知"
          className="ai-event-toast"
          onClick={onOpen}
          type="button"
        >
          <Bot size={17} aria-hidden="true" />
          <span>{eventContext.sourceLabel}</span>
          <strong>{eventContext.primaryActionLabel}</strong>
          <small>{triggerCount} 个事件</small>
        </button>
      )}

      {isDrawerVisible && (
        <aside className="ai-event-drawer" aria-label="AI 事件面板">
          <AiRail
            selectedChannel={selectedChannel}
            selectedIdea={selectedIdea}
            readiness={readiness}
            qualityGate={qualityGate}
            auditEvents={auditEvents}
            eventContext={eventContext}
            onClose={onClose}
            onOpenContext={onOpenContext}
          />
        </aside>
      )}
    </>
  );
}
