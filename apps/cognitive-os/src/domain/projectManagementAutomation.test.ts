import { describe, expect, it } from 'vitest';
import type { ProjectManagementActionPacket } from './projectManagementActionPackets';
import { buildProjectManagementAutomationPreview } from './projectManagementAutomation';

const packet: ProjectManagementActionPacket = {
  actorId: 'member-pmo',
  approvalPolicy: 'PMO 和项目管理委员会确认后才能写入项目频道或外部项目系统。',
  createdAt: '2026-07-02T12:00:00.000Z',
  id: 'project-action-project-owned-cars-risk_coordination',
  idempotencyKey: 'project-management-action:project-owned-cars:risk_coordination:canvas:brd-owned-cars',
  kind: 'risk_coordination',
  projectId: 'project-owned-cars',
  projectTitle: '自营收车',
  requiresApproval: true,
  riskLevel: 'high',
  sourceRefs: ['canvas:brd-owned-cars'],
  suggestedCommand: {
    payload: { projectId: 'project-owned-cars' },
    type: 'committee_review',
  },
  summary: '高风险需要 PMO 协调。',
  target: 'project_management_committee',
  title: '自营收车 风险协调',
};

describe('projectManagementAutomation', () => {
  it('matches action packets to human-confirmed automation previews', () => {
    const preview = buildProjectManagementAutomationPreview({
      actionPackets: [packet],
      rules: [
        {
          actionTarget: 'project_management_committee',
          enabled: true,
          id: 'rule-high-risk-review',
          name: '高风险进入委员会协调',
          triggerKind: 'risk_coordination',
        },
      ],
    });

    expect(preview.summary).toEqual({
      enabledRules: 1,
      matchedPackets: 1,
      requiresApproval: 1,
    });
    expect(preview.rows[0]).toMatchObject({
      packetId: packet.id,
      projectTitle: '自营收车',
      ruleId: 'rule-high-risk-review',
      status: 'requires_human_confirmation',
    });
  });

  it('ignores disabled rules and unmatched targets', () => {
    const preview = buildProjectManagementAutomationPreview({
      actionPackets: [packet],
      rules: [
        {
          actionTarget: 'project_channel',
          enabled: true,
          id: 'rule-channel-follow-up',
          name: '频道跟进',
          triggerKind: 'risk_coordination',
        },
        {
          actionTarget: 'project_management_committee',
          enabled: false,
          id: 'rule-disabled',
          name: '停用规则',
          triggerKind: 'risk_coordination',
        },
      ],
    });

    expect(preview.rows).toEqual([]);
    expect(preview.summary).toEqual({
      enabledRules: 1,
      matchedPackets: 0,
      requiresApproval: 0,
    });
  });
});
