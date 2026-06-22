import type { AuditExportFilters } from '../components/settingsModel';
import { filterAuditEventsForExport } from '../components/settingsModel';
import type { CognitiveOsApiMode } from '../domain/backendApi';
import { trimTrailingSlash } from '../domain/backendApiPaths';
import type { AuditEvent } from '../domain/types';

interface CreateAuditExportActionsOptions {
  apiMode: CognitiveOsApiMode;
  auditEvents: AuditEvent[];
  setAuditExportStatus: (status: string) => void;
}

export function createAuditExportActions({
  apiMode,
  auditEvents,
  setAuditExportStatus,
}: CreateAuditExportActionsOptions) {
  const auditEventIdSuffix = (filters: AuditExportFilters) =>
    filters.auditEventId?.trim() ? ` · ${filters.auditEventId.trim()}` : '';

  const handleAuditExport = (filters: AuditExportFilters = {}) => {
    if (apiMode.mode === 'backend') {
      const backendBaseUrl = trimTrailingSlash(apiMode.backendBaseUrl);
      const endpoint = new URL(
        `/api/workspaces/${encodeURIComponent(apiMode.workspaceId)}/audit/export`,
        `${backendBaseUrl || window.location.origin}/`,
      );

      if (filters.actor?.trim()) {
        endpoint.searchParams.set('actor', filters.actor.trim());
      }
      if (filters.action && filters.action !== 'all') {
        endpoint.searchParams.set('action', filters.action);
      }
      if (filters.targetType && filters.targetType !== 'all') {
        endpoint.searchParams.set('targetType', filters.targetType);
      }
      if (filters.governance && filters.governance !== 'all') {
        endpoint.searchParams.set('governance', filters.governance);
      }
      if (filters.governanceSeverity && filters.governanceSeverity !== 'all') {
        endpoint.searchParams.set('governanceSeverity', filters.governanceSeverity);
      }
      if (filters.governanceExportEligibility && filters.governanceExportEligibility !== 'all') {
        endpoint.searchParams.set('governanceExportEligibility', filters.governanceExportEligibility);
      }
      if (filters.governanceLegalHold && filters.governanceLegalHold !== 'all') {
        endpoint.searchParams.set('governanceLegalHold', filters.governanceLegalHold);
      }
      if (filters.integration && filters.integration !== 'all') {
        endpoint.searchParams.set('integration', filters.integration);
      }
      if (filters.from?.trim()) {
        endpoint.searchParams.set('from', filters.from.trim());
      }
      if (filters.to?.trim()) {
        endpoint.searchParams.set('to', filters.to.trim());
      }

      void fetch(endpoint)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Audit export failed: ${response.status}`);
          }

          return response.json() as Promise<{ events?: AuditEvent[] }>;
        })
        .then((payload) => {
          const filteredEvents = filterAuditEventsForExport(payload.events ?? [], filters);
          setAuditExportStatus(`最近导出 ${filteredEvents.length} 条审计事件${auditEventIdSuffix(filters)} · backend audit/export`);
        })
        .catch((error: unknown) => {
          setAuditExportStatus(error instanceof Error ? error.message : '审计导出失败');
        });
      return;
    }

    const filteredEvents = filterAuditEventsForExport(auditEvents, filters);
    setAuditExportStatus(`最近导出 ${filteredEvents.length} 条审计事件${auditEventIdSuffix(filters)} · localStorage mock`);
  };

  return {
    handleAuditExport,
  };
}
