import { describe, expect, it } from 'vitest';
import { buildProjectDashboardSaveAuditEvent } from './projectDashboardAudit';

describe('buildProjectDashboardSaveAuditEvent', () => {
  it('records who changed which project section and when', () => {
    const event = buildProjectDashboardSaveAuditEvent({
      actorId: 'member-owner',
      actorName: '自营业务负责人',
      projectId: 'project-priority-owned-car-purchase',
      projectTitle: '自营收车',
      channelId: 'channel-project-owned-cars',
      changeLabel: '里程碑',
      timestamp: '2026-07-11T09:00:00.000Z',
    });

    expect(event.action).toBe('project_dashboard.override_saved');
    expect(event.targetType).toBe('project_dashboard');
    expect(event.targetId).toBe('project-priority-owned-car-purchase');
    expect(event.actor).toBe('自营业务负责人');
    expect(event.summary).toContain('自营收车');
    expect(event.summary).toContain('里程碑');
    expect(event.channelId).toBe('channel-project-owned-cars');
    expect(event.metadata).toMatchObject({ actorId: 'member-owner', section: '里程碑' });
    // id is stable/ascii-safe for the same timestamp
    expect(event.id).toBe('audit-project-dashboard-project-priority-owned-car-purchase-2026-07-11T09-00-00-000Z');
  });
});
