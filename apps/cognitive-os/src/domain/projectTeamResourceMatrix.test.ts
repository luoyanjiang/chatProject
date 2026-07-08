import { describe, expect, it } from 'vitest';

import {
  buildProjectTeamResourceMatrix,
  type ProjectTeamAllocation,
} from './projectTeamResourceMatrix';

const allocation = (overrides: Partial<ProjectTeamAllocation> = {}): ProjectTeamAllocation => ({
  period: '2026-W28',
  projectId: 'proj-a',
  projectTitle: '门店销售提效',
  teamId: 'team-dev',
  teamName: '研发',
  allocationPercent: 40,
  ...overrides,
});

describe('buildProjectTeamResourceMatrix', () => {
  it('builds a projects × teams grid with stable first-seen ordering and zero-filled cells', () => {
    const matrix = buildProjectTeamResourceMatrix({
      period: '2026-W28',
      allocations: [
        allocation({ projectId: 'proj-a', projectTitle: 'A', teamId: 'team-dev', teamName: '研发', allocationPercent: 40 }),
        allocation({ projectId: 'proj-a', projectTitle: 'A', teamId: 'team-qa', teamName: '测试', allocationPercent: 20 }),
        allocation({ projectId: 'proj-b', projectTitle: 'B', teamId: 'team-dev', teamName: '研发', allocationPercent: 30 }),
      ],
    });

    expect(matrix.teams.map((team) => team.teamId)).toEqual(['team-dev', 'team-qa']);
    expect(matrix.rows.map((row) => row.projectId)).toEqual(['proj-a', 'proj-b']);

    const rowB = matrix.rows.find((row) => row.projectId === 'proj-b');
    // proj-b 未安排测试团队 → 补 0 且 hasAllocation=false
    expect(rowB?.cells).toEqual([
      { teamId: 'team-dev', allocationPercent: 30, hasAllocation: true },
      { teamId: 'team-qa', allocationPercent: 0, hasAllocation: false },
    ]);
  });

  it('sums duplicate (project, team) entries and computes row totals', () => {
    const matrix = buildProjectTeamResourceMatrix({
      period: '2026-W28',
      allocations: [
        allocation({ projectId: 'proj-a', teamId: 'team-dev', allocationPercent: 25 }),
        allocation({ projectId: 'proj-a', teamId: 'team-dev', allocationPercent: 15 }),
        allocation({ projectId: 'proj-a', teamId: 'team-qa', teamName: '测试', allocationPercent: 10 }),
      ],
    });

    const rowA = matrix.rows[0];
    expect(rowA.cells[0]).toEqual({ teamId: 'team-dev', allocationPercent: 40, hasAllocation: true });
    expect(rowA.rowTotalPercent).toBe(50);
  });

  it('flags a team as at-risk when its column total exceeds the threshold (default 90%)', () => {
    const matrix = buildProjectTeamResourceMatrix({
      period: '2026-W28',
      allocations: [
        allocation({ projectId: 'proj-a', teamId: 'team-dev', allocationPercent: 60 }),
        allocation({ projectId: 'proj-b', projectTitle: 'B', teamId: 'team-dev', allocationPercent: 35 }),
        allocation({ projectId: 'proj-a', teamId: 'team-qa', teamName: '测试', allocationPercent: 20 }),
      ],
    });

    const dev = matrix.teams.find((team) => team.teamId === 'team-dev');
    const qa = matrix.teams.find((team) => team.teamId === 'team-qa');
    expect(dev).toMatchObject({ totalPercent: 95, isAtRisk: true });
    expect(qa).toMatchObject({ totalPercent: 20, isAtRisk: false });
    expect(matrix.atRiskTeamCount).toBe(1);
  });

  it('respects a custom risk threshold and boundary (exactly at threshold is not at risk)', () => {
    const matrix = buildProjectTeamResourceMatrix({
      period: '2026-W28',
      riskThresholdPercent: 80,
      allocations: [allocation({ teamId: 'team-dev', allocationPercent: 80 })],
    });

    expect(matrix.teams[0]).toMatchObject({ totalPercent: 80, isAtRisk: false });
    expect(matrix.riskThresholdPercent).toBe(80);
  });

  it('only counts allocations from the queried period', () => {
    const matrix = buildProjectTeamResourceMatrix({
      period: '2026-W28',
      allocations: [
        allocation({ period: '2026-W28', teamId: 'team-dev', allocationPercent: 40 }),
        allocation({ period: '2026-W29', teamId: 'team-dev', allocationPercent: 95 }),
      ],
    });

    expect(matrix.period).toBe('2026-W28');
    expect(matrix.teams[0]).toMatchObject({ totalPercent: 40, isAtRisk: false });
    expect(matrix.projectCount).toBe(1);
    expect(matrix.teamCount).toBe(1);
  });

  it('returns an empty matrix when no allocations match', () => {
    const matrix = buildProjectTeamResourceMatrix({ period: '2026-W30', allocations: [allocation()] });
    expect(matrix.teams).toEqual([]);
    expect(matrix.rows).toEqual([]);
    expect(matrix.atRiskTeamCount).toBe(0);
  });
});
