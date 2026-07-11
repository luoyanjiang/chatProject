import { stageAgentMonogram, stageAgentRoleClass } from '../../domain/projectStageAgents';

/**
 * 「AI 建议」列的视图模型：由工作台按「项目是否有问题」现算——只有有问题的项目才生成，
 * 无问题的项目传 undefined、留白。内容全部来自确定性事实（风险星级 / 资源压力 / 既有队列任务
 * 的原因与人工放行前提）+ 真实角色映射，不新增 AI 引擎、不伪造任何角色专属文本。
 */
export interface ProjectAiHintView {
  /** 负责该问题的环节主理角色 id（用于头像单字 + 识别色）。 */
  roleId: string;
  /** 建议类型短标签（如「跟进风险评审」）。 */
  taskLabel: string;
  /** 悬浮说明：原因 · 🔒 人工放行前提（均为确定性文本）。 */
  title: string;
  /** 点击后跳转的负责环节。 */
  scenarioKey: string;
}

/**
 * 「AI 建议」列单元格：只有当该项目被判为「有问题」（高风险 / 高资源压力 / 队列已排风险评审）
 * 时才冒头，显示负责该问题的环节主理角色 + 建议类型；无问题的项目留白。点击跳到负责环节去处理。
 */
export function ProjectAiHintCell({
  hint,
  onOpen,
}: {
  hint?: ProjectAiHintView;
  onOpen?: (hint: ProjectAiHintView) => void;
}) {
  if (!hint) {
    return (
      <span aria-hidden="true" className="project-ai-hint-none">
        —
      </span>
    );
  }

  return (
    <button className="project-ai-hint" onClick={() => onOpen?.(hint)} title={hint.title} type="button">
      <span aria-hidden="true" className={`project-ai-hint-av ${stageAgentRoleClass(hint.roleId)}`}>
        {stageAgentMonogram[hint.roleId] ?? 'AI'}
      </span>
      <span className="project-ai-hint-label">{hint.taskLabel}</span>
    </button>
  );
}
