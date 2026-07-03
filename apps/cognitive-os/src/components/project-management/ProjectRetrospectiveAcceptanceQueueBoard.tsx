import type {
  ProjectRetrospectiveAcceptanceQueue,
  ProjectRetrospectiveAcceptanceQueueItem,
} from '../projectRetrospectiveAcceptanceQueueModel';

const statusLabel: Record<ProjectRetrospectiveAcceptanceQueueItem['status'], string> = {
  archived: '已归档',
  blocked: '待补证',
  ready: '可验收',
  watch: '观察',
};

export function ProjectRetrospectiveAcceptanceQueueBoard({
  onExecuteItem,
  queue,
}: {
  onExecuteItem?: (item: ProjectRetrospectiveAcceptanceQueueItem) => void;
  queue: ProjectRetrospectiveAcceptanceQueue;
}) {
  return (
    <section aria-label="复盘验收调度队列" className="project-retrospective-acceptance-queue-board">
      <div className="project-retrospective-acceptance-queue-heading">
        <div>
          <h4>验收调度</h4>
          <p>用 20 项门禁把项目频道复盘文档、效果证据、经验提案和归档动作压缩成可执行队列。</p>
        </div>
        <strong>{queue.summary.blockedItems} 待补证</strong>
      </div>
      <div className="project-retrospective-acceptance-queue-summary">
        <article>
          <span>20 项验收</span>
          <strong>{queue.summary.totalItems}</strong>
        </article>
        <article>
          <span>待补证</span>
          <strong>{queue.summary.blockedItems}</strong>
        </article>
        <article>
          <span>可验收</span>
          <strong>{queue.summary.readyItems}</strong>
        </article>
        <article>
          <span>已归档</span>
          <strong>{queue.summary.archivedItems}</strong>
        </article>
      </div>
      <div className="project-retrospective-acceptance-queue-layout">
        <section aria-label="验收焦点队列" className="project-retrospective-acceptance-focus">
          <span>验收焦点队列</span>
          {queue.focusQueue.length > 0 ? (
            queue.focusQueue.map((item) => (
              <article className={`status-${item.status}`} key={item.id}>
                <div>
                  <strong>{item.label}</strong>
                  <button
                    aria-label={`处理验收项：${item.label}`}
                    className="secondary-action compact"
                    onClick={() => onExecuteItem?.(item)}
                    type="button"
                  >
                    处理
                  </button>
                </div>
                <p>{item.nextAction}</p>
                <footer>
                  <span>{item.ownerRole}</span>
                  <em>{statusLabel[item.status]}</em>
                </footer>
              </article>
            ))
          ) : (
            <article className="status-archived">
              <div>
                <strong>暂无待补证项</strong>
                <span>{queue.recommendedEntryLabel}</span>
              </div>
              <p>复盘资产已进入归档或低频抽检状态。</p>
            </article>
          )}
        </section>
        <section aria-label="验收分组" className="project-retrospective-acceptance-lanes">
          {queue.lanes.map((lane) => (
            <article className={lane.blockedCount > 0 ? 'has-gap' : undefined} key={lane.key}>
              <strong>{lane.label}</strong>
              <span>{lane.blockedCount} 待补证</span>
              <small>
                {lane.readyCount} 可验收 · {lane.watchCount} 观察 · {lane.archivedCount} 已归档
              </small>
            </article>
          ))}
        </section>
        <section aria-label="调度摘要" className="project-retrospective-acceptance-digest">
          <span>{queue.digest.title}</span>
          <p>{queue.digest.body}</p>
          <small>推荐入口：{queue.recommendedEntryLabel}</small>
        </section>
      </div>
    </section>
  );
}
