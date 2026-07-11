import { stageAgentMonogram, stageAgentRoleClass } from '../../domain/projectStageAgents';
import type { ProjectAiHintView } from './ProjectAiHintCell';

export interface ProjectAiHintDigestEntry {
  /** 稳定唯一 id（环节前缀 + 项目 id）。 */
  id: string;
  /** 项目名。 */
  projectTitle: string;
  /** 来源环节短名（项目总览 / 立项管理 / 优先级管理 / 执行监控 / 复盘管理）。 */
  environmentLabel: string;
  /** 严重度：high = P0/高风险（高风险项目 / 执行告警），normal = 常规流水线提示。 */
  priority: 'high' | 'normal';
  /** 该条建议的视图模型（角色 / 建议类型 / 说明 / 跳转环节）。 */
  hint: ProjectAiHintView;
}

interface DigestGroup {
  label: string;
  items: ProjectAiHintDigestEntry[];
}

/** 保序按环节分组：入参已按环节顺序排好，这里保持首次出现顺序聚成组。 */
function groupByEnvironment(entries: ProjectAiHintDigestEntry[]): DigestGroup[] {
  const groups: DigestGroup[] = [];
  for (const entry of entries) {
    let group = groups.find((candidate) => candidate.label === entry.environmentLabel);
    if (!group) {
      group = { items: [], label: entry.environmentLabel };
      groups.push(group);
    }
    group.items.push(entry);
  }
  return groups;
}

/**
 * 「全部 AI 建议」统一入口：把 5 个环节按例外冒出的提示收进一个可折叠列表，一屏总览+直达。
 * 默认收起、只显示条数；展开后按环节分组小标题排列，并可切换「只看 P0/高风险」。
 * 每条给出负责角色 + 项目 + 建议类型，点击跳到负责环节。纯展示，不新增 AI、不伪造建议。
 */
export function ProjectAiHintDigest({
  entries,
  expanded,
  highPriorityOnly,
  onToggle,
  onToggleHighPriorityOnly,
  onOpen,
}: {
  entries: ProjectAiHintDigestEntry[];
  expanded: boolean;
  highPriorityOnly: boolean;
  onToggle: () => void;
  onToggleHighPriorityOnly: () => void;
  onOpen: (entry: ProjectAiHintDigestEntry) => void;
}) {
  const highCount = entries.filter((entry) => entry.priority === 'high').length;
  const visible = highPriorityOnly ? entries.filter((entry) => entry.priority === 'high') : entries;
  const groups = groupByEnvironment(visible);

  return (
    <section
      aria-label="全部 AI 建议"
      className={expanded ? 'project-ai-hint-digest expanded' : 'project-ai-hint-digest collapsed'}
    >
      <button
        aria-expanded={expanded}
        className="project-ai-hint-digest-toggle"
        onClick={onToggle}
        type="button"
      >
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
        全部 AI 建议
        <span className="project-ai-hint-digest-count">{entries.length}</span>
      </button>
      {expanded ? (
        <>
          <div className="project-ai-hint-digest-filter">
            <button
              aria-pressed={highPriorityOnly}
              className="project-ai-hint-digest-filter-btn"
              onClick={onToggleHighPriorityOnly}
              type="button"
            >
              只看 P0/高风险
              <span className="project-ai-hint-digest-filter-count">{highCount}</span>
            </button>
          </div>
          {visible.length === 0 ? (
            <p className="project-ai-hint-digest-empty">
              {highPriorityOnly ? '当前没有 P0/高风险 的 AI 建议。' : '当前没有需要处理的 AI 建议。'}
            </p>
          ) : (
            <div className="project-ai-hint-digest-groups">
              {groups.map((group) => (
                <div className="project-ai-hint-digest-group" key={group.label}>
                  <h5 className="project-ai-hint-digest-group-head">
                    {group.label}
                    <span className="project-ai-hint-digest-group-count">{group.items.length}</span>
                  </h5>
                  <ul className="project-ai-hint-digest-list">
                    {group.items.map((entry) => (
                      <li key={entry.id}>
                        <button
                          className="project-ai-hint-digest-row"
                          onClick={() => onOpen(entry)}
                          title={entry.hint.title}
                          type="button"
                        >
                          <span
                            aria-hidden="true"
                            className={`project-ai-hint-av ${stageAgentRoleClass(entry.hint.roleId)}`}
                          >
                            {stageAgentMonogram[entry.hint.roleId] ?? 'AI'}
                          </span>
                          <strong className="project-ai-hint-digest-title">{entry.projectTitle}</strong>
                          {entry.priority === 'high' ? (
                            <span className="project-ai-hint-digest-p0">P0</span>
                          ) : null}
                          <span className="project-ai-hint-digest-task">{entry.hint.taskLabel}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
