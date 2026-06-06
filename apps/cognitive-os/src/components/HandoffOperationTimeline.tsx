import { Badge } from './commonUi';
import { formatProjectHandoffOperationStepStatus } from '../domain/handoffOperations';
import type {
  ProjectHandoffOperationStepStatus,
  ProjectHandoffOperationTimeline as ProjectHandoffOperationTimelineModel,
} from '../domain/handoffOperations';

const handoffStepTone: Record<ProjectHandoffOperationStepStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  active: 'accent',
  blocked: 'warn',
  done: 'positive',
  pending: 'neutral',
};

export function HandoffOperationTimeline({
  compact = false,
  timeline,
}: {
  compact?: boolean;
  timeline: ProjectHandoffOperationTimelineModel;
}) {
  return (
    <div className={compact ? 'handoff-operation compact' : 'handoff-operation'}>
      <div className="handoff-operation-summary">
        <div>
          <span>自动交接链路</span>
          <strong>{timeline.currentStepLabel}</strong>
        </div>
        <Badge tone={timeline.health === 'healthy' ? 'positive' : timeline.health === 'blocked' ? 'warn' : 'accent'}>
          {timeline.completedCount}/{timeline.totalCount}
        </Badge>
      </div>
      {timeline.blocker && <p className="notice-text">{timeline.blocker}</p>}
      <div className="handoff-operation-steps">
        {timeline.steps.map((step) => (
          <article className={`handoff-operation-step ${step.status}`} key={step.key}>
            <div className="handoff-operation-marker" aria-hidden="true" />
            <div>
              <strong>{step.label}</strong>
              <span>{step.detail}</span>
              {!compact && <small>{step.evidence}</small>}
            </div>
            <Badge tone={handoffStepTone[step.status]}>
              {formatProjectHandoffOperationStepStatus(step.status)}
            </Badge>
          </article>
        ))}
      </div>
    </div>
  );
}
