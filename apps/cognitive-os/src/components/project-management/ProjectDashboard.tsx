import { useState } from 'react';
import {
  PROJECT_DASHBOARD_MILESTONE_STATUS_OPTIONS,
  type ProjectDashboardGoalMetric,
  type ProjectDashboardMeeting,
  type ProjectDashboardMilestone,
  type ProjectDashboardMilestoneStatus,
  type ProjectDashboardModel,
  type ProjectDashboardTeamMember,
  type ProjectDashboardTone,
} from '../../domain/projectDashboardModel';
import {
  createProjectDashboardGoalMetric,
  createProjectDashboardMeeting,
  createProjectDashboardMember,
  createProjectDashboardMilestone,
  setProjectDashboardGoalMetrics,
  setProjectDashboardGoalStatement,
  setProjectDashboardMeetings,
  setProjectDashboardMembers,
  setProjectDashboardMilestones,
  useProjectDashboardOverride,
  withMemberEdits,
  withMilestoneEdits,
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

function EditToggle({ editing, onToggle, label }: { editing: boolean; onToggle: () => void; label: string }) {
  return (
    <button className="project-dashboard-edit-toggle" onClick={onToggle} type="button">
      {editing ? '完成' : label}
    </button>
  );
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
  const milestones = override?.milestones ?? model.milestones;
  const goalStatement = override?.goalStatement ?? model.goalStatement;
  const goalMetrics = override?.goalMetrics ?? model.goalMetrics;

  const [editingMeetings, setEditingMeetings] = useState(false);
  const [editingMembers, setEditingMembers] = useState(false);
  const [editingMilestones, setEditingMilestones] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [memberPage, setMemberPage] = useState(0);

  const pageCount = Math.max(1, Math.ceil(members.length / MEMBER_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, memberPage), pageCount - 1);
  const pageStart = safePage * MEMBER_PAGE_SIZE;
  const pagedMembers = members.slice(pageStart, pageStart + MEMBER_PAGE_SIZE);

  // meetings
  const commitMeetings = (next: ProjectDashboardMeeting[]) => setProjectDashboardMeetings(model.projectId, next);
  const updateMeeting = (index: number, field: keyof ProjectDashboardMeeting, value: string) =>
    commitMeetings(meetings.map((meeting, idx) => (idx === index ? { ...meeting, [field]: value } : meeting)));
  const deleteMeeting = (index: number) => commitMeetings(meetings.filter((_, idx) => idx !== index));
  const addMeeting = () => {
    commitMeetings([...meetings, createProjectDashboardMeeting()]);
    setEditingMeetings(true);
  };

  // members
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

  // milestones (list control)
  const commitMilestones = (next: ProjectDashboardMilestone[]) => setProjectDashboardMilestones(model.projectId, next);
  const updateMilestone = (
    index: number,
    edits: Partial<Pick<ProjectDashboardMilestone, 'title' | 'timeframe' | 'owner' | 'outcome' | 'status'>>,
  ) => commitMilestones(milestones.map((milestone, idx) => (idx === index ? withMilestoneEdits(milestone, edits) : milestone)));
  const deleteMilestone = (index: number) => commitMilestones(milestones.filter((_, idx) => idx !== index));
  const addMilestone = () => {
    commitMilestones([...milestones, createProjectDashboardMilestone()]);
    setEditingMilestones(true);
  };

  // goal
  const commitGoalMetrics = (next: ProjectDashboardGoalMetric[]) => setProjectDashboardGoalMetrics(model.projectId, next);
  const updateGoalMetric = (index: number, edits: Partial<ProjectDashboardGoalMetric>) =>
    commitGoalMetrics(goalMetrics.map((metric, idx) => (idx === index ? { ...metric, ...edits } : metric)));
  const deleteGoalMetric = (index: number) => commitGoalMetrics(goalMetrics.filter((_, idx) => idx !== index));
  const addGoalMetric = () => commitGoalMetrics([...goalMetrics, createProjectDashboardGoalMetric()]);
  const doneMilestoneCount = milestones.filter((milestone) => milestone.status === 'done').length;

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
              项目目标
              <EditToggle editing={editingGoal} label="编辑目标" onToggle={() => setEditingGoal((v) => !v)} />
            </h4>
            <div className="project-dashboard-card-in">
              {editingGoal ? (
                <textarea
                  aria-label="业务目标陈述"
                  className="project-dashboard-textarea"
                  onChange={(event) => setProjectDashboardGoalStatement(model.projectId, event.target.value)}
                  rows={2}
                  value={goalStatement}
                />
              ) : (
                <p className="project-dashboard-goal-statement">{goalStatement}</p>
              )}
              {goalMetrics.length > 0 || editingGoal ? (
                <div className="project-dashboard-metrics">
                  {goalMetrics.map((metric, index) =>
                    editingGoal ? (
                      <div className="project-dashboard-metric-edit" key={`metric-${index}`}>
                        <input
                          aria-label="指标名称"
                          className="project-dashboard-input"
                          onChange={(event) => updateGoalMetric(index, { label: event.target.value })}
                          placeholder="指标名称"
                          value={metric.label}
                        />
                        <input
                          aria-label="指标目标"
                          className="project-dashboard-input"
                          onChange={(event) => updateGoalMetric(index, { targetLabel: event.target.value })}
                          placeholder="目标，如 目标 85%"
                          value={metric.targetLabel}
                        />
                        <input
                          aria-label="指标进度百分比"
                          className="project-dashboard-input pct"
                          max={100}
                          min={0}
                          onChange={(event) =>
                            updateGoalMetric(index, { progressPercent: Number(event.target.value) || 0 })
                          }
                          type="number"
                          value={metric.progressPercent}
                        />
                        <label className="project-dashboard-measured">
                          <input
                            checked={metric.measured}
                            onChange={(event) => updateGoalMetric(index, { measured: event.target.checked })}
                            type="checkbox"
                          />
                          实测
                        </label>
                        <button
                          aria-label={`删除指标：${metric.label}`}
                          className="project-dashboard-row-delete"
                          onClick={() => deleteGoalMetric(index)}
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="project-dashboard-metric" key={`metric-${index}`}>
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
                    ),
                  )}
                  {editingGoal ? (
                    <button className="project-dashboard-add" onClick={addGoalMetric} type="button">
                      ＋ 添加指标
                    </button>
                  ) : (
                    <p className="project-dashboard-note-faint">
                      效果待上线回写 · 数值口径与「战役达成成效盘」一致
                    </p>
                  )}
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
                {milestones.length > 0 ? `${milestones.length} · 已完成 ${doneMilestoneCount}` : '尚未规划'}
              </span>
              <EditToggle
                editing={editingMilestones}
                label="编辑里程碑"
                onToggle={() => setEditingMilestones((v) => !v)}
              />
            </h4>
            <div className="project-dashboard-card-in">
              <div className="project-dashboard-milestone-table" role="table" aria-label="里程碑列表">
                <div className="project-dashboard-milestone-row head" role="row">
                  <span role="columnheader">里程碑</span>
                  <span role="columnheader">时间</span>
                  <span role="columnheader">负责人</span>
                  <span role="columnheader">状态</span>
                  {editingMilestones ? <span role="columnheader" aria-label="操作" /> : null}
                </div>
                {milestones.length > 0 ? (
                  milestones.map((milestone, index) =>
                    editingMilestones ? (
                      <div className="project-dashboard-milestone-row edit" role="row" key={milestone.id}>
                        <input
                          aria-label="里程碑名称"
                          className="project-dashboard-input"
                          onChange={(event) => updateMilestone(index, { title: event.target.value })}
                          value={milestone.title}
                        />
                        <input
                          aria-label="里程碑时间"
                          className="project-dashboard-input"
                          onChange={(event) => updateMilestone(index, { timeframe: event.target.value })}
                          value={milestone.timeframe}
                        />
                        <input
                          aria-label="里程碑负责人"
                          className="project-dashboard-input"
                          onChange={(event) => updateMilestone(index, { owner: event.target.value })}
                          value={milestone.owner}
                        />
                        <select
                          aria-label="里程碑状态"
                          className="project-dashboard-select"
                          onChange={(event) =>
                            updateMilestone(index, { status: event.target.value as ProjectDashboardMilestoneStatus })
                          }
                          value={milestone.status}
                        >
                          {PROJECT_DASHBOARD_MILESTONE_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <button
                          aria-label={`删除里程碑：${milestone.title}`}
                          className="project-dashboard-row-delete"
                          onClick={() => deleteMilestone(index)}
                          type="button"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="project-dashboard-milestone-row" role="row" key={milestone.id}>
                        <span className="project-dashboard-milestone-cell-title">{milestone.title}</span>
                        <span className="project-dashboard-milestone-cell-meta">{milestone.timeframe}</span>
                        <span className="project-dashboard-milestone-cell-meta">{milestone.owner}</span>
                        <span>
                          <span className={`project-dashboard-status status-${milestone.status}`}>
                            {milestone.statusLabel}
                          </span>
                        </span>
                      </div>
                    ),
                  )
                ) : (
                  <p className="project-dashboard-empty">尚未规划里程碑，可从立项包与排期同步。</p>
                )}
              </div>
              {editingMilestones ? (
                <button className="project-dashboard-add" onClick={addMilestone} type="button">
                  ＋ 添加里程碑
                </button>
              ) : null}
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
              <EditToggle editing={editingMembers} label="编辑成员" onToggle={() => setEditingMembers((v) => !v)} />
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
              <EditToggle editing={editingMeetings} label="编辑例会" onToggle={() => setEditingMeetings((v) => !v)} />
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
