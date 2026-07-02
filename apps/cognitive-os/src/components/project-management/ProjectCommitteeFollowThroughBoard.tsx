import type {
  ProjectManagementCommitteeFollowThrough,
  ProjectManagementCommitteeFollowThroughAction,
} from '../../domain/projectManagementCommitteeFollowThrough';
import type { ProjectManagementScenarioKey } from '../../domain/projectPriority';

const statusLabel: Record<ProjectManagementCommitteeFollowThroughAction['status'], string> = {
  blocked: '阻塞',
  due_next: '待跟进',
  ready_to_send: '可同步',
};

const formatDueAt = (dueAt: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  }).format(new Date(dueAt));

export function ProjectCommitteeFollowThroughBoard({
  followThrough,
  onOpenScenario,
}: {
  followThrough: ProjectManagementCommitteeFollowThrough;
  onOpenScenario?: (scenario: ProjectManagementScenarioKey) => void;
}) {
  const topActions = followThrough.actions.slice(0, 6);

  return (
    <section aria-label="委员会会后动作追踪" className="project-committee-follow-through-board">
      <div className="project-execution-heading">
        <div>
          <h3>会后动作追踪</h3>
          <p>把会议决议落到项目频道、评审讨论、外部映射和复盘文档，防止纪要停在纸面。</p>
        </div>
        <strong>{followThrough.summary.minutesRef.replace('project-committee-meeting-minutes-', '#')}</strong>
      </div>
      <div className="project-committee-follow-through-summary">
        <article>
          <span>20 项动作</span>
          <strong>{followThrough.summary.totalActions}</strong>
        </article>
        <article>
          <span>阻塞</span>
          <strong>{followThrough.summary.blockedActions}</strong>
        </article>
        <article>
          <span>待跟进</span>
          <strong>{followThrough.summary.dueSoonActions}</strong>
        </article>
        <article>
          <span>可同步</span>
          <strong>{followThrough.summary.publishableActions}</strong>
        </article>
      </div>
      <div className="project-committee-follow-through-layout">
        <section aria-label="会后动作队列" className="project-committee-follow-through-actions">
          <span>会后动作队列</span>
          {topActions.map((action) => (
            <article className={`status-${action.status}`} key={action.id}>
              <div>
                <strong>{action.label}</strong>
                <button
                  aria-label={`打开动作：${action.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(action.scenario)}
                  type="button"
                >
                  打开
                </button>
              </div>
              <p>{action.prompt}</p>
              <footer>
                <span>{action.channelTarget}</span>
                <em>
                  {statusLabel[action.status]} · {formatDueAt(action.dueAt)}
                </em>
              </footer>
            </article>
          ))}
        </section>
        <section aria-label="按协作场景分流" className="project-committee-follow-through-lanes">
          {followThrough.lanes.map((lane) => (
            <button
              aria-label={`打开分流：${lane.label}`}
              className={lane.blocked > 0 ? 'has-blocked' : undefined}
              key={lane.key}
              onClick={() => onOpenScenario?.(lane.scenario)}
              type="button"
            >
              <strong>{lane.label}</strong>
              <span>{lane.actions.length} 项</span>
              <small>{lane.blocked > 0 ? `${lane.blocked} 项阻塞` : '按频道节奏同步'}</small>
            </button>
          ))}
        </section>
        <section aria-label="同步草稿" className="project-committee-follow-through-draft">
          <span>{followThrough.broadcastDraft.title}</span>
          <p>{followThrough.broadcastDraft.body}</p>
          <small>发布人 {followThrough.publishedBy}</small>
        </section>
      </div>
    </section>
  );
}
