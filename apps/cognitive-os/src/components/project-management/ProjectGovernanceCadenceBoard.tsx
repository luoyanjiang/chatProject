import type {
  ProjectManagementGovernanceCadence,
  ProjectManagementGovernanceCadenceGroupKey,
  ProjectManagementGovernanceCadenceStatus,
} from '../../domain/projectManagementGovernanceCadence';

const scenarioByGroup: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: 'handoff',
  execution_resource: 'handoff',
  intake: 'intake',
  priority_publish: 'priority',
  retrospective_learning: 'learning',
};

const statusLabelByStatus: Record<ProjectManagementGovernanceCadenceStatus, string> = {
  attention: '需确认',
  blocked: '阻塞',
  ready: '就绪',
};

export function ProjectGovernanceCadenceBoard({
  cadence,
  onOpenScenario,
}: {
  cadence: ProjectManagementGovernanceCadence;
  onOpenScenario?: (scenario: string) => void;
}) {
  return (
    <section aria-label="项目治理节奏中心" className="project-governance-cadence-board">
      <div className="project-execution-heading">
        <div>
          <h3>治理节奏中心</h3>
          <p>把项目组合例会前的 20 项检查压缩成议程、阻塞和责任人。</p>
        </div>
        <strong>{cadence.summary.readinessScore}% 就绪</strong>
      </div>
      <div className="project-governance-cadence-summary">
        <div>
          <span>20 项</span>
          <strong>{cadence.summary.total}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>{cadence.summary.blocked}</strong>
        </div>
        <div>
          <span>需确认</span>
          <strong>{cadence.summary.attention}</strong>
        </div>
        <p>{cadence.summary.nextMeetingFocus}</p>
      </div>
      <div className="project-governance-cadence-layout">
        <section aria-label="会前议程" className="project-governance-cadence-agenda">
          <span>会前议程</span>
          {cadence.agenda.map((item) => (
            <article className={`status-${item.status}`} key={item.id}>
              <div>
                <strong>{item.label}</strong>
                <em>{statusLabelByStatus[item.status]}</em>
              </div>
              <small>{item.summary}</small>
              <span>{item.ownerRole}</span>
            </article>
          ))}
        </section>
        <section aria-label="治理组" className="project-governance-cadence-groups">
          {cadence.groups.map((group) => (
            <article className={group.blocked > 0 ? 'has-blocked' : group.attention > 0 ? 'has-attention' : 'is-ready'} key={group.key}>
              <div>
                <strong>{group.label}</strong>
                <button
                  aria-label={`处理治理组：${group.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(scenarioByGroup[group.key])}
                  type="button"
                >
                  处理
                </button>
              </div>
              <dl>
                <div>
                  <dt>阻塞</dt>
                  <dd>{group.blocked}</dd>
                </div>
                <div>
                  <dt>确认</dt>
                  <dd>{group.attention}</dd>
                </div>
                <div>
                  <dt>就绪</dt>
                  <dd>{group.ready}</dd>
                </div>
              </dl>
              <small>{group.items.map((item) => item.label).join(' / ')}</small>
            </article>
          ))}
        </section>
      </div>
    </section>
  );
}
