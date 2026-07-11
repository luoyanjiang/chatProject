import { stageAgentMonogram, stageAgentRoleClass } from '../../domain/projectStageAgents';
import type { ProjectAiHintView } from './ProjectAiHintCell';

export interface ProjectAiHintDigestEntry {
  /** 稳定唯一 id（环节前缀 + 项目 id）。 */
  id: string;
  /** 项目名。 */
  projectTitle: string;
  /** 来源环节短名（项目总览 / 立项管理 / 优先级管理 / 执行监控 / 复盘管理）。 */
  environmentLabel: string;
  /** 该条建议的视图模型（角色 / 建议类型 / 说明 / 跳转环节）。 */
  hint: ProjectAiHintView;
}

/**
 * 「全部 AI 建议」统一入口：把 5 个环节按例外冒出的提示收进一个可折叠列表，一屏总览+直达。
 * 默认收起、只显示条数；展开后每条给出来源环节 + 负责角色 + 项目 + 建议类型，点击跳到负责环节。
 * 纯展示：数据由工作台聚合传入，不新增 AI、不伪造建议。
 */
export function ProjectAiHintDigest({
  entries,
  expanded,
  onToggle,
  onOpen,
}: {
  entries: ProjectAiHintDigestEntry[];
  expanded: boolean;
  onToggle: () => void;
  onOpen: (entry: ProjectAiHintDigestEntry) => void;
}) {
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
        entries.length === 0 ? (
          <p className="project-ai-hint-digest-empty">当前没有需要处理的 AI 建议。</p>
        ) : (
          <ul className="project-ai-hint-digest-list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  className="project-ai-hint-digest-row"
                  onClick={() => onOpen(entry)}
                  title={entry.hint.title}
                  type="button"
                >
                  <span className="project-ai-hint-digest-env">{entry.environmentLabel}</span>
                  <span
                    aria-hidden="true"
                    className={`project-ai-hint-av ${stageAgentRoleClass(entry.hint.roleId)}`}
                  >
                    {stageAgentMonogram[entry.hint.roleId] ?? 'AI'}
                  </span>
                  <strong className="project-ai-hint-digest-title">{entry.projectTitle}</strong>
                  <span className="project-ai-hint-digest-task">{entry.hint.taskLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}
