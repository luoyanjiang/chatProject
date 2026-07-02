import type {
  ProjectManagementCommitteeActionReceipt,
  ProjectManagementCommitteeActionReceipts,
} from '../../domain/projectManagementCommitteeActionReceipts';
import type { ProjectManagementScenarioKey } from '../../domain/projectPriority';

const receiptStatusLabel: Record<ProjectManagementCommitteeActionReceipt['receiptStatus'], string> = {
  acknowledged: '已确认',
  at_risk: '临期',
  escalated: '升级',
  pending: '待回执',
};

const formatReceiptDueAt = (dueAt: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  }).format(new Date(dueAt));

export function ProjectCommitteeActionReceiptBoard({
  onOpenScenario,
  receipts,
}: {
  onOpenScenario?: (scenario: ProjectManagementScenarioKey) => void;
  receipts: ProjectManagementCommitteeActionReceipts;
}) {
  const escalationItems = receipts.escalationQueue.slice(0, 5);

  return (
    <section aria-label="委员会动作回执看板" className="project-committee-action-receipt-board">
      <div className="project-execution-heading">
        <div>
          <h3>动作回执 / SLA</h3>
          <p>跟踪 Owner 是否确认会后动作，逾期自动进入升级队列，避免会议决议沉没。</p>
        </div>
        <strong>{receipts.summary.escalationActions} 升级</strong>
      </div>
      <div className="project-committee-action-receipt-summary">
        <article>
          <span>20 项回执</span>
          <strong>{receipts.summary.totalActions}</strong>
        </article>
        <article>
          <span>升级</span>
          <strong>{receipts.summary.escalationActions}</strong>
        </article>
        <article>
          <span>临期</span>
          <strong>{receipts.summary.atRiskActions}</strong>
        </article>
        <article>
          <span>已确认</span>
          <strong>{receipts.summary.acknowledgedActions}</strong>
        </article>
      </div>
      <div className="project-committee-action-receipt-layout">
        <section aria-label="升级队列" className="project-committee-action-receipt-escalations">
          <span>升级队列</span>
          {escalationItems.map((receipt) => (
            <article className={`status-${receipt.receiptStatus}`} key={receipt.id}>
              <div>
                <strong>{receipt.label}</strong>
                <button
                  aria-label={`打开回执：${receipt.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(receipt.scenario)}
                  type="button"
                >
                  打开
                </button>
              </div>
              <p>{receipt.requiredIntervention}</p>
              <footer>
                <span>{receipt.ownerRole}</span>
                <em>
                  {receiptStatusLabel[receipt.receiptStatus]} · {formatReceiptDueAt(receipt.dueAt)}
                </em>
              </footer>
            </article>
          ))}
        </section>
        <section aria-label="回执分流" className="project-committee-action-receipt-lanes">
          {receipts.lanes.map((lane) => (
            <button
              aria-label={`打开回执分流：${lane.label}`}
              className={lane.escalationCount > 0 ? 'has-escalation' : undefined}
              key={lane.key}
              onClick={() => onOpenScenario?.(lane.scenario)}
              type="button"
            >
              <strong>{lane.label}</strong>
              <span>
                {lane.escalationCount} 升级 · {lane.atRiskCount} 临期
              </span>
              <small>
                {lane.acknowledgedCount} 已确认 · {lane.pendingCount} 待回执
              </small>
            </button>
          ))}
        </section>
        <section aria-label="提醒草稿" className="project-committee-action-receipt-reminder">
          <span>{receipts.broadcastReminder.title}</span>
          <p>{receipts.broadcastReminder.body}</p>
          <small>{receipts.summary.laneCount} 个协作场景正在追踪</small>
        </section>
      </div>
    </section>
  );
}
