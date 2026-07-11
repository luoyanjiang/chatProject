import { useState } from 'react';
import type {
  ProjectDashboardMeeting,
  ProjectDashboardModel,
  ProjectDashboardTeamMember,
  ProjectDashboardTone,
} from '../../domain/projectDashboardModel';
import {
  createProjectDashboardMeeting,
  createProjectDashboardMember,
  setProjectDashboardMeetings,
  setProjectDashboardMembers,
  useProjectDashboardOverride,
  withMemberEdits,
} from '../../domain/projectDashboardStore';

const MEMBER_PAGE_SIZE = 4;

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
  const override = useProjectDashboardOverride(model.projectId);
  const meetings = override?.meetings ?? model.meetings;
  const members = override?.members ?? model.members;

  const [editingMeetings, setEditingMeetings] = useState(false);
  const [editingMembers, setEditingMembers] = useState(false);
  const [memberPage, setMemberPage] = useState(0);

  const pageCount = Math.max(1, Math.ceil(members.length / MEMBER_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, memberPage), pageCount - 1);
  const pageStart = safePage * MEMBER_PAGE_SIZE;
  const pagedMembers = members.slice(pageStart, pageStart + MEMBER_PAGE_SIZE);

  const commitMeetings = (next: ProjectDashboardMeeting[]) => setProjectDashboardMeetings(model.projectId, next);
  const updateMeeting = (index: number, field: keyof ProjectDashboardMeeting, value: string) =>
    commitMeetings(meetings.map((meeting, idx) => (idx === index ? { ...meeting, [field]: value } : meeting)));
  const deleteMeeting = (index: number) => commitMeetings(meetings.filter((_, idx) => idx !== index));
  const addMeeting = () => {
    commitMeetings([...meetings, createProjectDashboardMeeting()]);
    setEditingMeetings(true);
  };

  const commitMembers = (next: ProjectDashboardTeamMember[]) => setProjectDashboardMembers(model.projectId, next);
  const updateMember = (
    index: number,
    edits: Partial<Pick<ProjectDashboardTeamMember, 'name' | 'roleLabel' | 'allocationLabel'>>,
  ) => commitMembers(members.map((member, idx) => (idx === index ? withMemberEdits(member, edits) : member)));
  const deleteMember = (index: number) => {
    const next = members.filter((_, idx) => idx !== index);
    commitMembers(next);
    const nextPageCount = Math.max(1, Math.ceil(next.length / MEMBER_PAGE_SIZE));
    setMemberPage((page) => Math.min(page, nextPageCount - 1));
  };
  const addMember = () => {
    const next = [...members, createProjectDashboardMember(members.length)];
    commitMembers(next);
    setEditingMembers(true);
    setMemberPage(Math.floor((next.length - 1) / MEMBER_PAGE_SIZE));
  };

  return (
    <section aria-label="项目仪表盘" className="project-dashboard">
      <header className="project-dashboard-identity">
        <div className="project-dashboard-identity-main">
          <h3>{model.title}</h3>
          <span className="project-dashboard-handle"># {model.handle}</span>
          {model.betTitle ? <span className="project-dashboard-bet">承接战役 · {model.betTitle}</span> : null}
        </div>
        <span className={`project-dashboard-health tone-${model.healthTone}`}>
          ● {model.stageLabel} · {model.healthLabel}
        </span>
      </header>

      <div className="project-dashboard-kpis">
        <div className="project-dashboard-kpi hero">
          <div
            className="project-dashboard-ring"
            style={{ background: ringBackground(model.progressPercent, model.healthTone) }}
            role="img"
            aria-label={`总体进度 ${model.progressPercent}%，需求 ${model.requirementDone}/${model.requirementTotal}`}
          >
            <div className="project-dashboard-ring-hole">
              <span className="project-dashboard-ring-value">{model.progressPercent}%</span>
              <span className="project-dashboard-ring-label">
                需求 {model.requirementDone}/{model.requirementTotal}
              </span>
            </div>
          </div>
          <div className="project-dashboard-hero-meta">
            <span className="k">总体进度</span>
            {model.targetDeltaLabel ? (
              <strong className="tone-good">{model.targetDeltaLabel}</strong>
            ) : (
              <strong>—</strong>
            )}
          </div>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">阶段</span>
          <span className="v">{model.stageLabel}</span>
          <span className="d">{model.healthLabel}</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">风险</span>
          <span className="v">{model.riskStars}★</span>
          <span className="d">{model.riskLabel}</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">效果回收</span>
          <span className={`v tone-${model.effectTone}`}>{model.effectLabel}</span>
          <span className="d">对目标达成的回写</span>
        </div>
        <div className="project-dashboard-kpi">
          <span className="k">下一节点</span>
          <span className="v small">{model.nextCheckpointLabel}</span>
        </div>
      </div>

      <div className="project-dashboard-columns">
        <div className="project-dashboard-main">
          <article className="project-dashboard-card">
            <h4>
              项目目标<span className="c">业务目标 + 关键假设</span>
            </h4>
            <div className="project-dashboard-card-in">
              <p className="project-dashboard-goal-statement">{model.goalStatement}</p>
              {model.goalMetrics.length > 0 ? (
                <div className="project-dashboard-metrics">
                  {model.goalMetrics.map((metric) => (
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
                              ? 'var(--pmw-success, #2f9e44)'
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
              {model.assumptions.length > 0 ? (
                <div className="project-dashboard-assumptions">
                  <span className="project-dashboard-subhead">关键假设</span>
                  {model.assumptions.map((assumption) => (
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
                {model.milestones.length > 0
                  ? `${model.milestones.length} · 已完成 ${model.milestones.filter((m) => m.status === 'done').length}`
                  : '尚未规划'}
              </span>
            </h4>
            <div className="project-dashboard-card-in">
              {model.milestones.length > 0 ? (
                <ol className="project-dashboard-timeline">
                  {model.milestones.map((milestone, index) => (
                    <li className="project-dashboard-milestone" key={milestone.id}>
                      <span className="project-dashboard-milestone-rail">
                        <span className={`project-dashboard-milestone-dot status-${milestone.status}`} />
                        {index < model.milestones.length - 1 ? (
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
              项目待办<span className="c">来自需求 List + 跟进动作 · {model.todos.length} 项</span>
            </h4>
            <div className="project-dashboard-card-in tight">
              {model.todos.length > 0 ? (
                model.todos.map((todo) => (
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
            <h4>
              项目团队
              <button
                className="project-dashboard-edit-toggle"
                onClick={() => setEditingMembers((value) => !value)}
                type="button"
              >
                {editingMembers ? '完成' : '编辑成员'}
              </button>
            </h4>
            <div className="project-dashboard-card-in people">
              <span className="project-dashboard-subhead">Owner</span>
              <PersonRow member={model.owner} />
              {model.partners.length > 0 ? (
                <>
                  <span className="project-dashboard-subhead">合伙人 / Sponsor</span>
                  {model.partners.map((partner) => (
                    <PersonRow member={partner} key={partner.id} />
                  ))}
                </>
              ) : null}
              <span className="project-dashboard-subhead">团队成员 · {members.length}</span>
              <div className="project-dashboard-member-list" role="list" aria-label="团队成员列表">
                {pagedMembers.length > 0 ? (
                  pagedMembers.map((member, localIndex) => {
                    const index = pageStart + localIndex;

                    return editingMembers ? (
                      <div className="project-dashboard-member-edit" role="listitem" key={member.id}>
                        <Avatar member={member} />
                        <div className="project-dashboard-member-fields">
                          <input
                            aria-label="成员姓名"
                            className="project-dashboard-input"
                            onChange={(event) => updateMember(index, { name: event.target.value })}
                            placeholder="姓名 / 角色名"
                            value={member.name}
                          />
                          <input
                            aria-label="成员职责"
                            className="project-dashboard-input"
                            onChange={(event) => updateMember(index, { roleLabel: event.target.value })}
                            placeholder="职责"
                            value={member.roleLabel}
                          />
                          <input
                            aria-label="成员投入"
                            className="project-dashboard-input alloc"
                            onChange={(event) =>
                              updateMember(index, { allocationLabel: event.target.value || undefined })
                            }
                            placeholder="投入%"
                            value={member.allocationLabel ?? ''}
                          />
                        </div>
                        <button
                          aria-label={`删除成员：${member.name}`}
                          className="project-dashboard-row-delete"
                          onClick={() => deleteMember(index)}
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div role="listitem" key={member.id}>
                        <PersonRow member={member} />
                      </div>
                    );
                  })
                ) : (
                  <p className="project-dashboard-empty">尚未登记团队成员。</p>
                )}
              </div>
              <div className="project-dashboard-member-foot">
                {pageCount > 1 ? (
                  <div className="project-dashboard-pager">
                    <button
                      aria-label="上一页成员"
                      className="project-dashboard-pager-btn"
                      disabled={safePage === 0}
                      onClick={() => setMemberPage(safePage - 1)}
                      type="button"
                    >
                      ‹
                    </button>
                    <span className="project-dashboard-pager-label">
                      第 {safePage + 1} / {pageCount} 页
                    </span>
                    <button
                      aria-label="下一页成员"
                      className="project-dashboard-pager-btn"
                      disabled={safePage >= pageCount - 1}
                      onClick={() => setMemberPage(safePage + 1)}
                      type="button"
                    >
                      ›
                    </button>
                  </div>
                ) : (
                  <span />
                )}
                {editingMembers ? (
                  <button className="project-dashboard-add" onClick={addMember} type="button">
                    ＋ 添加成员
                  </button>
                ) : null}
              </div>
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>
              例会机制
              <button
                className="project-dashboard-edit-toggle"
                onClick={() => setEditingMeetings((value) => !value)}
                type="button"
              >
                {editingMeetings ? '完成' : '编辑例会'}
              </button>
            </h4>
            <div className="project-dashboard-card-in">
              {meetings.length > 0 ? (
                meetings.map((meeting, index) =>
                  editingMeetings ? (
                    <div className="project-dashboard-meeting-edit" key={meeting.id}>
                      <div className="project-dashboard-meeting-edit-head">
                        <input
                          aria-label="例会名称"
                          className="project-dashboard-input strong"
                          onChange={(event) => updateMeeting(index, 'name', event.target.value)}
                          placeholder="例会名称"
                          value={meeting.name}
                        />
                        <button
                          aria-label={`删除例会：${meeting.name}`}
                          className="project-dashboard-row-delete"
                          onClick={() => deleteMeeting(index)}
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="project-dashboard-meeting-edit-grid">
                        <input
                          aria-label="例会节奏"
                          className="project-dashboard-input"
                          onChange={(event) => updateMeeting(index, 'cadenceLabel', event.target.value)}
                          placeholder="节奏，如 每周一 10:00"
                          value={meeting.cadenceLabel}
                        />
                        <input
                          aria-label="例会时长"
                          className="project-dashboard-input"
                          onChange={(event) => updateMeeting(index, 'durationLabel', event.target.value)}
                          placeholder="时长"
                          value={meeting.durationLabel}
                        />
                        <input
                          aria-label="参会人"
                          className="project-dashboard-input"
                          onChange={(event) => updateMeeting(index, 'attendeesLabel', event.target.value)}
                          placeholder="参会人"
                          value={meeting.attendeesLabel}
                        />
                        <input
                          aria-label="下次时间"
                          className="project-dashboard-input"
                          onChange={(event) => updateMeeting(index, 'nextLabel', event.target.value)}
                          placeholder="下次时间"
                          value={meeting.nextLabel}
                        />
                        <input
                          aria-label="议程"
                          className="project-dashboard-input wide"
                          onChange={(event) => updateMeeting(index, 'agendaLabel', event.target.value)}
                          placeholder="议程"
                          value={meeting.agendaLabel}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="project-dashboard-meeting" key={meeting.id}>
                      <div className="project-dashboard-meeting-name">{meeting.name}</div>
                      <div className="project-dashboard-meeting-cadence">
                        {meeting.cadenceLabel} · {meeting.attendeesLabel} · {meeting.durationLabel}
                      </div>
                      <div className="project-dashboard-meeting-next">
                        {meeting.nextLabel} · 议程：{meeting.agendaLabel}
                      </div>
                    </div>
                  ),
                )
              ) : (
                <p className="project-dashboard-empty">尚未配置例会机制。</p>
              )}
              {editingMeetings ? (
                <button className="project-dashboard-add" onClick={addMeeting} type="button">
                  ＋ 添加例会
                </button>
              ) : null}
            </div>
          </article>

          <article className="project-dashboard-card">
            <h4>关联</h4>
            <div className="project-dashboard-card-in relations">
              {model.relations.map((relation) => (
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
