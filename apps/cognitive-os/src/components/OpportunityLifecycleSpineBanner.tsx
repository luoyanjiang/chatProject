import { ArrowRight, CheckCircle2, CircleAlert, Clock } from 'lucide-react';
import { resolveIdeaLifecycleStage } from '../domain/ideaWorkspace';
import type {
  OpportunityLifecycleSpine,
  OpportunityLifecycleTargetView,
} from '../domain/opportunityLifecycle';
import { Badge } from './commonUi';

const lifecycleStepTargetView: Record<OpportunityLifecycleSpine['steps'][number]['key'], OpportunityLifecycleTargetView> = {
  handoff: 'pipeline',
  idea: 'ideas',
  insight: 'channels',
  knowledge: 'knowledge',
  package: 'package',
  production: 'workOrders',
  research: 'ideas',
  review: 'review',
};

export function OpportunityLifecycleSpineBanner({
  onAdvance,
  onOpenStep,
  spine,
}: {
  onAdvance: () => void;
  onOpenStep: (view: OpportunityLifecycleTargetView) => void;
  spine: OpportunityLifecycleSpine;
}) {
  const completionPercent = Math.round(spine.completionRatio * 100);
  const nextActionCompleted = spine.nextAction.key === 'closed_loop';

  return (
    <section className="opportunity-spine" aria-label="P0 机会闭环主线">
      <div className="opportunity-spine-header">
        <div>
          <span>P0 闭环主线</span>
          <strong>{spine.currentStep.label} · {resolveIdeaLifecycleStage(spine.resolvedIdeaStatus)}</strong>
        </div>
        <div className="opportunity-spine-progress" aria-label={`闭环完成度 ${completionPercent}%`}>
          <span style={{ width: `${completionPercent}%` }} />
        </div>
        <Badge tone={nextActionCompleted ? 'positive' : spine.currentStep.status === 'blocked' ? 'warn' : 'accent'}>
          {spine.completedCount}/{spine.steps.length}
        </Badge>
      </div>
      <div className="opportunity-spine-steps">
        {spine.steps.map((step) => {
          const targetView = lifecycleStepTargetView[step.key];
          const StepIcon = step.status === 'completed' ? CheckCircle2 : step.status === 'blocked' ? CircleAlert : Clock;

          return (
            <button
              className={`opportunity-spine-step ${step.status}`}
              key={step.key}
              onClick={() => onOpenStep(targetView)}
              title={step.description}
              type="button"
            >
              <StepIcon size={14} aria-hidden="true" />
              <span>{step.label}</span>
            </button>
          );
        })}
      </div>
      <div className="opportunity-spine-footer">
        <div>
          <span>下一步</span>
          <strong>{spine.nextAction.label}</strong>
          <p>{spine.blockers[0] ?? spine.nextAction.description}</p>
        </div>
        <button className={nextActionCompleted ? 'secondary-action' : 'primary-action'} onClick={onAdvance} type="button">
          {spine.nextAction.label}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
