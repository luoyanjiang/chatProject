import { describe, expect, it } from 'vitest';
import { buildProjectResourceCapacityModel } from './projectResourceCapacity';

describe('projectResourceCapacity', () => {
  it('detects member overload and protects S-level project allocation', () => {
    const model = buildProjectResourceCapacityModel({
      allocations: [
        {
          allocationPercent: 60,
          memberId: 'member-dev-a',
          memberName: '研发 A',
          projectGrade: 'S',
          projectId: 'project-owned-cars',
          projectTitle: '自营收车',
          role: '开发负责人',
          week: '2026-W28',
        },
        {
          allocationPercent: 55,
          memberId: 'member-dev-a',
          memberName: '研发 A',
          projectGrade: 'A',
          projectId: 'project-store-sales',
          projectTitle: '门店销售',
          role: '开发负责人',
          week: '2026-W28',
        },
      ],
      capacityPercent: 100,
    });

    expect(model.summary).toEqual({
      overloadedMembers: 1,
      protectedSProjects: 1,
      totalAllocations: 2,
      totalMembers: 1,
    });
    expect(model.conflicts[0]).toMatchObject({
      memberId: 'member-dev-a',
      overloadPercent: 15,
      recommendedAction: '优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。',
      week: '2026-W28',
    });
  });

  it('keeps non-overloaded member weeks out of the conflict queue', () => {
    const model = buildProjectResourceCapacityModel({
      allocations: [
        {
          allocationPercent: 80,
          memberId: 'member-pm-a',
          memberName: '产品 A',
          projectGrade: 'B',
          projectId: 'project-dcn',
          projectTitle: 'DCN',
          role: '产品经理',
          week: '2026-W29',
        },
      ],
      capacityPercent: 100,
    });

    expect(model.conflicts).toEqual([]);
    expect(model.memberRows[0].weeks[0]).toMatchObject({
      allocationPercent: 80,
      isOverloaded: false,
      week: '2026-W29',
    });
  });
});
