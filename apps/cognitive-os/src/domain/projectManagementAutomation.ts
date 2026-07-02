import type {
  ProjectManagementActionPacket,
  ProjectManagementActionPacketKind,
  ProjectManagementActionTarget,
} from './projectManagementActionPackets';

export interface ProjectManagementAutomationRule {
  actionTarget: ProjectManagementActionTarget;
  enabled: boolean;
  id: string;
  name: string;
  triggerKind: ProjectManagementActionPacketKind;
}

export type ProjectManagementAutomationPreviewStatus = 'ready' | 'requires_human_confirmation';

export interface ProjectManagementAutomationPreview {
  rows: Array<{
    packetId: string;
    projectTitle: string;
    ruleId: string;
    ruleName: string;
    status: ProjectManagementAutomationPreviewStatus;
    target: ProjectManagementActionTarget;
  }>;
  summary: {
    enabledRules: number;
    matchedPackets: number;
    requiresApproval: number;
  };
}

export const buildProjectManagementAutomationPreview = ({
  actionPackets,
  rules,
}: {
  actionPackets: ProjectManagementActionPacket[];
  rules: ProjectManagementAutomationRule[];
}): ProjectManagementAutomationPreview => {
  const enabledRules = rules.filter((rule) => rule.enabled);
  const rows = enabledRules.flatMap((rule) =>
    actionPackets
      .filter((packet) => packet.kind === rule.triggerKind && packet.target === rule.actionTarget)
      .map((packet) => {
        const status: ProjectManagementAutomationPreviewStatus = packet.requiresApproval
          ? 'requires_human_confirmation'
          : 'ready';

        return {
          packetId: packet.id,
          projectTitle: packet.projectTitle,
          ruleId: rule.id,
          ruleName: rule.name,
          status,
          target: packet.target,
        };
      }),
  );

  return {
    rows,
    summary: {
      enabledRules: enabledRules.length,
      matchedPackets: rows.length,
      requiresApproval: rows.filter((row) => row.status === 'requires_human_confirmation').length,
    },
  };
};
