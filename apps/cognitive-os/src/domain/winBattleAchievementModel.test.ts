import { describe, expect, it } from 'vitest';

import { buildWinBattleDemoProjects } from './winBattleDemoFixture';
import {
  deriveWinBattleAchievements,
  summarizeAssumptionOutcomes,
  summarizeWinBattleAchievements,
  type WinBattleBetDescriptor,
  type WinBattleProjectAchievement,
} from './winBattleAchievementModel';

const realProject: WinBattleProjectAchievement = {
  projectId: 'p-self',
  betId: 'bet-self',
  title: '自营收车',
  owner: '自营业务负责人',
  isDemo: false,
  requirementDone: 7,
  requirementTotal: 10,
  riskStars: 2,
  effectRecovered: false,
  effectSummary: '上线效果尚未回收。',
  evidenceRefs: [],
  goal: {
    goalLabel: '自营收车履约周期与跟进效率提升',
    targetLabel: '待回收',
    actualLabel: '效果未回收',
    achievedPercent: null,
    deliveryPercent: 70,
    status: 'pending',
    statusLabel: '交付 70% · 效果未回收',
  },
  assumptions: [
    { statement: '销售跟进记录足够反映客户意向', outcome: 'pending', note: '待上线验证。' },
    { statement: '区域经理愿意用统一指标检查门店执行', outcome: 'pending', note: '待上线验证。' },
  ],
};

const bets: WinBattleBetDescriptor[] = [
  { id: 'bet-self', title: '做强自营收车履约效率', objective: '自营主线提效', strategyLabel: '自营主线', alignmentScore: 88 },
  { id: 'bet-store', title: '提升门店销售转化', objective: '门店增长', strategyLabel: '门店增长', alignmentScore: 84 },
  { id: 'bet-dcn', title: '建立数据协同网络支撑复盘', objective: '数据基建', strategyLabel: '数据基建', alignmentScore: 79 },
  { id: 'bet-empty', title: '无项目战役', objective: '暂无', strategyLabel: '其他', alignmentScore: 50 },
];

const betIdByTitle = new Map(bets.map((bet) => [bet.title, bet.id]));

describe('winBattleAchievementModel', () => {
  it('counts assumption outcomes', () => {
    const counts = summarizeAssumptionOutcomes([
      { statement: 'a', outcome: 'validated', note: '' },
      { statement: 'b', outcome: 'invalidated', note: '' },
      { statement: 'c', outcome: 'pending', note: '' },
      { statement: 'd', outcome: 'validated', note: '' },
    ]);
    expect(counts).toEqual({ validated: 2, invalidated: 1, pending: 1 });
  });

  it('groups projects by must-win battle and only keeps battles that carry projects', () => {
    const demoProjects = buildWinBattleDemoProjects(betIdByTitle);
    const achievements = deriveWinBattleAchievements([realProject, ...demoProjects], bets);

    // 4 个战役里「无项目战役」被过滤，其余 3 个保留（自营 / 门店 / DCN）。
    expect(achievements.map((achievement) => achievement.betTitle)).toEqual([
      '做强自营收车履约效率',
      '提升门店销售转化',
      '建立数据协同网络支撑复盘',
    ]);

    const store = achievements.find((achievement) => achievement.betId === 'bet-store');
    expect(store?.projectCount).toBe(2);
    // 门店销售 2 验证 + 1 证伪；品类动效 1 证伪 + 1 待验证。
    expect(store?.assumptionCounts).toEqual({ validated: 2, invalidated: 2, pending: 1 });
    // 门店销售已回收（达成）、品类动效未回收 → 混合。
    expect(store?.goalStatusLabel).toBe('混合');

    const self = achievements.find((achievement) => achievement.betId === 'bet-self');
    expect(self?.goalStatusLabel).toBe('进行中');
    expect(self?.effectRecoveredCount).toBe(0);
  });

  it('summarizes the whole board with demo project count', () => {
    const demoProjects = buildWinBattleDemoProjects(betIdByTitle);
    const achievements = deriveWinBattleAchievements([realProject, ...demoProjects], bets);
    const summary = summarizeWinBattleAchievements(achievements);

    expect(summary.betCount).toBe(3);
    expect(summary.projectCount).toBe(4);
    expect(summary.effectRecoveredCount).toBe(1);
    expect(summary.demoProjectCount).toBe(3);
    // 门店 2 验证 + DCN 1 验证 = 3 验证；门店 1 证伪 + 品类 1 证伪 = 2 证伪；
    // 自营 2 + 品类 1 + DCN 2 = 5 待验证。
    expect(summary.assumptionCounts).toEqual({ validated: 3, invalidated: 2, pending: 5 });
  });
});
