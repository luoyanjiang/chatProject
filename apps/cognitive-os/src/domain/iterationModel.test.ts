import { describe, expect, it } from 'vitest';
import { deriveExecutionMonitor } from './executionMonitorModel';
import { deriveDataAnalysis } from './dataAnalysisModel';
import { deriveIterationProposals, summarizeIterations } from './iterationModel';
import type { ProjectTrackingItem } from './projectPriorityTrackingModel';

const NOW = '2026-07-06T00:00:00.000Z';

// 复用与数据分析测试相同的「健康」跟进项基线：完成度达标、无逾期/缺口、风险低、效果仍是占位（未回收）。
const makeTrackingItem = (
  overrides: Partial<ProjectTrackingItem> & Pick<ProjectTrackingItem, 'id' | 'title'>,
): ProjectTrackingItem => ({
  brdCanvasTitle: '业务需求文档',
  executionSource: '内置 List',
  owner: '项目负责人',
  channelId: 'channel-project-demo',
  requirementListSummary: '需求 List 字段：Key、标题、PRD 链接、负责人、状态。',
  requirementDone: 8,
  requirementTotal: 10,
  requirementProgress: 80,
  overdueRequirementCount: 0,
  missingOwnerRequirementCount: 0,
  missingPrdLinkRequirementCount: 0,
  requirementGaps: [],
  requirementHealthSummary: '需求 List 健康：未发现逾期、负责人或 PRD 链接缺口。',
  workflowLabel: '租户统一工作流：项目需求交付',
  launchSummary: '已完成本期需求验收，进入上线效果观察。',
  prdIssueSummary: 'PRD 核心范围、完成标准和验收口径已可支持项目跟进。',
  communicationIssueSummary: '项目频道已有讨论、文档和证据引用。',
  riskStars: 2,
  riskSummary: '当前风险可控，继续按里程碑观察。',
  effectSummary: '待项目 Owner 补充上线效果。',
  effectLink: 'https://analytics.signalhub.local/projects/demo',
  nextCheckpoint: '上线观察',
  ...overrides,
});

// 完整复现工作台调用链（同源真实数据）：先按 E1 折算健康度、按 E2 读出洞察，再折算迭代提案（E3 闭环）。
const iterate = (trackingItems: ProjectTrackingItem[]) => {
  const executionHealth = deriveExecutionMonitor({ trackingItems, now: NOW });
  const insights = deriveDataAnalysis({ executionHealth, trackingItems, now: NOW });
  return {
    executionHealth,
    insights,
    proposals: deriveIterationProposals({ insights, executionHealth, now: NOW }),
  };
};

