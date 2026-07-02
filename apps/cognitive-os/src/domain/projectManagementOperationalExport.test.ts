import { describe, expect, it } from 'vitest';
import { buildProjectManagementActionPackets } from './projectManagementActionPackets';
import { buildProjectManagementAgentQueue } from './projectManagementAgentQueue';
import {
  buildProjectManagementLifecycleProjection,
  type ProjectManagementLifecycleProjectFact,
} from './projectManagementLifecycleProjection';
import { buildProjectManagementOperationalExport } from './projectManagementOperationalExport';

const project = (
  overrides: Partial<ProjectManagementLifecycleProjectFact> = {},
): ProjectManagementLifecycleProjectFact => ({
  approvedAt: '2026-07-02T09:30:00.000Z',
  channelId: 'channel-project-store-sales',
  id: 'project-store-sales',
  ownerId: 'member-store-owner',
  projectTitle: '门店销售',
  sourceRefs: ['canvas:brd-store-sales', 'secret://model-key'],
  submittedAt: '2026-07-02T08:00:00.000Z',
  tracking: {
    effectRecorded: false,
    progressPercent: 61,
    requirementDone: 5,
    requirementTotal: 9,
    riskStars: 5,
  },
  ...overrides,
});

describe('projectManagementOperationalExport', () => {
  it('builds an audit-ready compact export snapshot without secret refs', () => {
    const now = '2026-07-02T12:00:00.000Z';
    const projects = [
      project(),
      project({
        approvedAt: undefined,
        channelId: 'channel-project-dcn',
        id: 'project-dcn',
        projectTitle: 'DCN',
        rejectedAt: '2026-07-02T10:00:00.000Z',
        rejectionReason: '核心假设缺少数据分析支撑。',
        reviewStartedAt: '2026-07-02T09:30:00.000Z',
        sourceRefs: ['canvas:brd-dcn'],
        tracking: undefined,
      }),
    ];
    const lifecycleProjection = buildProjectManagementLifecycleProjection({ now, projects });
    const agentQueue = buildProjectManagementAgentQueue({ now, projects });
    const actionPackets = buildProjectManagementActionPackets({
      actorId: 'member-pmo',
      agentQueueItems: agentQueue.items,
      attentionItems: lifecycleProjection.attentionQueue,
      now,
    });

    const snapshot = buildProjectManagementOperationalExport({
      actionPackets: actionPackets.packets,
      actorId: 'member-pmo',
      agentQueue,
      lifecycleProjection,
      now,
      workspaceId: 'default',
    });

    expect(snapshot).toMatchObject({
      generatedAt: now,
      generatedBy: 'member-pmo',
      id: 'project-management-operational-export-default-20260702T120000000Z',
      summary: {
        actionPacketCount: 3,
        agentTaskCount: 2,
        approvalRequiredCount: 2,
        attentionCount: 3,
        highRiskActionCount: 1,
        projectCount: 2,
      },
      workspaceId: 'default',
    });
    expect(snapshot.sections.map((section) => section.id)).toEqual(['lifecycle', 'attention', 'agent', 'actions']);
    expect(snapshot.audit.redactions).toEqual(['secret_refs', 'raw_llm_output', 'model_credentials']);
    expect(snapshot.audit.idempotencyKey).toBe(
      'project-management-operational-export:default:project-management-action:project-store-sales:risk_coordination:canvas:brd-store-sales|channel:channel-project-store-sales|agent-task:project-agent-task-project-store-sales-tracking_risk_review|project-management-action:project-dcn:project_channel_follow_up:canvas:brd-dcn|channel:channel-project-dcn|agent-task:project-agent-task-project-dcn-brd_review|project-management-action:project-store-sales:project_channel_follow_up:canvas:brd-store-sales',
    );
    expect(JSON.stringify(snapshot)).not.toContain('secret://');
    expect(snapshot.audit.sourceRefs).toEqual([
      'canvas:brd-store-sales',
      'channel:channel-project-store-sales',
      'canvas:brd-dcn',
      'channel:channel-project-dcn',
      'agent-task:project-agent-task-project-store-sales-tracking_risk_review',
      'agent-task:project-agent-task-project-dcn-brd_review',
    ]);
  });
});
