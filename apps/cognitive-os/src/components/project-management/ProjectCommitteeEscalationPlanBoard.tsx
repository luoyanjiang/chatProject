import type {
  ProjectManagementCommitteeEscalationIntervention,
  ProjectManagementCommitteeEscalationPlan,
} from '../../domain/projectManagementCommitteeEscalationPlan';
import type { ProjectManagementScenarioKey } from '../../domain/projectPriority';

const interventionLevelLabel: Record<ProjectManagementCommitteeEscalationIntervention['interventionLevel'], string> = {
  committee_escalation: '委员会升级',
  owner_nudge: 'Owner 确认',
  resolved: '已闭环',
  watch: '观察',
};

const actionModeLabel: Record<ProjectManagementCommitteeEscalationIntervention['actionMode'], string> = {
  archive_note: '归档',
  scheduled_check: '巡检',
  sync_huddle: '同步会',
  thread_reminder: '线程提醒',
};

export function ProjectCommitteeEscalationPlanBoard({
  onOpenScenario,
  plan,
}: {
  onOpenScenario?: (scenario: ProjectManagementScenarioKey) => void;
  plan: ProjectManagementCommitteeEscalationPlan;
}) {
  const immediateItems = plan.immediateQueue.slice(0, 6);

  return (
    <section aria-label="委员会升级处置计划" className="project-committee-escalation-plan-board">
      <div className="project-execution-heading">
        <div>
          <h3>升级处置计划</h3>
          <p>把临期和逾期回执转成 PMO 可执行动作，明确处置方式、场景入口和下一步。</p>
        </div>
        <strong>{plan.summary.committeeEscalations} 委员会</strong>
      </div>
      <div className="project-committee-escalation-plan-summary">
        <article>
          <span>20 项处置</span>
          <strong>{plan.summary.totalInterventions}</strong>
        </article>
        <article>
          <span>委员会</span>
          <strong>{plan.summary.committeeEscalations}</strong>
        </article>
        <article>
          <span>Owner</span>
          <strong>{plan.summary.atRiskInterventions}</strong>
        </article>
        <article>
          <span>观察</span>
          <strong>{plan.summary.watchInterventions}</strong>
        </article>
      </div>
      <div className="project-committee-escalation-plan-layout">
        <section aria-label="立即处置" className="project-committee-escalation-plan-immediate">
          <span>立即处置</span>
          {immediateItems.map((intervention) => (
            <article className={`level-${intervention.interventionLevel}`} key={intervention.id}>
              <div>
                <strong>{intervention.label}</strong>
                <button
                  aria-label={`打开处置：${intervention.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(intervention.scenario)}
                  type="button"
                >
                  打开
                </button>
              </div>
              <p>{intervention.nextStep}</p>
              <footer>
                <span>{intervention.ownerRole}</span>
                <em>
                  {interventionLevelLabel[intervention.interventionLevel]} · {actionModeLabel[intervention.actionMode]}
                </em>
              </footer>
            </article>
          ))}
        </section>
        <section aria-label="处置分流" className="project-committee-escalation-plan-lanes">
          {plan.lanes.map((lane) => (
            <button
              aria-label={`打开处置分流：${lane.label}`}
              className={lane.immediateCount > 0 ? 'has-immediate' : undefined}
              key={lane.key}
              onClick={() => onOpenScenario?.(lane.scenario)}
              type="button"
            >
              <strong>{lane.label}</strong>
              <span>{lane.immediateCount} 项立即处置</span>
              <small>{lane.interventions.length} 项总处置</small>
            </button>
          ))}
        </section>
        <section aria-label="处置摘要" className="project-committee-escalation-plan-digest">
          <span>{plan.digest.title}</span>
          <p>{plan.digest.body}</p>
          <small>生成 {plan.generatedBy}</small>
        </section>
      </div>
    </section>
  );
}
