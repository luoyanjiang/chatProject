export type ProjectManagementSavedViewRole = 'executive' | 'owner' | 'pmo' | 'resource_manager' | 'reviewer';

export interface ProjectManagementSavedView {
  columnPreset: string[];
  count: number;
  description: string;
  filterKey: 'all' | 'blocked' | 'mine' | 'pending_review' | 'resource_conflicts';
  id: string;
  label: string;
}

export const buildProjectManagementSavedViews = ({
  counts,
  role,
}: {
  counts: {
    blocked: number;
    myProjects: number;
    pendingReview: number;
    resourceConflicts: number;
    total: number;
  };
  role: ProjectManagementSavedViewRole;
}): ProjectManagementSavedView[] => {
  if (role === 'owner') {
    return [
      {
        columnPreset: ['project', 'stage', 'risk', 'nextAction'],
        count: counts.myProjects,
        description: '只看自己负责或参与的项目。',
        filterKey: 'mine',
        id: 'owner-mine',
        label: '我的项目',
      },
      {
        columnPreset: ['project', 'risk', 'nextAction'],
        count: counts.blocked,
        description: '需要 Owner 补充材料、风险说明或效果数据。',
        filterKey: 'blocked',
        id: 'owner-blocked',
        label: '待我处理',
      },
    ];
  }

  return [
    {
      columnPreset: ['project', 'stage', 'owner', 'risk', 'resource', 'nextAction'],
      count: counts.total,
      description: '组织内所有项目的治理视图。',
      filterKey: 'all',
      id: `${role}-all`,
      label: '全部项目',
    },
    {
      columnPreset: ['project', 'owner', 'reviewStatus', 'nextAction'],
      count: counts.pendingReview,
      description: '等待评审、投票或委员会结论的项目。',
      filterKey: 'pending_review',
      id: `${role}-pending-review`,
      label: '待评审',
    },
    {
      columnPreset: ['project', 'risk', 'owner', 'nextAction'],
      count: counts.blocked,
      description: '阻塞、退回、效果缺失或高风险项目。',
      filterKey: 'blocked',
      id: `${role}-blocked`,
      label: '风险阻塞',
    },
    {
      columnPreset: ['member', 'week', 'allocation', 'project', 'recommendation'],
      count: counts.resourceConflicts,
      description: '人员过载、S 级项目资源冲突和排期风险。',
      filterKey: 'resource_conflicts',
      id: `${role}-resource-conflicts`,
      label: '资源冲突',
    },
  ];
};
