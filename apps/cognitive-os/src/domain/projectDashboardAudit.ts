import type { AuditEvent } from './types';

/** 项目仪表盘可编辑区块的审计标签（谁改了「什么」）。 */
export type ProjectDashboardChangeLabel = '业务目标' | '里程碑' | '团队成员' | '例会机制';

/**
 * 构造「项目仪表盘保存」审计事件（谁、在哪个项目、改了哪一块、何时）。
 * 纯函数：时间戳由调用方传入，便于测试与确定性。
 */
export function buildProjectDashboardSaveAuditEvent(input: {
  actorId: string;
  actorName: string;
  projectId: string;
  projectTitle: string;
  channelId: string;
  changeLabel: string;
  timestamp: string;
}): AuditEvent {
  const compactTimestamp = input.timestamp.replace(/[^a-zA-Z0-9_-]/g, '-');

  return {
    id: `audit-project-dashboard-${input.projectId}-${compactTimestamp}`,
    action: 'project_dashboard.override_saved',
    actor: input.actorName,
    targetId: input.projectId,
    targetType: 'project_dashboard',
    summary: `${input.actorName} 更新了「${input.projectTitle}」项目仪表盘 · ${input.changeLabel}`,
    createdAt: input.timestamp,
    timestamp: input.timestamp,
    channelId: input.channelId,
    metadata: {
      actorId: input.actorId,
      projectId: input.projectId,
      section: input.changeLabel,
    },
  };
}
