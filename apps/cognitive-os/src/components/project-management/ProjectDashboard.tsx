import type {
  ProjectDashboardModel,
  ProjectDashboardTeamMember,
  ProjectDashboardTone,
} from '../../domain/projectDashboardModel';

const TONE_COLOR: Record<ProjectDashboardTone, string> = {
  good: 'var(--pmw-success, #2f9e44)',
  warning: 'var(--pmw-warning, #9a6b12)',
  critical: 'var(--pmw-danger, #c9382e)',
  neutral: 'var(--pmw-faint, #9a9ea6)',
};

function ringBackground(percent: number, tone: ProjectDashboardTone): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const color = TONE_COLOR[tone];

  return `conic-gradient(${color} 0 ${clamped}%, var(--pmw-border2, #eeeef1) ${clamped}% 100%)`;
}

function Avatar({ member }: { member: ProjectDashboardTeamMember }) {
  return (
    <span className="project-dashboard-avatar" style={{ background: member.accent }} aria-hidden="true">
      {member.initial}
    </span>
  );
}

function PersonRow({ member }: { member: ProjectDashboardTeamMember }) {
  return (
    <div className="project-dashboard-person">
      <Avatar member={member} />
      <span className="project-dashboard-person-main">
        <span className="project-dashboard-person-name">{member.name}</span>
        <span className="project-dashboard-person-role">{member.roleLabel}</span>
      </span>
      {member.allocationLabel ? (
        <span className="project-dashboard-person-alloc">{member.allocationLabel}</span>
      ) : null}
    </div>
  );
}

