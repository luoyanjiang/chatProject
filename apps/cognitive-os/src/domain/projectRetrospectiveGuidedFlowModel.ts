/**
 * 复盘引导流程 + 信心分（纯领域模块）。
 *
 * 借鉴 Parabol 的「分阶段引导复盘」与 Tability 的「信心分」，但两者都严格从既有确定性状态派生，
 * 不伪造进度、不伪造人工/AI 自评：
 * - 引导流程：把复盘既有的资产链（效果读数 → 复盘沉淀 → 确认回流 → 归档闭环）显式排成四个有序阶段，
 *   每个阶段的 done / active / pending / blocked 只由该项目真实的 recap / confirmation 状态决定。
 * - 信心分：据完成阶段数派生的 0–100「复盘信心分」，效果数据待补充时封顶为低分——因为结论建立在未确认数据上。
 *   它是「复盘完成度」的可判定读数，不是人工自评，展示时须诚实标注「据完成度派生」。
 *
 * 设计原则：纯函数、无副作用、可判定，与其它 project* 领域模型同风格。
 */

export type ProjectRetrospectivePhaseKey = 'recap' | 'reflect' | 'capture' | 'archive';

export type ProjectRetrospectivePhaseStatus = 'done' | 'active' | 'pending' | 'blocked';

export interface ProjectRetrospectivePhase {
  detail: string;
  key: ProjectRetrospectivePhaseKey;
  label: string;
  status: ProjectRetrospectivePhaseStatus;
}

export type ProjectRetrospectiveConfidenceBand = 'high' | 'medium' | 'low';

export interface ProjectRetrospectiveGuidedFlow {
  activePhaseKey: ProjectRetrospectivePhaseKey | null;
  completedPhaseCount: number;
  confidenceBand: ProjectRetrospectiveConfidenceBand;
  confidenceReason: string;
  confidenceScore: number;
  phases: ProjectRetrospectivePhase[];
  totalPhaseCount: number;
}

/** 引导流程只依赖这几处既有确定性状态；用最小接口而非整个 view item，便于测试与复用。 */
export interface ProjectRetrospectiveGuidedFlowInput {
  effectRecapConfirmationStatusLabel?: string;
  effectRecapSummary?: string;
  knowledgeProposalConfirmationStatusLabel?: string;
  knowledgeProposalSummary?: string;
  learningArchiveConfirmationStatusLabel?: string;
}

const EFFECT_DATA_BLOCKED_LABEL = '数据需补充';
const KNOWLEDGE_RETURN_CONFIRMED_LABEL = '确认可回流';
const LEARNING_ARCHIVED_LABEL = '已归档';

const phaseLabels: Record<ProjectRetrospectivePhaseKey, string> = {
  recap: '收集读数',
  reflect: '复盘沉淀',
  capture: '确认回流',
  archive: '归档闭环',
};

const confidenceBandLabels: Record<ProjectRetrospectiveConfidenceBand, string> = {
  high: '高',
  low: '低',
  medium: '中',
};

/** 信心分档位标签（供 UI 展示）。 */
export function projectRetrospectiveConfidenceBandLabel(band: ProjectRetrospectiveConfidenceBand): string {
  return confidenceBandLabels[band];
}

function hasText(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * 从复盘项目的真实状态派生引导流程与信心分。纯函数、可判定。
 *
 * 四阶段的 done 判定各挂在一处真实资产 / 确认状态上：
 * 1. recap：效果读数已收集，且未被判为「数据需补充」（否则 blocked——地基不牢）。
 * 2. reflect：已从读数沉淀出知识提案。
 * 3. capture：知识提案被确认「可回流」。
 * 4. archive：学习已「归档」闭环。
 * active = 第一个未完成阶段；其后为 pending；recap 被判 blocked 时该阶段即 blocked。
 */
export function buildProjectRetrospectiveGuidedFlow(
  input: ProjectRetrospectiveGuidedFlowInput,
): ProjectRetrospectiveGuidedFlow {
  const recapBlocked = input.effectRecapConfirmationStatusLabel === EFFECT_DATA_BLOCKED_LABEL;
  const recapDone = hasText(input.effectRecapSummary) && !recapBlocked;
  const reflectDone = recapDone && hasText(input.knowledgeProposalSummary);
  const captureDone =
    reflectDone && input.knowledgeProposalConfirmationStatusLabel === KNOWLEDGE_RETURN_CONFIRMED_LABEL;
  const archiveDone = captureDone && input.learningArchiveConfirmationStatusLabel === LEARNING_ARCHIVED_LABEL;

  const doneByKey: Record<ProjectRetrospectivePhaseKey, boolean> = {
    archive: archiveDone,
    capture: captureDone,
    recap: recapDone,
    reflect: reflectDone,
  };

  const order: ProjectRetrospectivePhaseKey[] = ['recap', 'reflect', 'capture', 'archive'];
  const activePhaseKey = order.find((key) => !doneByKey[key]) ?? null;

  const phaseDetail: Record<ProjectRetrospectivePhaseKey, string> = {
    archive: archiveDone
      ? '学习已归档，进入后续项目上下文。'
      : '确认回流后，在项目频道确认归档，闭合学习环。',
    capture: captureDone
      ? '知识提案已确认可回流 OntoCore。'
      : '把复盘沉淀确认为「可回流」，才可回流到知识库。',
    recap: recapBlocked
      ? '效果数据待补充，先回项目频道补证再复盘。'
      : recapDone
        ? '效果读数已收集并确认。'
        : '先收集上线效果读数（效果回收）。',
    reflect: reflectDone
      ? '已从读数沉淀出知识提案。'
      : '据效果读数沉淀经验教训，生成知识提案。',
  };

  const phases: ProjectRetrospectivePhase[] = order.map((key) => {
    let status: ProjectRetrospectivePhaseStatus;

    if (doneByKey[key]) {
      status = 'done';
    } else if (key === 'recap' && recapBlocked) {
      status = 'blocked';
    } else if (key === activePhaseKey) {
      status = 'active';
    } else {
      status = 'pending';
    }

    return { detail: phaseDetail[key], key, label: phaseLabels[key], status };
  });

  const completedPhaseCount = order.reduce((count, key) => count + (doneByKey[key] ? 1 : 0), 0);
  const totalPhaseCount = order.length;

  // 信心分：据完成阶段数派生（每阶段 25 分）。效果数据待补充时封顶 15——结论建立在未确认数据上，不可高置信。
  const rawScore = Math.round((completedPhaseCount / totalPhaseCount) * 100);
  const confidenceScore = recapBlocked ? Math.min(rawScore, 15) : rawScore;
  const confidenceBand: ProjectRetrospectiveConfidenceBand =
    confidenceScore >= 75 ? 'high' : confidenceScore >= 40 ? 'medium' : 'low';

  const confidenceReason = recapBlocked
    ? '效果数据待补充，结论尚不可信——先补证再复盘。'
    : archiveDone
      ? '四阶段全部完成、数据已确认，可高置信闭环归档。'
      : `${completedPhaseCount}/${totalPhaseCount} 阶段完成，继续推进当前阶段以提升信心。`;

  return {
    activePhaseKey,
    completedPhaseCount,
    confidenceBand,
    confidenceReason,
    confidenceScore,
    phases,
    totalPhaseCount,
  };
}
