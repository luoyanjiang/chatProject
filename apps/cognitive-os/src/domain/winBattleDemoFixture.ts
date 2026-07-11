import type { WinBattleProjectAchievement } from './winBattleAchievementModel';

// 战役达成成效盘 · 演示夹具（明确标注、可开可关，绝不冒充真实结论）。
//
// 为什么需要：工作台项目模型（ProjectPriorityItem）上没有「业务目标的目标值/实测值」与「每条假设的
// 验证 / 证伪状态」字段——真实数据只有目标文本与假设文本。真实的在执行项目当前也只有 1 个（自营收车，
// 尚未回收效果 → 目标进行中、假设待验证，全部据真实状态诚实呈现，无需夹具）。为让「战役达成 → 数据效果 /
// 业务目标达成 / 假设验证证伪」四个维度在满态下可评估，这里提供 3 个演示项目，isDemo=true，UI 一律打「演示」标。
//
// 演示项目按承接的「必赢战役」标题挂载；调用方用运行时真实的战役标题 → id 映射解析，映射不到（战役不存在）
// 时自动跳过，保证演示数据只会挂在真实存在的战役下。

interface WinBattleDemoProjectSeed extends Omit<WinBattleProjectAchievement, 'betId'> {
  betTitle: string;
}

const DEMO_PROJECT_SEEDS: WinBattleDemoProjectSeed[] = [
  {
    betTitle: '提升门店销售转化',
    projectId: 'win-demo-store-sales',
    title: '门店销售',
    owner: '门店增长负责人',
    isDemo: true,
    requirementDone: 9,
    requirementTotal: 10,
    riskStars: 2,
    effectRecovered: true,
    effectSummary:
      '高意向客户跟进完成率 +16pp（61%→77%），试点门店成交转化率 +5.2pp，覆盖 760 个季度机会。',
    evidenceRefs: ['store:sales-follow-up', 'analytics:store-sales-funnel-baseline'],
    goal: {
      goalLabel: '高意向客户跟进完成率 +18pp（61%→79%）',
      targetLabel: '+18pp',
      actualLabel: '+16pp',
      achievedPercent: 89,
      deliveryPercent: 90,
      status: 'achieved',
      statusLabel: '达成 89% · 实测 +16 / 目标 +18pp',
    },
    assumptions: [
      {
        statement: '销售顾问需要按意向 / 库存 / 上次沟通排序的统一行动清单',
        outcome: 'validated',
        note: '试点门店跟进完成率 +16pp，统一清单使用率 82%——验证成立。',
      },
      {
        statement: '顾问无需专门培训即可用统一清单',
        outcome: 'invalidated',
        note: '首月未培训门店使用率仅 34%，培训后升至 81%——原假设证伪，需配套培训。',
      },
      {
        statement: '区域经理愿意用统一指标检查门店执行',
        outcome: 'validated',
        note: '4 个区域经理全部接入周度看板，未跟进原因回填率 90%——验证成立。',
      },
    ],
  },
  {
    betTitle: '提升门店销售转化',
    projectId: 'win-demo-category-motion',
    title: '品类动效',
    owner: '体验负责人',
    isDemo: true,
    requirementDone: 4,
    requirementTotal: 10,
    riskStars: 3,
    effectRecovered: false,
    effectSummary: '仍在补齐需求，未达可回收效果的完成标准，暂无可归因的转化数据。',
    evidenceRefs: ['analytics:category-clickstream'],
    goal: {
      goalLabel: '品类页核心入口点击转化率 +8%',
      targetLabel: '+8%',
      actualLabel: '效果未回收',
      achievedPercent: null,
      deliveryPercent: 40,
      status: 'behind',
      statusLabel: '交付 40% · 落后目标',
    },
    assumptions: [
      {
        statement: '动效改善切换感知即可直接提升点击转化',
        outcome: 'invalidated',
        note: '首批 2 个品类灰度点击转化 -0.4pp，未见正向——初步证伪，需重估机制。',
      },
      {
        statement: '统一动效 token 可覆盖 80% 品类组件',
        outcome: 'pending',
        note: '组件复用率当前 61%，仍在补齐，待扩量后验证。',
      },
    ],
  },
  {
    betTitle: '建立数据协同网络支撑复盘',
    projectId: 'win-demo-dcn',
    title: 'DCN',
    owner: '数据平台负责人',
    isDemo: true,
    requirementDone: 5,
    requirementTotal: 10,
    riskStars: 4,
    effectRecovered: false,
    effectSummary: '网络基建搭建中，尚无可归因的跨域协同效率数据。',
    evidenceRefs: ['infra:dcn-schema-registry'],
    goal: {
      goalLabel: '数据协同网络覆盖 3 个核心业务域',
      targetLabel: '3 域',
      actualLabel: '进行中',
      achievedPercent: null,
      deliveryPercent: 55,
      status: 'progress',
      statusLabel: '交付 55% · 高风险待纠偏',
    },
    assumptions: [
      {
        statement: '3 个业务域的数据 schema 可对齐到统一本体',
        outcome: 'validated',
        note: '2 个域已完成 schema 映射，字段对齐率 88%——验证成立。',
      },
      {
        statement: '跨域查询时延可控制在复盘可接受范围内',
        outcome: 'pending',
        note: '当前跨域查询 P95 时延仍偏高，优化中，待压测验证。',
      },
      {
        statement: '各业务域愿意开放明细数据权限',
        outcome: 'pending',
        note: '权限与合规评审进行中，待确认后验证。',
      },
    ],
  },
];

// 用运行时真实的「战役标题 → id」映射，解析出挂在真实战役下的演示项目成效。映射不到的直接跳过。
export function buildWinBattleDemoProjects(
  betIdByTitle: Map<string, string>,
): WinBattleProjectAchievement[] {
  return DEMO_PROJECT_SEEDS.flatMap((seed) => {
    const betId = betIdByTitle.get(seed.betTitle);

    if (!betId) {
      return [];
    }

    const project: WinBattleProjectAchievement = {
      projectId: seed.projectId,
      betId,
      title: seed.title,
      owner: seed.owner,
      isDemo: seed.isDemo,
      requirementDone: seed.requirementDone,
      requirementTotal: seed.requirementTotal,
      riskStars: seed.riskStars,
      effectRecovered: seed.effectRecovered,
      effectSummary: seed.effectSummary,
      evidenceRefs: seed.evidenceRefs,
      goal: seed.goal,
      assumptions: seed.assumptions,
    };

    return [project];
  });
}
