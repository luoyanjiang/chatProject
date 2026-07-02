export interface ProjectResourceAllocation {
  allocationPercent: number;
  memberId: string;
  memberName: string;
  projectGrade: 'A' | 'B' | 'C' | 'S';
  projectId: string;
  projectTitle: string;
  role: string;
  week: string;
}

export interface ProjectResourceCapacityModel {
  conflicts: Array<{
    allocationPercent: number;
    memberId: string;
    memberName: string;
    overloadPercent: number;
    projectTitles: string[];
    recommendedAction: string;
    week: string;
  }>;
  memberRows: Array<{
    memberId: string;
    memberName: string;
    weeks: Array<{
      allocationPercent: number;
      isOverloaded: boolean;
      projectTitles: string[];
      week: string;
    }>;
  }>;
  summary: {
    overloadedMembers: number;
    protectedSProjects: number;
    totalAllocations: number;
    totalMembers: number;
  };
}

export const buildProjectResourceCapacityModel = ({
  allocations,
  capacityPercent,
}: {
  allocations: ProjectResourceAllocation[];
  capacityPercent: number;
}): ProjectResourceCapacityModel => {
  const byMemberWeek = new Map<string, ProjectResourceAllocation[]>();

  for (const allocation of allocations) {
    const key = `${allocation.memberId}:${allocation.week}`;
    byMemberWeek.set(key, [...(byMemberWeek.get(key) ?? []), allocation]);
  }

  const conflicts = Array.from(byMemberWeek.values())
    .map((group) => {
      const allocationPercent = group.reduce((total, allocation) => total + allocation.allocationPercent, 0);
      const sProject = group.find((allocation) => allocation.projectGrade === 'S');
      const adjustableProject = group.find((allocation) => allocation.projectGrade !== 'S') ?? group[group.length - 1];

      return {
        allocationPercent,
        memberId: group[0].memberId,
        memberName: group[0].memberName,
        overloadPercent: Math.max(0, allocationPercent - capacityPercent),
        projectTitles: group.map((allocation) => allocation.projectTitle),
        recommendedAction: sProject
          ? `优先保障 S 级项目 ${sProject.projectTitle}，调整 ${adjustableProject.projectTitle} 的排期或资源。`
          : `总分配 ${allocationPercent}% 超过 ${capacityPercent}%，需要调整排期或增加人力。`,
        week: group[0].week,
      };
    })
    .filter((row) => row.overloadPercent > 0)
    .sort((left, right) => right.overloadPercent - left.overloadPercent || left.memberName.localeCompare(right.memberName, 'zh-CN'));
  const memberIds = Array.from(new Set(allocations.map((allocation) => allocation.memberId)));

  return {
    conflicts,
    memberRows: memberIds.map((memberId) => {
      const memberAllocations = allocations.filter((allocation) => allocation.memberId === memberId);
      const weeks = Array.from(new Set(memberAllocations.map((allocation) => allocation.week))).sort();

      return {
        memberId,
        memberName: memberAllocations[0]?.memberName ?? memberId,
        weeks: weeks.map((week) => {
          const weekAllocations = memberAllocations.filter((allocation) => allocation.week === week);
          const allocationPercent = weekAllocations.reduce((total, allocation) => total + allocation.allocationPercent, 0);

          return {
            allocationPercent,
            isOverloaded: allocationPercent > capacityPercent,
            projectTitles: weekAllocations.map((allocation) => allocation.projectTitle),
            week,
          };
        }),
      };
    }),
    summary: {
      overloadedMembers: new Set(conflicts.map((conflict) => conflict.memberId)).size,
      protectedSProjects: new Set(
        allocations.filter((allocation) => allocation.projectGrade === 'S').map((allocation) => allocation.projectId),
      ).size,
      totalAllocations: allocations.length,
      totalMembers: memberIds.length,
    },
  };
};
