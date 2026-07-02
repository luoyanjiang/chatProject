import type {
  ProjectManagementCommitteeClosureEvidence,
  ProjectManagementCommitteeClosureEvidenceItem,
} from '../../domain/projectManagementCommitteeClosureEvidence';
import type { ProjectManagementScenarioKey } from '../../domain/projectPriority';

const closureStatusLabel: Record<ProjectManagementCommitteeClosureEvidenceItem['closureStatus'], string> = {
  archive_ready: '可归档',
  evidence_required: '待补证',
  monitoring: '观察',
};

export function ProjectCommitteeClosureEvidenceBoard({
  closure,
  onOpenScenario,
}: {
  closure: ProjectManagementCommitteeClosureEvidence;
  onOpenScenario?: (scenario: ProjectManagementScenarioKey) => void;
}) {
  const evidenceItems = closure.evidenceQueue.slice(0, 6);

  return (
    <section aria-label="委员会处置闭环证据" className="project-committee-closure-evidence-board">
      <div className="project-execution-heading">
        <div>
          <h3>闭环证据</h3>
          <p>把处置动作沉淀成可检查证据、场景分流和归档摘要，支撑后续复盘与经验回流。</p>
        </div>
        <strong>{closure.summary.evidenceRequiredItems} 待补证</strong>
      </div>
      <div className="project-committee-closure-evidence-summary">
        <article>
          <span>20 项证据</span>
          <strong>{closure.summary.totalItems}</strong>
        </article>
        <article>
          <span>待补证</span>
          <strong>{closure.summary.evidenceRequiredItems}</strong>
        </article>
        <article>
          <span>观察</span>
          <strong>{closure.summary.monitorItems}</strong>
        </article>
        <article>
          <span>可归档</span>
          <strong>{closure.summary.archiveReadyItems}</strong>
        </article>
      </div>
      <div className="project-committee-closure-evidence-layout">
        <section aria-label="证据缺口队列" className="project-committee-closure-evidence-queue">
          <span>证据缺口队列</span>
          {evidenceItems.map((item) => (
            <article className={`status-${item.closureStatus}`} key={item.id}>
              <div>
                <strong>{item.label}</strong>
                <button
                  aria-label={`打开证据：${item.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(item.scenario)}
                  type="button"
                >
                  打开
                </button>
              </div>
              <p>{item.evidenceChecklist.join(' / ')}</p>
              <footer>
                <span>{item.ownerRole}</span>
                <em>{closureStatusLabel[item.closureStatus]}</em>
              </footer>
            </article>
          ))}
        </section>
        <section aria-label="证据分流" className="project-committee-closure-evidence-lanes">
          {closure.lanes.map((lane) => (
            <button
              aria-label={`打开证据分流：${lane.label}`}
              className={lane.evidenceRequiredCount > 0 ? 'has-gap' : undefined}
              key={lane.key}
              onClick={() => onOpenScenario?.(lane.scenario)}
              type="button"
            >
              <strong>{lane.label}</strong>
              <span>{lane.evidenceRequiredCount} 待补证</span>
              <small>{lane.archiveReadyCount} 可归档</small>
            </button>
          ))}
        </section>
        <section aria-label="归档摘要" className="project-committee-closure-evidence-digest">
          <span>{closure.digest.title}</span>
          <p>{closure.digest.body}</p>
          <small>生成 {closure.generatedBy}</small>
        </section>
      </div>
    </section>
  );
}
