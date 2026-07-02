import type {
  ProjectManagementCommitteeMeeting,
  ProjectManagementCommitteeMeetingPhase,
} from '../../domain/projectManagementCommitteeMeeting';
import type { ProjectManagementGovernanceCadenceGroupKey } from '../../domain/projectManagementGovernanceCadence';

const scenarioByGroup: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: 'handoff',
  execution_resource: 'handoff',
  intake: 'intake',
  priority_publish: 'priority',
  retrospective_learning: 'learning',
};

const renderPhaseStatus = (phase: ProjectManagementCommitteeMeetingPhase) => {
  if (phase.blocked > 0) {
    return `${phase.blocked} 个阻塞`;
  }

  return `${phase.durationMinutes} 分钟`;
};

export function ProjectCommitteeMeetingBoard({
  meeting,
  onOpenScenario,
}: {
  meeting: ProjectManagementCommitteeMeeting;
  onOpenScenario?: (scenario: string) => void;
}) {
  return (
    <section aria-label="项目委员会会议模式" className="project-committee-meeting-board">
      <div className="project-execution-heading">
        <div>
          <h3>委员会会议模式</h3>
          <p>把治理节奏转成可运行议程、决策槽和会后纪要草稿。</p>
        </div>
        <strong>{meeting.summary.totalMinutes} 分钟</strong>
      </div>
      <div className="project-committee-meeting-summary">
        <article>
          <span>20 项议程</span>
          <strong>{meeting.summary.totalSlots}</strong>
        </article>
        <article>
          <span>待决策</span>
          <strong>{meeting.summary.decisionSlots}</strong>
        </article>
        <article>
          <span>阻塞</span>
          <strong>{meeting.summary.blockedSlots}</strong>
        </article>
        <article>
          <span>阶段</span>
          <strong>{meeting.summary.phaseCount}</strong>
        </article>
      </div>
      <div className="project-committee-meeting-layout">
        <section aria-label="会议决策槽" className="project-committee-meeting-decisions">
          <span>会议决策槽</span>
          {meeting.decisionQueue.slice(0, 5).map((slot) => (
            <article className={`status-${slot.status}`} key={slot.id}>
              <div>
                <strong>{slot.label}</strong>
                <em>{slot.ownerRole}</em>
              </div>
              <small>{slot.requiredOutput}</small>
            </article>
          ))}
        </section>
        <section aria-label="会议阶段" className="project-committee-meeting-phases">
          {meeting.phases.map((phase) => (
            <article className={phase.blocked > 0 ? 'has-blocked' : undefined} key={phase.key}>
              <div>
                <strong>{phase.label}</strong>
                <button
                  aria-label={`处理会议阶段：${phase.label}`}
                  className="secondary-action compact"
                  onClick={() => onOpenScenario?.(scenarioByGroup[phase.key])}
                  type="button"
                >
                  处理
                </button>
              </div>
              <span>{renderPhaseStatus(phase)}</span>
              <small>{phase.slots.map((slot) => slot.label).join(' / ')}</small>
            </article>
          ))}
        </section>
        <section aria-label="会议纪要草稿" className="project-committee-meeting-minutes">
          <span>{meeting.minutesDraft.title}</span>
          {meeting.minutesDraft.sections.map((section) => (
            <article key={section.heading}>
              <strong>{section.heading}</strong>
              <small>{section.body}</small>
            </article>
          ))}
        </section>
      </div>
    </section>
  );
}