describe('iteration model', () => {
  it('maps a deviation insight to an adjust_bet proposal feeding back to strategy', () => {
    // 落后目标 → 偏差洞察 → 调整战役提案（反哺战略拆解）。
    const { proposals } = iterate([makeTrackingItem({ id: 'p', title: '落后项目', requirementProgress: 40 })]);

    const adjust = proposals.find((proposal) => proposal.kind === 'adjust_bet');
    expect(adjust).toBeDefined();
    expect(adjust?.id).toBe('iteration-p-adjust_bet');
    expect(adjust?.sourceProjectId).toBe('p');
    expect(adjust?.sourceTitle).toBe('落后项目');
    // 提案文案引用来源偏差洞察，并指回战略拆解。
    expect(adjust?.rationale).toContain('落后目标 20pp');
    expect(adjust?.targetHint).toContain('战略拆解');
  });

  it('maps a risk insight to an escalate_risk proposal', () => {
    // 风险 5★ ≥ 关注阈值 → 风险洞察 → 升级风险提案。
    const { proposals } = iterate([
      makeTrackingItem({ id: 'p', title: '高风险项目', requirementProgress: 90, riskStars: 5 }),
    ]);

    const escalate = proposals.find((proposal) => proposal.kind === 'escalate_risk');
    expect(escalate).toBeDefined();
    expect(escalate?.id).toBe('iteration-p-escalate_risk');
    expect(escalate?.rationale).toContain('风险 5★');
    expect(escalate?.targetHint).toContain('项目跟进');
  });

  it('emits an escalate_risk proposal from blocked health even without a standalone risk insight', () => {
    // 逾期 ≥ 3 → 执行受阻（blocked），但风险星级 2★ 不单列风险洞察 → 仍应升级风险。
    const { insights, proposals } = iterate([
      makeTrackingItem({ id: 'p', title: '受阻项目', requirementProgress: 20, overdueRequirementCount: 3, riskStars: 2 }),
    ]);

    expect(insights.some((insight) => insight.category === 'risk')).toBe(false);
    const escalate = proposals.find((proposal) => proposal.kind === 'escalate_risk');
    expect(escalate).toBeDefined();
    expect(escalate?.rationale).toContain('受阻');
  });

  it('maps a strong positive effect on an on-track project to a spawn_idea proposal', () => {
    // 达标（on_track）+ 已回收真实正向效果 → 效果洞察 → 复制打法 / 新 Idea 提案。
    const { proposals } = iterate([
      makeTrackingItem({
        id: 'p',
        title: '赢面项目',
        requirementProgress: 90,
        riskStars: 2,
        effectSummary: '上线首周转化率 +12%，客服工单下降 8%。',
      }),
    ]);

    const spawn = proposals.find((proposal) => proposal.kind === 'spawn_idea');
    expect(spawn).toBeDefined();
    expect(spawn?.id).toBe('iteration-p-spawn_idea');
    expect(spawn?.rationale).toContain('效果');
    expect(spawn?.targetHint).toContain('Idea');
    // 赢面项目不产生调整/升级/归档提案。
    expect(proposals.map((proposal) => proposal.kind)).toEqual(['spawn_idea']);
  });

  it('does not spawn an idea when a real effect exists but the project is off-track', () => {
    // 有真实效果但落后目标（at_risk）→ 不复制打法（不是干净的赢面），改为调整战役。
    const { proposals } = iterate([
      makeTrackingItem({
        id: 'p',
        title: '效果但落后',
        requirementProgress: 40,
        effectSummary: '上线后指标未达预期，转化率仅 +2%。',
      }),
    ]);

    expect(proposals.some((proposal) => proposal.kind === 'spawn_idea')).toBe(false);
    expect(proposals.some((proposal) => proposal.kind === 'adjust_bet')).toBe(true);
  });

  it('maps a healthy, issue-free project (trend only) to an archive_learning proposal', () => {
    // 达标、无效果、低风险 → 只有组合趋势洞察、无任何问题 → 归档复盘提案（反哺复盘 / 知识）。
    const { proposals } = iterate([makeTrackingItem({ id: 'p', title: '健康项目', requirementProgress: 80, riskStars: 2 })]);

    expect(proposals.map((proposal) => proposal.kind)).toEqual(['archive_learning']);
    const archive = proposals.find((proposal) => proposal.kind === 'archive_learning');
    expect(archive?.id).toBe('iteration-p-archive_learning');
    expect(archive?.targetHint).toContain('复盘');
  });

  it('scales priority with the source signal strength and health severity', () => {
    // 落后更多 → 偏差信号更强 → 调整战役提案优先级更高。两者都 at_risk（同等健康严重度）。
    const far = iterate([makeTrackingItem({ id: 'far', title: '严重落后', requirementProgress: 40 })]);
    const near = iterate([makeTrackingItem({ id: 'near', title: '轻微落后', requirementProgress: 55 })]);

    const farAdjust = far.proposals.find((proposal) => proposal.kind === 'adjust_bet');
    const nearAdjust = near.proposals.find((proposal) => proposal.kind === 'adjust_bet');

    expect(farAdjust!.priority).toBeGreaterThan(nearAdjust!.priority);

    // 健康严重度加成：受阻项目的升级风险提案优先级不低于同源风险的低严重度项目。
    const blocked = iterate([
      makeTrackingItem({ id: 'b', title: '受阻高风险', requirementProgress: 20, overdueRequirementCount: 3, riskStars: 5 }),
    ]);
    const blockedEscalate = blocked.proposals.find((proposal) => proposal.kind === 'escalate_risk');
    // 受阻项目升级风险提案的优先级下界：仅由「受阻」健康严重度加成即保证 > 0（即便无风险洞察）。
    expect(blockedEscalate!.priority).toBeGreaterThanOrEqual(30);
  });

  it('keeps every priority within the 0-100 range', () => {
    const { proposals } = iterate([
      makeTrackingItem({
        id: 'p',
        title: '极端项目',
        requirementProgress: 5,
        overdueRequirementCount: 5,
        missingOwnerRequirementCount: 3,
        missingPrdLinkRequirementCount: 3,
        riskStars: 5,
        effectSummary: '上线后指标全面回落。',
      }),
    ]);

    for (const proposal of proposals) {
      expect(proposal.priority).toBeGreaterThanOrEqual(0);
      expect(proposal.priority).toBeLessThanOrEqual(100);
    }
  });

  it('produces stable ids and is fully deterministic across runs', () => {
    const items = [
      makeTrackingItem({ id: 'project-a', title: '项目 A', requirementProgress: 40, riskStars: 5 }),
      makeTrackingItem({ id: 'project-b', title: '项目 B', requirementProgress: 90, riskStars: 2 }),
    ];

    const executionHealth = deriveExecutionMonitor({ trackingItems: items, now: NOW });
    const insights = deriveDataAnalysis({ executionHealth, trackingItems: items, now: NOW });
    const first = deriveIterationProposals({ insights, executionHealth, now: NOW });
    const second = deriveIterationProposals({ insights, executionHealth, now: NOW });

    // 相同输入完全一致（幂等、可重放）。
    expect(first).toEqual(second);
    // 稳定 id：iteration-<projectId>-<kind>。
    expect(first.some((proposal) => proposal.id === 'iteration-project-a-adjust_bet')).toBe(true);
    expect(first.some((proposal) => proposal.id === 'iteration-project-a-escalate_risk')).toBe(true);
    expect(first.some((proposal) => proposal.id === 'iteration-project-b-archive_learning')).toBe(true);
    // id 全部唯一。
    expect(new Set(first.map((proposal) => proposal.id)).size).toBe(first.length);
  });

  it('summarizes proposals: counts by kind and an actionable count', () => {
    const { proposals } = iterate([
      makeTrackingItem({
        id: 'a',
        title: '问题项目',
        requirementProgress: 40,
        overdueRequirementCount: 2,
        riskStars: 5,
        effectSummary: '上线首周效果不及预期。',
      }),
      makeTrackingItem({ id: 'b', title: '健康项目', requirementProgress: 60, riskStars: 2 }),
      makeTrackingItem({
        id: 'c',
        title: '赢面项目',
        requirementProgress: 90,
        riskStars: 2,
        effectSummary: '上线首周转化率 +12%。',
      }),
    ]);

    const summary = summarizeIterations(proposals);

    // A → 调整战役 + 升级风险；B → 归档复盘；C → 复制打法。
    expect(summary.total).toBe(proposals.length);
    expect(summary.countByKind.adjust_bet).toBe(1);
    expect(summary.countByKind.escalate_risk).toBe(1);
    expect(summary.countByKind.spawn_idea).toBe(1);
    expect(summary.countByKind.archive_learning).toBe(1);
    // 可执行 = 调整战役 + 升级风险 + 复制打法（不含归档复盘）。
    expect(summary.actionableCount).toBe(3);
  });

  it('returns an empty proposal list and an all-zero summary for empty input', () => {
    const proposals = deriveIterationProposals({ insights: [], executionHealth: [], now: NOW });
    expect(proposals).toEqual([]);

    const summary = summarizeIterations([]);
    expect(summary).toEqual({
      total: 0,
      countByKind: { adjust_bet: 0, spawn_idea: 0, escalate_risk: 0, archive_learning: 0 },
      actionableCount: 0,
    });
  });
});
