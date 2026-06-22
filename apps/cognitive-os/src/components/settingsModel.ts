import type { EnterpriseRoleBinding } from '../domain/enterpriseAccess';
import { isNexaosIntegrationAuditEvent, type AuditExportIntegrationFilter } from '../domain/auditExportFilters';
import type { ProjectManagementConnectorConfig, AuditEvent, Channel } from '../domain/types';

export interface AuditExportFilters {
  action?: AuditEvent['action'] | 'all';
  actor?: string;
  auditEventId?: string;
  from?: string;
  governance?: 'all' | 'work_artifact';
  governanceExportEligibility?: 'all' | 'blocked' | 'eligible' | 'review_required';
  governanceLegalHold?: 'all' | 'recommended' | 'not_recommended';
  governanceSeverity?: 'all' | 'info' | 'restricted' | 'review';
  integration?: AuditExportIntegrationFilter;
  targetType?: AuditEvent['targetType'] | 'all';
  to?: string;
}

export interface GovernanceAuditRow {
  id: string;
  action: AuditEvent['action'];
  actor: string;
  category: 'external_member_change' | 'cross_channel_evidence_approval';
  categoryLabel: string;
  createdAt: string;
  summary: string;
  targetId: string;
  targetType: AuditEvent['targetType'];
}

export interface GovernanceAuditSummary {
  crossChannelEvidenceApprovalCount: number;
  externalMemberChangeCount: number;
  recentRows: GovernanceAuditRow[];
}

export interface ExternalCollaborationGovernanceSummary {
  exportScopeLabel: string;
  externalChannelCount: number;
  retentionCoverageLabel: string;
  retentionPolicyRefsLabel: string;
  sensitiveCueLabel: string;
}

export type RoleBindingStatus = NonNullable<EnterpriseRoleBinding['status']>;
export type JiraConnectorSettings = NonNullable<ProjectManagementConnectorConfig['jira']>;

const defaultJiraConnectorSettings: JiraConnectorSettings = {
  authMode: 'api_token',
  deploymentKind: 'cloud',
  fieldMap: {
    epicLink: '',
    epicName: '',
    labels: '',
    sourceId: 'customfield_12000',
    traceability: 'customfield_12001',
  },
  issueTypeMap: {
    epic: 'Epic',
    subtask: 'Sub-task',
    workItem: 'Task',
  },
  secretRefs: {
    apiToken: 'secret://jira/api-token',
    baseUrl: 'secret://jira/base-url',
    email: 'secret://jira/email',
    projectKey: 'secret://jira/project-key',
    webhookSecret: 'secret://jira/webhook-secret',
  },
};

const parseAuditExportDate = (value?: string) => {
  if (!value?.trim()) {
    return undefined;
  }

  const timestamp = Date.parse(value.trim());

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const externalMemberAuditActions = new Set<AuditEvent['action']>([
  'channel.member_invited',
  'channel.member_invitation_accepted',
  'channel.member_invitation_rejected',
  'channel.member_invitation_revoked',
  'channel.member_role_updated',
  'channel.member_removed',
]);

const externalCollaborationHints = [
  '外部',
  'external',
  'external-org',
  'guest',
  '客户',
  '合作方',
  '供应商',
  'partner',
  'vendor',
  'customer',
];

const crossChannelHints = ['跨频道', 'cross-channel', 'cross_channel', 'approved_cross_channel'];
const evidenceHints = ['证据', 'evidence', '引用', '复用', 'recommend'];

const searchableAuditText = (event: AuditEvent) =>
  [event.action, event.actor, event.targetId, event.targetType, event.summary].join(' ').toLowerCase();

const hasAnyHint = (text: string, hints: string[]) => hints.some((hint) => text.includes(hint.toLowerCase()));

const isExternalMemberAuditEvent = (event: AuditEvent) =>
  event.targetType === 'ChannelMember' &&
  externalMemberAuditActions.has(event.action) &&
  hasAnyHint(searchableAuditText(event), externalCollaborationHints);

const isCrossChannelEvidenceApprovalAuditEvent = (event: AuditEvent) => {
  if (event.action !== 'governance.approval_approved') {
    return false;
  }

  const text = searchableAuditText(event);
  return hasAnyHint(text, crossChannelHints) && hasAnyHint(text, evidenceHints);
};

const auditEventTimestamp = (event: { createdAt: string }) => parseAuditExportDate(event.createdAt) ?? 0;

const governanceDiscoveryAuditAction: AuditEvent['action'] = 'channel_artifact.governance_discovery_recorded';

const metadataText = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return typeof value === 'string' ? value : undefined;
};