export function ProjectDashboard({
  model,
  onOpenRelation,
}: {
  model: ProjectDashboardModel;
  onOpenRelation?: (relationKey: string) => void;
}) {
  const {
    title,
    handle,
    betTitle,
    stageLabel,
    healthLabel,
    healthTone,
    progressPercent,
    requirementDone,
    requirementTotal,
    targetDeltaLabel,
    riskStars,
    riskLabel,
    effectLabel,
    effectTone,
    nextCheckpointLabel,
    goalStatement,
    goalMetrics,
    assumptions,
    milestones,
    todos,
    owner,
    partners,
    members,
    meetings,
    relations,
  } = model;

  return (
    <section aria-label="项目仪表盘" className="project-dashboard">
      <header className="project-dashboard-identity">
        <div className="project-dashboard-identity-main">
          <h3>{title}</h3>
          <span className="project-dashboard-handle"># {handle}</span>
          {betTitle ? <span className="project-dashboard-bet">承接战役 · {betTitle}</span> : null}
        </div>
        <span className={`project-dashboard-health tone-${healthTone}`}>
          ● {stageLabel} · {healthLabel}
        </span>
      </header>

      <div className="project-dashboard-kpis">
        <div className="project-dashboard-kpi hero">
          <div
            className="project-dashboard-ring"
            style={{ background: ringBackground(progressPercent, healthTone) }}
            role="img"
            aria-label={`总体进度 ${progressPercent}%，需求 ${requirementDone}/${requirementTotal}`}
          >
            <div className="project-dashboard-ring-hole">
              <span className="project-dashboard-ring-value">{progressPercent}%</span>
              <span className="project-dashboard-ring-label">
                需求 {requirementDone}/{requirementTotal}
              </span>
            </div>
          </div>
          <div className="project-dashboard-hero-meta">
            <span className="k">总体进度</span>
            {targetDeltaLabel ? <strong className="tone-good">{targetDeltaLabel}</strong> : <strong>—</strong>}
          </div>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">阶段</span>
          <span className="v">{stageLabel}</span>
          <span className="d">{healthLabel}</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">风险</span>
          <span className="v">{riskStars}★</span>
          <span className="d">{riskLabel}</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">效果回收</span>
          <span className={`v tone-${effectTone}`}>{effectLabel}</span>
          <span className="d">对目标达成的回写</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">下一节点</span>
          <span className="v small">{nextCheckpointLabel}</span>
        </div>
      </div>

      <div className="project-dashboard-columns">
        <div className="project-dashboard-main">
          <article className="project-dashboard-card">
            <h4>
              项目目标<span className="c">业务目标 + 关键假设</span>
            </h4>
            <div className="project-dashboard-card-in">
              <p className="project-dashboard-goal-statement">{goalStatement}</p>
              {goalMetrics.length > 0 ? (
                <div className="project-dashboard-metrics">
                  {goalMetrics.map((metric) => (
                    <div className="project-dashboard-metric" key={metric.label}>
                      <div className="project-dashboard-metric-head">
                        <b>{metric.label}</b>
                        <em>{metric.targetLabel}</em>
                      </div>
                      <div className="project-dashboard-metric-bar">
                        <i
                          style={{
                            width: `${Math.max(0, Math.min(100, metric.progressPercent))}%`,
                            background: metric.measured
                              ? 'var(--pmw-positive, #2f9e44)'
                              : 'var(--pmw-warning, #9a6b12)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  <p className="project-dashboard-note-faint">
                    效果待上线回写 · 数值口径与「战役达成成效盘」一致
                  </p>
                </div>
              ) : null}
              {assumptions.length > 0 ? (
                <div className="project-dashboard-assumptions">
                  <span className="project-dashboard-subhead">关键假设</span>
                  {assumptions.map((assumption) => (
                    <div className="project-dashboard-assumption" key={assumption.statement}>
                      <span className={`project-dashboard-assumption-tag outcome-${assumption.outcome}`}>
                        {assumption.outcomeLabel}
                      </span>
                      <span>{assumption.statement}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>
              里程碑
              <span className="c">
                {milestones.length > 0
                  ? `${milestones.length} · 已完成 ${milestones.filter((m) => m.status === 'done').length}`
                  : '尚未规划'}
              </span>
            </h4>
            <div className="project-dashboard-card-in">
              {milestones.length > 0 ? (
                <ol className="project-dashboard-timeline">
                  {milestones.map((milestone, index) => (
                    <li className="project-dashboard-milestone" key={milestone.id}>
                      <span className="project-dashboard-milestone-rail">
                        <span className={`project-dashboard-milestone-dot status-${milestone.status}`} />
                        {index < milestones.length - 1 ? (
                          <span className="project-dashboard-milestone-line" />
                        ) : null}
                      </span>
                      <span className="project-dashboard-milestone-body">
                        <span className="project-dashboard-milestone-title">
                          {milestone.title}
                          <span className={`project-dashboard-status status-${milestone.status}`}>
                            {milestone.statusLabel}
                          </span>
                        </span>
                        <span className="project-dashboard-milestone-meta">
                          {milestone.timeframe} · {milestone.owner}
                        </span>
                        <span className="project-dashboard-milestone-outcome">{milestone.outcome}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="project-dashboard-empty">尚未规划里程碑，可从立项包与排期同步。</p>
              )}
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>
              项目待办<span className="c">来自需求 List + 跟进动作 · {todos.length} 项</span>
            </h4>
            <div className="project-dashboard-card-in tight">
              {todos.length > 0 ? (
                todos.map((todo) => (
                  <div className="project-dashboard-todo" key={todo.id}>
                    <span className="project-dashboard-todo-check" aria-hidden="true" />
                    <span className="project-dashboard-todo-main">
                      <span className="project-dashboard-todo-title">{todo.title}</span>
                      <span className="project-dashboard-todo-meta">{todo.meta}</span>
                    </span>
                    <span className={`project-dashboard-due due-${todo.dueTone}`}>{todo.dueLabel}</span>
                  </div>
                ))
              ) : (
                <p className="project-dashboard-empty">暂无待办，需求全部完成或尚未拆解。</p>
              )}
            </div>
          </article>
        </div>

        <div className="project-dashboard-rail">
          <article className="project-dashboard-card">
            <h4>项目团队</h4>
            <div className="project-dashboard-card-in people">
              <span className="project-dashboard-subhead">Owner</span>
              <PersonRow member={owner} />
              {partners.length > 0 ? (
                <>
                  <span className="project-dashboard-subhead">合伙人 / Sponsor</span>
                  {partners.map((partner) => (
                    <PersonRow member={partner} key={partner.id} />
                  ))}
                </>
              ) : null}
              {members.length > 0 ? (
                <>
                  <span className="project-dashboard-subhead">团队成员 · {members.length}</span>
                  {members.map((member) => (
                    <PersonRow member={member} key={member.id} />
                  ))}
                </>
              ) : (
                <p className="project-dashboard-empty">尚未登记团队成员。</p>
              )}
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>例会机制</h4>
            <div className="project-dashboard-card-in">
              {meetings.length > 0 ? (
                meetings.map((meeting) => (
                  <div className="project-dashboard-meeting" key={meeting.id}>
                    <div className="project-dashboard-meeting-name">{meeting.name}</div>
                    <div className="project-dashboard-meeting-cadence">
                      {meeting.cadenceLabel} · {meeting.attendeesLabel} · {meeting.durationLabel}
                    </div>
                    <div className="project-dashboard-meeting-next">
                      {meeting.nextLabel} · 议程：{meeting.agendaLabel}
                    </div>
                  </div>
                ))
              ) : (
                <p className="project-dashboard-empty">尚未配置例会机制。</p>
              )}
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>关联</h4>
            <div className="project-dashboard-card-in relations">
              {relations.map((relation) => (
                <button
                  className="project-dashboard-relation"
                  key={relation.key}
                  onClick={() => onOpenRelation?.(relation.key)}
                  type="button"
                >
                  <span aria-hidden="true">{relation.icon}</span>
                  <span className="project-dashboard-relation-label">{relation.label}</span>
                  <span className="project-dashboard-relation-hint">{relation.hint}</span>
                </button>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
