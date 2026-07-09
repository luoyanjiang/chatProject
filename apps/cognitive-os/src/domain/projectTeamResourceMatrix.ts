/**
 * 「资源排期（团队视角）」的二维矩阵模型：行=项目、列=团队，单元格=某团队在某项目本周期的投入百分比。
 *
 * 背景（#10 项目跟进重设计）：原资源视图是「成员 × 周」的负荷表，PMO 想要的是「团队 × 项目」的排期表——
 * 在选定周期内一眼看清每个团队被摊到哪些项目、各占多少，并对总投入超阈值（默认 90%）的团队标风险。
 *
 * 设计原则：纯函数、可判定。输入是有界的排期条目（由上层从跟进项目确定性推导，诚实标注为示例排期，不伪造），
 * 输出是可直接渲染的矩阵——列（团队合计 + 风险位）、行（项目 + 各团队单元格 + 行合计）。
 */

export interface ProjectTeamAllocation {
  /** 排期周期标识，如 '2026-W28' 或 '2026-07'。仅统计与查询周期一致的条目。 */
  period: string;
  projectId: string;
  projectTitle: string;
  teamId: string;
  teamName: string;
  /** 该团队本周期投入到该项目的百分比（0–100，按团队产能归一）。 */
  allocationPercent: number;
}

export interface ProjectTeamResourceMatrixCell {
  teamId: string;
  allocationPercent: number;
  /** 该单元格是否有投入（用于区分「0% 空档」与「未安排」的渲染）。 */
  hasAllocation: boolean;
}

export interface ProjectTeamResourceMatrixRow {
  projectId: string;
  projectTitle: string;
  /** 与 `teams` 顺序对齐的单元格，缺失团队补 0。 */
  cells: ProjectTeamResourceMatrixCell[];
  /** 该项目占用的各团队投入之和（跨团队，仅供参考，可 >100）。 */
  rowTotalPercent: number;
}

export interface ProjectTeamResourceMatrixColumn {
  teamId: string;
  teamName: string;
  /** 该团队本周期在所有项目上的投入合计。 */
  totalPercent: number;
  /** 合计是否超过风险阈值（团队被摊太满，排期有超载风险）。 */
  isAtRisk: boolean;
}

export interface ProjectTeamResourceMatrix {
  period: string;
  riskThresholdPercent: number;
  teams: ProjectTeamResourceMatrixColumn[];
  rows: ProjectTeamResourceMatrixRow[];
  atRiskTeamCount: number;
  /** 参与本周期排期的团队数与项目数，便于摘要展示。 */
  teamCount: number;
  projectCount: number;
}

const roundPercent = (value: number) => Math.round(value * 10) / 10;

/**
 * 从有界排期条目构建团队 × 项目资源矩阵。团队列与项目行都按「首次出现」的稳定顺序排列，
 * 同一 (项目, 团队) 的重复条目按投入相加。团队列合计 > 阈值（默认 90）标记为风险。
 */
export const buildProjectTeamResourceMatrix = ({
  allocations,
  period,
  riskThresholdPercent = 90,
}: {
  allocations: ProjectTeamAllocation[];
  period: string;
  riskThresholdPercent?: number;
}): ProjectTeamResourceMatrix => {
  const periodAllocations = allocations.filter((allocation) => allocation.period === period);

  const teamOrder: string[] = [];
  const teamNameById = new Map<string, string>();
  const projectOrder: string[] = [];
  const projectTitleById = new Map<string, string>();
  const cellByProjectTeam = new Map<string, number>();

  for (const allocation of periodAllocations) {
    if (!teamNameById.has(allocation.teamId)) {
      teamOrder.push(allocation.teamId);
      teamNameById.set(allocation.teamId, allocation.teamName);
    }
    if (!projectTitleById.has(allocation.projectId)) {
      projectOrder.push(allocation.projectId);
      projectTitleById.set(allocation.projectId, allocation.projectTitle);
    }

    const cellKey = `${allocation.projectId}::${allocation.teamId}`;
    cellByProjectTeam.set(cellKey, (cellByProjectTeam.get(cellKey) ?? 0) + allocation.allocationPercent);
  }

  const teamTotals = new Map<string, number>();
  for (const teamId of teamOrder) {
    teamTotals.set(teamId, 0);
  }

  const rows: ProjectTeamResourceMatrixRow[] = projectOrder.map((projectId) => {
    let rowTotalPercent = 0;
    const cells: ProjectTeamResourceMatrixCell[] = teamOrder.map((teamId) => {
      const rawPercent = cellByProjectTeam.get(`${projectId}::${teamId}`);
      const allocationPercent = roundPercent(rawPercent ?? 0);
      rowTotalPercent += allocationPercent;
      teamTotals.set(teamId, (teamTotals.get(teamId) ?? 0) + allocationPercent);

      return {
        teamId,
        allocationPercent,
        hasAllocation: rawPercent !== undefined,
      };
    });

    return {
      projectId,
      projectTitle: projectTitleById.get(projectId) ?? projectId,
      cells,
      rowTotalPercent: roundPercent(rowTotalPercent),
    };
  });

  const teams: ProjectTeamResourceMatrixColumn[] = teamOrder.map((teamId) => {
    const totalPercent = roundPercent(teamTotals.get(teamId) ?? 0);

    return {
      teamId,
      teamName: teamNameById.get(teamId) ?? teamId,
      totalPercent,
      isAtRisk: totalPercent > riskThresholdPercent,
    };
  });

  return {
    period,
    riskThresholdPercent,
    teams,
    rows,
    atRiskTeamCount: teams.filter((team) => team.isAtRisk).length,
    teamCount: teams.length,
    projectCount: rows.length,
  };
};