const metadataBoolean = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return value === true || value === 'true';
};

const isWorkArtifactGovernanceDiscoveryAuditEvent = (event: AuditEvent) =>
  event.action === governanceDiscoveryAuditAction &&
  (event.targetType === 'ChannelCanvasBlock' || event.targetType === 'ChannelListItem');

export const buildGovernanceAuditSummary = (events: AuditEvent[], limit = 6): GovernanceAuditSummary => {
  const rows = events.flatMap<GovernanceAuditRow>((event) => {
    if (isExternalMemberAuditEvent(event)) {
      return [
        {
          id: event.id,
          action: event.action,
          actor: event.actor,
          category: 'external_member_change',
          categoryLabel: '外部成员变更',
          createdAt: event.createdAt,
          summary: event.summary,
          targetId: event.targetId,
          targetType: event.targetType,
        },
      ];
    }

    if (isCrossChannelEvidenceApprovalAuditEvent(event)) {
      return [
        {
          id: event.id,
          action: event.action,
          actor: event.actor,
          category: 'cross_channel_evidence_approval',
          categoryLabel: '跨频道证据审批',
          createdAt: event.createdAt,
          summary: event.summary,
          targetId: event.targetId,
          targetType: event.targetType,
        },
      ];
    }

    return [];
  });
  const sortedRows = [...rows].sort((left, right) => auditEventTimestamp(right) - auditEventTimestamp(left));

  return {
    crossChannelEvidenceApprovalCount: rows.filter((row) => row.category === 'cross_channel_evidence_approval').length,
    externalMemberChangeCount: rows.filter((row) => row.category === 'external_member_change').length,
    recentRows: sortedRows.slice(0, limit),
  };
};

export const buildExternalCollaborationGovernanceSummary = (
  channels: Channel[],
): ExternalCollaborationGovernanceSummary => {
  const externalChannels = channels.filter((channel) => channel.visibility === 'external');
  const externalChannelCount = externalChannels.length;
  const retentionPolicyRefs = Array.from(
    new Set(externalChannels.map((channel) => channel.retentionPolicyId).filter((ref): ref is string => Boolean(ref))),
  ).sort();
  const retentionPolicyBoundCount = externalChannels.filter((channel) => channel.retentionPolicyId).length;
  const metadataOnlyCount = externalChannels.filter(
    (channel) => channel.aiMemoryMode === 'metadata_only' || channel.aiMemoryMode === 'no_long_term_memory',
  ).length;
  const encryptedRoomCount = externalChannels.filter(
    (channel) => channel.roomMode === 'encrypted_metadata_only',
  ).length;
  const retentionStatus =
    externalChannelCount === 0 || retentionPolicyBoundCount === externalChannelCount ? '已绑定' : '待补齐';
  const sensitiveCueLabel =
    externalChannelCount > 0 && metadataOnlyCount === externalChannelCount && encryptedRoomCount === externalChannelCount
      ? '敏感信息提示 metadata-only / encrypted room'
      : `敏感信息提示 ${metadataOnlyCount}/${externalChannelCount} metadata-only`;

  return {
    exportScopeLabel: '外部导出 显式共享文档/List + 审计导出',
    externalChannelCount,
    retentionCoverageLabel: `外部数据保留 ${retentionPolicyBoundCount}/${externalChannelCount} ${retentionStatus}`,
    retentionPolicyRefsLabel: retentionPolicyRefs.join('、') || '待绑定 retention policy ref',
    sensitiveCueLabel,
  };
};

