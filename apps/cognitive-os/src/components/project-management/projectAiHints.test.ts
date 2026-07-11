import { describe, expect, it } from 'vitest';

import {
  buildIntakeMaterialHint,
  buildMonitoringAlertHint,
  buildOverviewRiskHint,
  buildPriorityCalibrationHint,
  buildRetrospectiveEvidenceHint,
} from './projectAiHints';

describe('buildOverviewRiskHint（项目总览 · 有风险才冒提示）', () => {
  it('无风险（低星 / normal / 非高压 / 无队列风险任务）时不冒提示', () => {
    expect(
      buildOverviewRiskHint({
        riskStars: 2,
        riskLevel: 'normal',
        resourcePressure: 'medium',
        resourcePressureLabel: '中压力',
      }),
    ).toBeUndefined();
  });

  it('风险≥4 星时冒提示，归因到跟进风险评审（反方审查员），兜底用可见风险事实', () => {
    const hint = buildOverviewRiskHint({
      riskStars: 5,
      riskLevel: 'normal',
      resourcePressure: 'high',
      resourcePressureLabel: '高压力',
    });
    expect(hint?.roleId).toBe('agent-role-devils-advocate');
    expect(hint?.taskLabel).toBe('跟进风险评审');
    expect(hint?.scenarioKey).toBe('handoff');
    expect(hint?.title).toContain('风险 5 星 · 高压力');
    expect(hint?.title).toContain('🔒');
  });

  it('有队列风险任务时用它的真实原因与放行前提', () => {
    const hint = buildOverviewRiskHint({
      riskStars: 2,
      riskLevel: 'normal',
      resourcePressure: 'medium',
      resourcePressureLabel: '中压力',
      queueRiskReview: { reason: '项目已有进度但缺少上线效果回收。', confirmation: 'PMO 确认后再落库。' },
    });
    expect(hint).toBeDefined();
    expect(hint?.title).toContain('缺少上线效果回收');
    expect(hint?.title).toContain('PMO 确认后再落库');
  });
});

describe('buildIntakeMaterialHint（立项 · 缺材料才冒提示）', () => {
  it('材料齐全（missingFields 为空）时不冒提示', () => {
    expect(buildIntakeMaterialHint({ missingFields: [] })).toBeUndefined();
  });

  it('缺材料时归因到 BRD 评审环节主理（项目转译员），列出缺项与放行前提', () => {
    const hint = buildIntakeMaterialHint({ missingFields: ['用户调研', '目标指标'] });
    expect(hint).toBeDefined();
    // intake 环节主理为项目转译员。
    expect(hint?.roleId).toBe('agent-role-project-translator');
    expect(hint?.taskLabel).toBe('BRD 评审');
    expect(hint?.scenarioKey).toBe('intake');
    expect(hint?.title).toContain('还差 2 项证据');
    expect(hint?.title).toContain('用户调研、目标指标');
    expect(hint?.title).toContain('🔒');
  });
});

describe('buildPriorityCalibrationHint（优先级 · 有分歧才冒提示）', () => {
  it('AI 与委员会一致（difference 为 0）时不冒提示', () => {
    expect(
      buildPriorityCalibrationHint({ aiScore: 700, committeeScore: 700, difference: 0 }),
    ).toBeUndefined();
  });

  it('有分歧时归因到优先级参数建议环节主理（项目转译员），展示两侧分数与差异', () => {
    const hint = buildPriorityCalibrationHint({ aiScore: 754, committeeScore: 769, difference: 15 });
    expect(hint).toBeDefined();
    expect(hint?.roleId).toBe('agent-role-project-translator');
    expect(hint?.taskLabel).toBe('优先级参数建议');
    expect(hint?.scenarioKey).toBe('priority');
    expect(hint?.title).toContain('AI 754');
    expect(hint?.title).toContain('委员会 769');
    expect(hint?.title).toContain('差异 15');
    expect(hint?.title).toContain('🔒');
  });

  it('差异含小数时与优先级表「校准」列同口径：先四舍五入再求差（不显示 15.1）', () => {
    const hint = buildPriorityCalibrationHint({ aiScore: 753.6, committeeScore: 768.7, difference: 15.1 });
    // round(768.7) - round(753.6) = 769 - 754 = 15
    expect(hint?.title).toContain('差异 15');
    expect(hint?.title).not.toContain('15.1');
  });
});

describe('buildMonitoringAlertHint（执行监控 · 有告警才冒提示）', () => {
  it('无告警时不冒提示', () => {
    expect(buildMonitoringAlertHint({ alerts: [] })).toBeUndefined();
  });

  it('有告警时归因到执行监控环节主理（反方审查员），列出告警条数与内容', () => {
    const hint = buildMonitoringAlertHint({ alerts: ['进度落后目标 12pts', 'PRD 变更未同步'] });
    expect(hint).toBeDefined();
    // monitoring 环节主理为反方审查员。
    expect(hint?.roleId).toBe('agent-role-devils-advocate');
    expect(hint?.taskLabel).toBe('告警巡检');
    expect(hint?.scenarioKey).toBe('monitoring');
    expect(hint?.title).toContain('2 项告警');
    expect(hint?.title).toContain('进度落后目标 12pts');
    expect(hint?.title).toContain('🔒');
  });
});

describe('buildRetrospectiveEvidenceHint（复盘 · 缺效果证据才冒提示）', () => {
  it('效果证据齐全时不冒提示', () => {
    expect(
      buildRetrospectiveEvidenceHint({
        effectRecapSummary: '上线 4 周 GMV +18%',
        effectRecapConfirmation: { statusLabel: '已确认' },
      }),
    ).toBeUndefined();
  });

  it('无效果读数时归因到复盘环节主理（复盘教练），提示先补效果证据', () => {
    const hint = buildRetrospectiveEvidenceHint({ effectRecapSummary: undefined });
    expect(hint).toBeDefined();
    // learning 环节主理为复盘教练。
    expect(hint?.roleId).toBe('agent-role-review-coach');
    expect(hint?.taskLabel).toBe('待补效果证据');
    expect(hint?.scenarioKey).toBe('learning');
    expect(hint?.title).toContain('效果证据不足');
    expect(hint?.title).toContain('🔒');
  });

  it('有读数但确认状态为「数据需补充 / 需要复盘讨论」时也冒提示', () => {
    expect(
      buildRetrospectiveEvidenceHint({
        effectRecapSummary: '有初步读数',
        effectRecapConfirmation: { statusLabel: '数据需补充' },
      }),
    ).toBeDefined();
    expect(
      buildRetrospectiveEvidenceHint({
        effectRecapSummary: '有初步读数',
        effectRecapConfirmation: { statusLabel: '需要复盘讨论' },
      }),
    ).toBeDefined();
  });
});
