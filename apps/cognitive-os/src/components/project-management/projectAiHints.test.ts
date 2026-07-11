import { describe, expect, it } from 'vitest';

import { buildIntakeMaterialHint, buildPriorityCalibrationHint } from './projectAiHints';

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
