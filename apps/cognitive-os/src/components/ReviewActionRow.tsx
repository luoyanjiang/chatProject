import { Badge } from './commonUi';
import type { LearningReviewAction } from '../domain/types';

export function ReviewActionRow({
  action,
  isPromoted,
  onPromoteAction,
}: {
  action: LearningReviewAction;
  isPromoted: boolean;
  onPromoteAction: (actionId: string) => void;
}) {
  return (
    <article className="review-action-row">
      <div>
        <div className="candidate-meta">
          <Badge tone="accent">{action.priority}</Badge>
          <Badge tone={action.riskLevel === 'L0' ? 'neutral' : 'warn'}>{action.riskLevel}</Badge>
        </div>
        <h3>{action.title}</h3>
        <p>{action.rationale}</p>
      </div>
      <button
        className="secondary-action"
        disabled={isPromoted}
        onClick={() => onPromoteAction(action.id)}
        type="button"
      >
        {isPromoted ? '已进入行动队列' : '推进行动队列'}
      </button>
    </article>
  );
}
