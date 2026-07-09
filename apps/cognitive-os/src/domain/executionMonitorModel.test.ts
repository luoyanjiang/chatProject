import { describe, expect, it } from 'vitest';
import {
  EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT,
  deriveExecutionMonitor,
  summarizeExecutionMonitor,
} from './executionMonitorModel';
import type { ProjectTrackingItem } from './projectPriorityTrackingModel';

const NOW = '2026-07-06T00:00:00.000Z';

// 一个「健康」的跟进项基线：完成度达标、无逾期/缺口、风险低。各用例仅覆盖需要的字段。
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

describe('execution monitor model', () => {
  it('exposes a flat expected-progress target of 60%', () => {
    expect(EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT).toBe(60);
  });

  it('carries a stable projectId per project and is fully deterministic across runs', () => {
    const items = [
      makeTrackingItem({ id: 'project-a', title: '项目 A' }),
      makeTrackingItem({ id: 'project-b', title: '项目 B' }),
    ];

    const first = deriveExecutionMonitor({ trackingItems: items, now: NOW });
    const second = deriveExecutionMonitor({ trackingItems: items, now: NOW });

    // projectId 即每个项目的稳定标识，等于其跟进项 id，且唯一。
    expect(first.map((health) => health.projectId)).toEqual(['project-a', 'project-b']);
    expect(new Set(first.map((health) => health.projectId)).size).toBe(first.length);
    // 相同输入必须产生完全一致的健康列表（幂等、可重放）。
    expect(first).toEqual(second);
    // 输入顺序被保留（跟进列表本身有序）。
    expect(first[0].title).toBe('项目 A');
  });

  it('marks a project on_track when progress meets target with no gaps and low risk', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p', title: '健康项目', requirementProgress: 72, riskStars: 2 })],
      now: NOW,
    });

    expect(health.healthStatus).toBe('on_track');
    // on_track 项目没有需要关注的告警。
    expect(health.alerts).toEqual([]);
  });

  it('treats progress exactly at the 60% target as on_track (boundary)', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p', title: '临界项目', requirementProgress: 60, riskStars: 3 })],
      now: NOW,
    });

    expect(health.healthStatus).toBe('on_track');
  });

  it('flags at_risk when progress lags the target even without gaps', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p', title: '落后项目', requirementProgress: 55, riskStars: 2 })],
      now: NOW,
    });

    expect(health.healthStatus).toBe('at_risk');
    expect(health.alerts.some((alert) => alert.includes('进度落后目标'))).toBe(true);
  });

  it('flags at_risk on an overdue or missing-PRD gap while still below blocked thresholds', () => {
    const [overdue] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p1', title: '逾期项目', requirementProgress: 80, overdueRequirementCount: 2 }),
      ],
      now: NOW,
    });
    const [missingPrd] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p2', title: '缺 PRD 项目', requirementProgress: 80, missingPrdLinkRequirementCount: 3 }),
      ],
      now: NOW,
    });

    expect(overdue.healthStatus).toBe('at_risk');
    expect(missingPrd.healthStatus).toBe('at_risk');
  });

  it('flags at_risk on elevated risk stars even when progress is high and gaps are absent', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p', title: '高风险但推进中', requirementProgress: 90, riskStars: 4 })],
      now: NOW,
    });

    expect(health.healthStatus).toBe('at_risk');
    expect(health.alerts).toContain('风险 4★');
  });

  it('escalates to blocked when overdue requirements reach the blocked threshold', () => {
    const [three] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p3', title: '三项逾期', requirementProgress: 70, overdueRequirementCount: 3 }),
      ],
      now: NOW,
    });
    const [two] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p2', title: '两项逾期', requirementProgress: 70, overdueRequirementCount: 2 }),
      ],
      now: NOW,
    });

    // 3 项逾期 → blocked（阈值）；2 项 → 仍是 at_risk（低于阻塞阈值）。
    expect(three.healthStatus).toBe('blocked');
    expect(two.healthStatus).toBe('at_risk');
    expect(three.alerts).toContain('3 项需求逾期');
  });

  it('escalates to blocked when two or more requirements are missing an owner', () => {
    const [blocked] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p', title: '缺负责人', requirementProgress: 70, missingOwnerRequirementCount: 2 }),
      ],
      now: NOW,
    });
    const [atRisk] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p', title: '缺一个负责人', requirementProgress: 70, missingOwnerRequirementCount: 1 }),
      ],
      now: NOW,
    });

    expect(blocked.healthStatus).toBe('blocked');
    expect(atRisk.healthStatus).toBe('at_risk');
    expect(blocked.alerts.some((alert) => alert.includes('缺 Owner'))).toBe(true);
  });

  it('escalates to blocked when progress is very low and risk is high together', () => {
    const [blocked] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p', title: '停滞高风险', requirementProgress: 20, riskStars: 4 }),
      ],
      now: NOW,
    });
    // 单独低进度但风险不高 → 只是 at_risk，而非 blocked。
    const [atRisk] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'p', title: '停滞但风险可控', requirementProgress: 20, riskStars: 3 }),
      ],
      now: NOW,
    });

    expect(blocked.healthStatus).toBe('blocked');
    expect(atRisk.healthStatus).toBe('at_risk');
  });

  it('builds human-readable alerts from the tracking fields', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({
          id: 'p',
          title: '多告警项目',
          requirementProgress: 40,
          overdueRequirementCount: 3,
          missingOwnerRequirementCount: 2,
          missingPrdLinkRequirementCount: 1,
          riskStars: 5,
        }),
      ],
      now: NOW,
    });

    expect(health.alerts).toContain('3 项需求逾期');
    expect(health.alerts.some((alert) => alert.includes('缺 Owner'))).toBe(true);
    expect(health.alerts.some((alert) => alert.includes('缺 PRD'))).toBe(true);
    expect(health.alerts).toContain('风险 5★');
    expect(health.alerts.some((alert) => alert.includes('进度落后目标'))).toBe(true);
  });

  it('derives a progress-vs-target label from the flat target and the now date', () => {
    const [ahead] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p1', title: '领先', requirementProgress: 82 })],
      now: NOW,
    });
    const [behind] = deriveExecutionMonitor({
      trackingItems: [makeTrackingItem({ id: 'p2', title: '落后', requirementProgress: 45 })],
      now: NOW,
    });

    expect(ahead.progressPercent).toBe(82);
    // 以 now 的日期作为快照「截至」时点，目标 60%，领先 22 个百分点。
    expect(ahead.progressVsTargetLabel).toContain('2026-07-06');
    expect(ahead.progressVsTargetLabel).toContain('60%');
    expect(ahead.progressVsTargetLabel).toContain('领先');
    expect(ahead.progressVsTargetLabel).toContain('22');
    expect(behind.progressVsTargetLabel).toContain('落后');
    expect(behind.progressVsTargetLabel).toContain('15');
  });

  it('surfaces descriptive signals and mirrors risk stars onto riskLevel and nextCheckpoint', () => {
    const [health] = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({
          id: 'p',
          title: '信号项目',
          requirementDone: 6,
          requirementTotal: 10,
          requirementProgress: 60,
          riskStars: 3,
          nextCheckpoint: '上线观察',
        }),
      ],
      now: NOW,
    });

    expect(health.riskLevel).toBe(3);
    expect(health.nextCheckpoint).toBe('上线观察');
    expect(health.signals.some((signal) => signal.includes('6/10'))).toBe(true);
    expect(health.signals.some((signal) => signal.includes('3★'))).toBe(true);
    expect(health.signals.some((signal) => signal.includes('上线观察'))).toBe(true);
  });

  it('returns an empty list for empty input', () => {
    expect(deriveExecutionMonitor({ trackingItems: [], now: NOW })).toEqual([]);
  });

  it('summarizes status counts and the needs-attention (at_risk + blocked) signal', () => {
    const healthList = deriveExecutionMonitor({
      trackingItems: [
        makeTrackingItem({ id: 'ok', title: '健康', requirementProgress: 80, riskStars: 2 }),
        makeTrackingItem({ id: 'risk', title: '风险', requirementProgress: 90, riskStars: 4 }),
        makeTrackingItem({ id: 'block', title: '阻塞', requirementProgress: 40, overdueRequirementCount: 4 }),
      ],
      now: NOW,
    });

    const summary = summarizeExecutionMonitor(healthList);

    expect(summary.total).toBe(3);
    expect(summary.onTrack).toBe(1);
    expect(summary.atRisk).toBe(1);
    expect(summary.blocked).toBe(1);
    // 「需要关注」= at_risk + blocked。
    expect(summary.atRiskOrBlockedCount).toBe(2);
  });

  it('summarizes an empty health list as all-zero', () => {
    const summary = summarizeExecutionMonitor([]);

    expect(summary).toEqual({ total: 0, onTrack: 0, atRisk: 0, blocked: 0, atRiskOrBlockedCount: 0 });
  });
});
