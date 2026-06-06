import type { ProjectManagementTargetSystem } from '../domain/types';

export const handoffTargetOptions: Array<{ key: ProjectManagementTargetSystem; label: string }> = [
  { key: 'generic', label: '通用' },
  { key: 'plane', label: 'Plane' },
  { key: 'linear', label: 'Linear' },
  { key: 'jira', label: 'Jira' },
  { key: 'feishu', label: '飞书' },
];
