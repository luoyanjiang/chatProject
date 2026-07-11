import { describe, expect, it } from 'vitest';
import { createDemoProjectPriorityItems } from './projectPriority';
import {
  buildProjectDashboardModel,
  summarizeProjectDashboard,
} from './projectDashboardModel';
import {
  PROJECT_DASHBOARD_SEEDS,
  isProjectDashboardChannel,
  resolveProjectDashboardModel,
} from './projectDashboardFixture';

const projects = createDemoProjectPriorityItems('channel-project-management');
const ownedCar = projects.find((item) => item.id === 'project-priority-owned-car-purchase')!;

describe('buildProjectDashboardModel', () => {
  it('merges the real project record with its execution seed', () => {
    const model = buildProjectDashboardModel(ownedCar, {
      channelId: 'channel-project-owned-cars',
      handle: '自营收车',
      betTitle: '做强自营收车履约效率',
      seed: PROJECT_DASHBOARD_SEEDS['project-priority-owned-car-purchase'],
    });

    // real fields come straight from the project record
    expect(model.title).toBe('自营收车');
    expect(model.owner.name).toBe('自营业务负责人');
    expect(model.owner.kind).toBe('owner');
    expect(model.goalStatement).toContain('响应时长');
    // assumptions default to 待验证, consistent with the win-battle 成效盘 口径
    expect(model.assumptions).toHaveLength(2);
    expect(model.assumptions.every((assumption) => assumption.outcome === 'pending')).toBe(true);
    // execution snapshot from the seed
    expect(model.progressPercent).toBe(70);
    expect(model.stageLabel).toBe('上线观察');
    expect(model.betTitle).toBe('做强自营收车履约效率');

    const summary = summarizeProjectDashboard(model);
    expect(summary.milestoneTotal).toBe(4);
    expect(summary.milestoneDone).toBe(2);
    expect(summary.meetingCount).toBe(3);
    // 1 owner + 2 partners + 5 members
    expect(summary.teamCount).toBe(8);
    expect(summary.todoCount).toBe(4);
  });

  it('falls back to an honest 筹备中 dashboard when no seed exists', () => {
    const model = buildProjectDashboardModel(ownedCar, {
      channelId: 'channel-project-owned-cars',
      handle: '自营收车',
    });

    expect(model.progressPercent).toBe(0);
    expect(model.meetings).toHaveLength(0);
    expect(model.members).toHaveLength(0);
    expect(model.partners).toHaveLength(0);
    // goal / owner / assumptions stay real even without a seed
    expect(model.goalStatement).toBe(ownedCar.goal);
    expect(model.owner.name).toBe('自营业务负责人');
    expect(model.assumptions).toHaveLength(2);
    // approved projects surface 待启动 rather than 筹备中
    expect(model.stageLabel).toBe('待启动');
  });

  it('always includes downstream relations and prepends the bet when known', () => {
    const withBet = buildProjectDashboardModel(ownedCar, {
      channelId: 'channel-project-owned-cars',
      handle: '自营收车',
      betTitle: '做强自营收车履约效率',
    });
    expect(withBet.relations[0].key).toBe('bet');
    expect(withBet.relations.map((relation) => relation.key)).toContain('analysis');

    const withoutBet = buildProjectDashboardModel(ownedCar, {
      channelId: 'channel-project-owned-cars',
      handle: '自营收车',
    });
    expect(withoutBet.relations.some((relation) => relation.key === 'bet')).toBe(false);
  });
});

describe('resolveProjectDashboardModel', () => {
  it('resolves a project channel id to its dashboard via the stable id map', () => {
    const model = resolveProjectDashboardModel('channel-project-owned-cars', projects);
    expect(model).not.toBeNull();
    expect(model!.projectId).toBe('project-priority-owned-car-purchase');
    expect(model!.progressPercent).toBe(70);
    expect(model!.handle).toBe('自营收车');
  });

  it('returns null for a channel that is not a project channel', () => {
    expect(resolveProjectDashboardModel('channel-project-management', projects)).toBeNull();
    expect(isProjectDashboardChannel('channel-project-management')).toBe(false);
    expect(isProjectDashboardChannel('channel-project-owned-cars')).toBe(true);
  });
});
