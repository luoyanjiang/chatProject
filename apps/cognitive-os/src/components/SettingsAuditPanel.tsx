import { useState } from 'react';
import { FileText } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import {
  buildGovernanceAuditSummary,
  filterAuditEventsForExport,
  type AuditExportFilters,
} from './settingsModel';
import type { CognitiveOsApiMode } from '../domain/backendApi';
import type { AuditEvent } from '../domain/types';

export function SettingsAuditExportPanel({
  apiMode,
  auditEvents,
  auditExportStatus,
  onAuditExport,
}: {
  apiMode: CognitiveOsApiMode;
  auditEvents: AuditEvent[];
  auditExportStatus?: string;
  onAuditExport: (filters?: AuditExportFilters) => void;
}) {
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<AuditEvent['action'] | 'all'>('all');
  const [auditTargetTypeFilter, setAuditTargetTypeFilter] = useState<AuditEvent['targetType'] | 'all'>('all');
  const [auditFromFilter, setAuditFromFilter] = useState('');
  const [auditToFilter, setAuditToFilter] = useState('');
  const auditActionOptions = Array.from(new Set(auditEvents.map((event) => event.action))).sort();
  const auditTargetTypeOptions = Array.from(new Set(auditEvents.map((event) => event.targetType))).sort();
  const governanceAuditSummary = buildGovernanceAuditSummary(auditEvents);
  const filteredAuditEvents = filterAuditEventsForExport(auditEvents, {
    action: auditActionFilter,
    actor: auditActorFilter,
    from: auditFromFilter,
    targetType: auditTargetTypeFilter,
    to: auditToFilter,
  });

  return (
    <div className="panel">
      <PanelHeader
        icon={FileText}
        title="审计导出"
        detail={apiMode.mode === 'backend' ? 'backend audit/export' : 'localStorage mock'}
      />
      <StructuredList
        items={[
          ['当前来源', apiMode.mode === 'backend' ? '后端审计表' : '本地快照'],
          ['事件数量', `${auditEvents.length} 条`],
          ['匹配事件', `${filteredAuditEvents.length} 条`],
          ['导出格式', 'cognitive-os.audit-export.v1 / JSON'],
        ]}
      />
      <div className="settings-control-grid">
        <label className="channel-create-field">
          <span>Actor</span>
          <input
            aria-label="审计 actor 筛选"
            onChange={(event) => setAuditActorFilter(event.target.value)}
            placeholder="例如：Jira / 合规管理员"
            value={auditActorFilter}
          />
        </label>
        <label className="channel-create-field">
          <span>Action</span>
          <select
            aria-label="审计 action 筛选"
            onChange={(event) => setAuditActionFilter(event.target.value as AuditEvent['action'] | 'all')}
            value={auditActionFilter}
          >
            <option value="all">全部 action</option>
            {auditActionOptions.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>Target Type</span>
          <select
            aria-label="审计 targetType 筛选"
            onChange={(event) => setAuditTargetTypeFilter(event.target.value as AuditEvent['targetType'] | 'all')}
            value={auditTargetTypeFilter}
          >
            <option value="all">全部 targetType</option>
            {auditTargetTypeOptions.map((targetType) => (
              <option key={targetType} value={targetType}>
                {targetType}
              </option>
            ))}
          </select>
        </label>
        <label className="channel-create-field">
          <span>From</span>
          <input
            aria-label="审计开始时间筛选"
            onChange={(event) => setAuditFromFilter(event.target.value)}
            placeholder="2026-05-25T00:00:00.000Z"
            value={auditFromFilter}
          />
        </label>
        <label className="channel-create-field">
          <span>To</span>
          <input
            aria-label="审计结束时间筛选"
            onChange={(event) => setAuditToFilter(event.target.value)}
            placeholder="2026-05-26T00:00:00.000Z"
            value={auditToFilter}
          />
        </label>
      </div>
      <div className="package-actions">
        <button
          className="secondary-action"
          onClick={() =>
            onAuditExport({
              action: auditActionFilter,
              actor: auditActorFilter,
              from: auditFromFilter,
              targetType: auditTargetTypeFilter,
              to: auditToFilter,
            })
          }
          type="button"
        >
          导出审计 JSON
        </button>
        {auditExportStatus && <Badge tone="positive">{auditExportStatus}</Badge>}
      </div>
      <section className="settings-audit-governance" role="region" aria-label="外部与跨频道审计">
        <div className="connector-config-heading">
          <h3>外部与跨频道审计</h3>
          <p>把外部成员变更和跨频道证据审批从导出池中提前浮出，便于管理员复核协作边界。</p>
        </div>
        <div className="connector-config-meta">
          <span>{`外部成员变更 ${governanceAuditSummary.externalMemberChangeCount}`}</span>
          <span>{`跨频道证据审批 ${governanceAuditSummary.crossChannelEvidenceApprovalCount}`}</span>
        </div>
        <p className="notice-text">跨频道证据审批需要来源频道和目标频道管理员确认，SignalHub 只展示可追溯审计行。</p>
        {governanceAuditSummary.recentRows.length === 0 ? (
          <div className="audit-row">
            <strong>暂无治理审计行</strong>
            <span>外部成员协作或跨频道证据审批发生后，会在这里显示最近记录。</span>
          </div>
        ) : (
          <div className="audit-list">
            {governanceAuditSummary.recentRows.map((row) => (
              <article className="audit-row" key={`${row.category}:${row.id}`}>
                <strong>{row.categoryLabel}</strong>
                <span>{row.action}</span>
                <span>{row.summary}</span>
                <span>{`${row.actor} · ${row.createdAt}`}</span>
                <span>{`${row.targetType}:${row.targetId}`}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