export const filterAuditEventsForExport = (events: AuditEvent[], filters: AuditExportFilters = {}) => {
  const actorFilter = filters.actor?.trim().toLowerCase();
  const auditEventIdFilter = filters.auditEventId?.trim();
  const from = parseAuditExportDate(filters.from);
  const to = parseAuditExportDate(filters.to);

  return events.filter((event) => {
    if (auditEventIdFilter && event.id !== auditEventIdFilter) {
      return false;
    }

    if (actorFilter && !event.actor.toLowerCase().includes(actorFilter)) {
      return false;
    }

    if (filters.action && filters.action !== 'all' && event.action !== filters.action) {
      return false;
    }

    if (filters.targetType && filters.targetType !== 'all' && event.targetType !== filters.targetType) {
      return false;
    }

    if (filters.integration && filters.integration !== 'all' && !isNexaosIntegrationAuditEvent(event, filters.integration)) {
      return false;
    }

    if (filters.governance === 'work_artifact' && !isWorkArtifactGovernanceDiscoveryAuditEvent(event)) {
      return false;
    }

    if (
      filters.governanceSeverity &&
      filters.governanceSeverity !== 'all' &&
      metadataText(event.metadata, 'severity') !== filters.governanceSeverity
    ) {
      return false;
    }

    if (
      filters.governanceExportEligibility &&
      filters.governanceExportEligibility !== 'all' &&
      metadataText(event.metadata, 'exportEligibility') !== filters.governanceExportEligibility
    ) {
      return false;
    }

    if (filters.governanceLegalHold && filters.governanceLegalHold !== 'all') {
      const legalHoldRecommended = metadataBoolean(event.metadata, 'legalHoldRecommended');

      if (filters.governanceLegalHold === 'recommended' && !legalHoldRecommended) {
        return false;
      }

      if (filters.governanceLegalHold === 'not_recommended' && legalHoldRecommended) {
        return false;
      }
    }

    const createdAt = parseAuditExportDate(event.createdAt);
    if (createdAt === undefined) {
      return from === undefined && to === undefined;
    }

    if (from !== undefined && createdAt < from) {
      return false;
    }

    return !(to !== undefined && createdAt > to);
  });
};

export const buildJiraConnectorSettings = (config?: ProjectManagementConnectorConfig): JiraConnectorSettings => ({
  authMode: config?.jira?.authMode ?? defaultJiraConnectorSettings.authMode,
  deploymentKind: config?.jira?.deploymentKind ?? defaultJiraConnectorSettings.deploymentKind,
  fieldMap: {
    ...defaultJiraConnectorSettings.fieldMap,
    ...config?.jira?.fieldMap,
  },
  issueTypeMap: {
    ...defaultJiraConnectorSettings.issueTypeMap,
    ...config?.jira?.issueTypeMap,
  },
  secretRefs: {
    ...defaultJiraConnectorSettings.secretRefs,
    ...config?.jira?.secretRefs,
  },
});

export const configuredSecretsForJiraSettings = (settings: JiraConnectorSettings) => {
  const configuredSecrets = new Set<string>();
  if (settings.secretRefs.baseUrl) configuredSecrets.add('JIRA_BASE_URL');
  if (settings.deploymentKind) configuredSecrets.add('JIRA_DEPLOYMENT_KIND');
  if (settings.secretRefs.projectKey) configuredSecrets.add('JIRA_PROJECT_KEY');
  if (settings.authMode === 'pat' && settings.secretRefs.personalAccessToken) {
    configuredSecrets.add('JIRA_PERSONAL_ACCESS_TOKEN');
  }
  if (settings.authMode === 'oauth_app') {
    if (settings.secretRefs.cloudId) configuredSecrets.add('JIRA_CLOUD_ID');
    if (settings.secretRefs.bearerToken) configuredSecrets.add('JIRA_OAUTH_BEARER_TOKEN');
  }
  if (settings.authMode === 'api_token') {
    if (settings.secretRefs.email) configuredSecrets.add('JIRA_EMAIL');
    if (settings.secretRefs.apiToken) configuredSecrets.add('JIRA_API_TOKEN');
  }

  return [...configuredSecrets];
};
