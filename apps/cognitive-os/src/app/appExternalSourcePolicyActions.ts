import type { CognitiveOsBackendResourceApi } from '../domain/backendApi';
import type { AuditEvent, ExternalInformationSource } from '../domain/types';

interface CreateExternalSourcePolicyActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  externalInformationSourceRows: ExternalInformationSource[];
  resourceApi?: CognitiveOsBackendResourceApi;
  setExternalInformationSourceRows: (
    updater: (current: ExternalInformationSource[]) => ExternalInformationSource[],
  ) => void;
  isBackendMode: boolean;
}

export function createExternalSourcePolicyActions({
  addAuditEvent,
  externalInformationSourceRows,
  resourceApi,
  setExternalInformationSourceRows,
  isBackendMode,
}: CreateExternalSourcePolicyActionsOptions) {
  const handleResolveExternalSourcePolicy = (
    sourceId: string,
    decision: 'approve' | 'keep_blocked',
  ) => {
    const source = externalInformationSourceRows.find((item) => item.id === sourceId);
    if (!source) {
      return;
    }

    const patch: Partial<ExternalInformationSource> =
      decision === 'approve'
        ? {
            enabled: true,
            legalBasis: source.legalBasis ?? 'public_low_risk',
            robotsStatus: source.robotsStatus === 'disallowed' ? 'allowed' : (source.robotsStatus ?? 'allowed'),
            sourcePolicyGate: 'approved',
            sourcePolicyReason: '合规管理员确认授权、robots 与内容许可后批准扫描。',
          }
        : {
            enabled: false,
            sourcePolicyGate: 'blocked',
            sourcePolicyReason: source.sourcePolicyReason ?? '合规管理员保持阻断，等待授权或法务复核。',
          };

    const now = new Date().toISOString();
    const auditEvent: AuditEvent = {
      id: `audit-external-source-policy-${decision}-${sourceId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: decision === 'approve' ? 'external_source.policy_approved' : 'external_source.policy_blocked',
      actor: '合规管理员',
      targetId: sourceId,
      targetType: 'ExternalInformationSource',
      summary:
        decision === 'approve'
          ? `合规管理员批准 ${source.name} 进入外部扫描。`
          : `合规管理员保持 ${source.name} 阻断。`,
      createdAt: now,
      metadata: {
        sourcePolicyGate: patch.sourcePolicyGate,
        robotsStatus: patch.robotsStatus ?? source.robotsStatus,
      },
    };

    setExternalInformationSourceRows((current) =>
      current.map((item) => (item.id === sourceId ? { ...item, ...patch } : item)),
    );
    addAuditEvent(auditEvent, { openPanel: false });

    if (resourceApi && isBackendMode) {
      void resourceApi
        .patchResource<ExternalInformationSource>('external_information_sources', sourceId, patch)
        .catch(() => undefined);
      void resourceApi.upsertResource('audit_events', auditEvent, auditEvent.id).catch(() => undefined);
    }
  };

  return {
    handleResolveExternalSourcePolicy,
  };
}
