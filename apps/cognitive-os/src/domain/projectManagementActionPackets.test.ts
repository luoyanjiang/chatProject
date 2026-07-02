import { describe, expect, it } from 'vitest';
import { buildProjectManagementActionPackets } from './projectManagementActionPackets';
import type { ProjectManagementAgentQueueItem } from './projectManagementAgentQueue';
import type { ProjectManagementLifecycleAttentionItem } from './projectManagementLifecycleProjection';

const highRiskAttention: ProjectManagementLifecycleAttentionItem = {
  nextAction: '在项目跟进页打开风险详情，生成 PMO 协调或项目频道风险讨论。',
  projectId: 'project-store-sales',
  projectTitle: '门店销售',
  reason: '5 星风险，需要管理者确认进度、资源或范围。',
  reasonCode: 'tracking_high_risk',
  sourceRefs: ['canvas:brd-store-sales', 'list:req-store-sales'],
  tone: 'critical',
};

const agentItem = (
  overrides: Partial<ProjectManagementAgentQueueItem> = {},
): ProjectManagementAgentQueueItem => ({
  agentInput: {
    actorId: 'project-management-agent',
    channelId: 'channel-project-store-sales',
    context: {
      requirementSummary: '需求 5/9，进度 61%，风险 5 星，效果待回收。',
      riskSummary: '5 星高风险。',
    },
    projectId: 'project-store-sales',
    projectOwner: 'member-store-owner',
    projectTitle: '门店销售',
    sourceRefs: ['canvas:brd-store-sales', 'channel:channel-project-store-sales'],
    task: 'tracking_risk_review',
  },
  expectedHumanConfirmation: 'PMO 确认风险动作后再写入项目频道或外部系统。',
  id: 'project-agent-task-project-store-sales-tracking_risk_review',
  priority: 'P0',
  projectId: 'project-store-sales',
  projectTitle: '门店销售',
  reason: '5 星风险需要复核资源、范围和交付阻塞。',
  task: 'tracking_risk_review',
  ...overrides,
});

describe('projectManagementActionPackets', () => {
  it('dedupes lifecycle attention and agent work into one high-risk committee packet', () => {
    const result = buildProjectManagementActionPackets({
      actorId: 'member-pmo',
      agentQueueItems: [agentItem()],
      attentionItems: [highRiskAttention],
      now: '2026-07-02T12:00:00.000Z',
    });

    expect(result.summary).toMatchObject({
      highRisk: 1,
      requiresApproval: 1,
      total: 1,
    });
    expect(result.packets[0]).toMatchObject({
      actorId: 'member-pmo',
      approvalPolicy: 'PMO 和项目管理委员会确认后才能写入项目频道或外部项目系统。',
      id: 'project-action-project-store-sales-risk_coordination',
      kind: 'risk_coordination',
      projectTitle: '门店销售',
      requiresApproval: true,
      riskLevel: 'high',
      target: 'project_management_committee',
    });
    expect(result.packets[0].sourceRefs).toEqual([
      'canvas:brd-store-sales',
      'list:req-store-sales',
      'channel:channel-project-store-sales',
      'agent-task:project-agent-task-project-store-sales-tracking_risk_review',
    ]);
    expect(result.packets[0].idempotencyKey).toBe(
      'project-management-action:project-store-sales:risk_coordination:canvas:brd-store-sales|list:req-store-sales|channel:channel-project-store-sales|agent-task:project-agent-task-project-store-sales-tracking_risk_review',
    );
    expect(result.packets[0].suggestedCommand).toMatchObject({
      type: 'committee_review',
      payload: {
        projectId: 'project-store-sales',
        riskLevel: 'high',
      },
    });
  });

  it('routes priority and retrospective actions to the right governed targets', () => {
    const result = buildProjectManagementActionPackets({
      actorId: 'member-pmo',
      agentQueueItems: [
        agentItem({
          agentInput: {
            actorId: 'project-management-agent',
            channelId: 'channel-project-dcn',
            context: {
              priorityModelSummary: '当前优先级排名 #2，需要复核参数和资源承诺。',
            },
            projectId: 'project-dcn',
            projectOwner: 'member-dcn-owner',
            projectTitle: 'DCN',
            sourceRefs: ['canvas:brd-dcn', 'channel:channel-project-dcn'],
            task: 'priority_parameter_suggestion',
          },
          expectedHumanConfirmation: '委员会确认参数后才能发布最新项目优先级。',
          id: 'project-agent-task-project-dcn-priority_parameter_suggestion',
          priority: 'P1',
          projectId: 'project-dcn',
          projectTitle: 'DCN',
          reason: '已通过立项，需要生成优先级模型参数建议和校准说明。',
          task: 'priority_parameter_suggestion',
        }),
      ],
      attentionItems: [
        {
          nextAction: '由项目管理 Agent 提炼经验教训，并在项目频道确认后进入知识回流。',
          projectId: 'project-category-motion',
          projectTitle: '品类动效',
          reason: '已有上线效果证据，但还缺少可验收的知识提案。',
          reasonCode: 'retrospective_learning_pending',
          sourceRefs: ['canvas:retro-category-motion'],
          tone: 'info',
        },
      ],
      now: '2026-07-02T12:00:00.000Z',
    });

    expect(result.packets.map((packet) => packet.kind)).toEqual([
      'priority_parameter_review',
      'retrospective_learning_handoff',
    ]);
    expect(result.summary.byTarget).toMatchObject({
      ontocore_learning: 1,
      project_management_committee: 1,
    });
    expect(result.packets.find((packet) => packet.kind === 'priority_parameter_review')).toMatchObject({
      approvalPolicy: '项目管理委员会确认模型参数后才能发布优先级。',
      suggestedCommand: {
        type: 'committee_review',
      },
      target: 'project_management_committee',
    });
    expect(result.packets.find((packet) => packet.kind === 'retrospective_learning_handoff')).toMatchObject({
      approvalPolicy: '复盘人确认事实和经验边界后才能进入知识回流。',
      suggestedCommand: {
        type: 'knowledge_return_request',
      },
      target: 'ontocore_learning',
    });
  });
});
