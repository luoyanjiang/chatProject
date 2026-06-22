import { useState } from 'react';
import { FileText } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import { AuditEventDetailGrid } from './AuditEventDetails';
import { isNexaosIntegrationAuditEvent } from '../domain/auditExportFilters';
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
  const [auditGovernanceFilter, setAuditGovernanceFilter] =
    useState<NonNullable<AuditExportFilters['governance']>>('all');
  const [auditGovernanceSeverityFilter, setAuditGovernanceSeverityFilter] =
    useState<NonNullable<AuditExportFilters['governanceSeverity']>>('all');
  const [auditGovernanceExportEligibilityFilter, setAuditGovernanceExportEligibilityFilter] =
    useState<NonNullable<AuditExportFilters['governanceExportEligibility']>>('all');
  const [auditGovernanceLegalHoldFilter, setAuditGovernanceLegalHoldFilter] =
    useState<NonNullable<AuditExportFilters['governanceLegalHold']>>('all');
  const [auditIntegrationFilter, setAuditIntegrationFilter] =
    useState<NonNullable<AuditExportFilters['integration']>>('all');
  const [auditFromFilter, setAuditFromFilter] = useState('');
  const [auditToFilter, setAuditToFilter] = useState('');
  const auditActionOptions = Array.from(new Set(auditEvents.map((event) => event.action))).sort();
  const auditTargetTypeOptions = Array.from(new Set(auditEvents.map((event) => event.targetType))).sort();
  const governanceAuditSummary = buildGovernanceAuditSummary(auditEvents);
  const filteredAuditEvents = filterAuditEventsForExport(auditEvents, {
    action: auditActionFilter,
    actor: auditActorFilter,
    from: auditFromFilter,
    governance: auditGovernanceFilter,
    governanceExportEligibility: auditGovernanceExportEligibilityFilter,
    governanceLegalHold: auditGovernanceLegalHoldFilter,
    governanceSeverity: auditGovernanceSeverityFilter,
    integration: auditIntegrationFilter,
    targetType: auditTargetTypeFilter,
    to: auditToFilter,
  });
  const recentAuditRows = filteredAuditEvents.slice(0, 20);
  const searchAnswerAuditCount = auditEvents.filter((event) => event.action === 'search.answer_generated').length;
  const agentHubAuditCount = auditEvents.filter((event) => isNexaosIntegrationAuditEvent(event, 'agenthub')).length;
  const ontoCoreAuditCount = auditEvents.filter((event) => isNexaosIntegrationAuditEvent(event, 'ontocore')).length;
  const slackFanoutAuditCount = auditEvents.filter((event) =>
    isNexaosIntegrationAuditEvent(event, 'slack_fanout'),
  ).length;
  const jiraFanoutAuditCount = auditEvents.filter((event) => isNexaosIntegrationAuditEvent(event, 'jira_fanout')).length;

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
          <span>Governance</span>
          <select
            aria-label="审计治理范围筛选"
            onChange={(event) =>
              setAuditGovernanceFilter(event.target.value as NonNullable<AuditExportFilters['governance']>)
            }
            value={auditGovernanceFilter}
          >
            <option value="all">全部治理事件</option>
            <option value="work_artifact">Canvas/List 治理发现</option>
          </select>
        </label>
        <label className="channel-create-field">
          <span>NexaOS</span>
          <select
            aria-label="NexaOS 集成筛选"
            onChange={(event) =>
              setAuditIntegrationFilter(event.target.value as NonNullable<AuditExportFilters['integration']>)
            }
            value={auditIntegrationFilter}
          >
            <option value="all">全部集成事件</option>
            <option value="agenthub">AgentHub</option>
            <option value="ontocore">OntoCore</option>
            <option value="slack_fanout">Slack fan-out</option>
            <option value="jira_fanout">Jira fan-out</option>
          </select>
        </label>
        <label className="channel-create-field">
          <span>Export</span>
          <select
            aria-label="治理导出资格筛选"
            onChange={(event) =>
              setAuditGovernanceExportEligibilityFilter(
                event.target.value as NonNullable<AuditExportFilters['governanceExportEligibility']>,
              )
            }
            value={auditGovernanceExportEligibilityFilter}
          >
            <option value="all">全部导出资格</option>
            <option value="blocked">blocked</option>
            <option value="review_required">review_required</option>
            <option value="eligible">eligible</option>
          </select>
        </label>
        <label className="channel-create-field">
          <span>Legal Hold</span>
          <select
            aria-label="Legal hold 建议筛选"
            onChange={(event) =>
              setAuditGovernanceLegalHoldFilter(
                event.target.value as NonNullable<AuditExportFilters['governanceLegalHold']>,
              )
            }
            value={auditGovernanceLegalHoldFilter}
          >
            <option value="all">全部 legal hold</option>
            <option value="recommended">recommended</option>
            <option value="not_recommended">not_recommended</option>
          </select>
        </label>
        <label className="channel-create-field">
          <span>Severity</span>
          <select
            aria-label="治理发现严重性筛选"
            onChange={(event) =>
              setAuditGovernanceSeverityFilter(
                event.target.value as NonNullable<AuditExportFilters['governanceSeverity']>,
              )
            }
            value={auditGovernanceSeverityFilter}
          >
            <option value="all">全部严重性</option>
            <option value="restricted">restricted</option>
            <option value="review">review</option>
            <option value="info">info</option>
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
        {searchAnswerAuditCount > 0 && (
          <button
            className="secondary-action"
            onClick={() =>
              onAuditExport({
                action: 'search.answer_generated',
                targetType: 'SignalHubSearchAnswer',
              })
            }
            type="button"
          >
            导出 AI 搜索回答审计
          </button>
        )}
        <button
          className="secondary-action"
          onClick={() =>
            onAuditExport({
              action: auditActionFilter,
              actor: auditActorFilter,
              from: auditFromFilter,
              governance: auditGovernanceFilter,
                governanceExportEligibility: auditGovernanceExportEligibilityFilter,
                governanceLegalHold: auditGovernanceLegalHoldFilter,
                governanceSeverity: auditGovernanceSeverityFilter,
                integration: auditIntegrationFilter,
                targetType: auditTargetTypeFilter,
                to: auditToFilter,
              })
          }
          type="button"
        >
            导出审计 JSON
          </button>
        {agentHubAuditCount > 0 && (
          <button className="secondary-action" onClick={() => onAuditExport({ integration: 'agenthub' })} type="button">
            导出 AgentHub 审计
          </button>
        )}
        {ontoCoreAuditCount > 0 && (
          <button className="secondary-action" onClick={() => onAuditExport({ integration: 'ontocore' })} type="button">
            导出 OntoCore 审计
          </button>
        )}
        {auditExportStatus && <Badge tone="positive">{auditExportStatus}</Badge>}
      </div>
      <section className="settings-audit-governance" role="region" aria-label="外部与跨频道审计">
        <div className="connector-config-heading">
          <h3>外部与跨频道审计</h3>
          <p>把外部成员变更、跨频道证据审批、Context 与 Agent 事件从导出池中提前浮出。</p>
        </div>
        <div className="connector-config-meta">
          <span>{`外部成员变更 ${governanceAuditSummary.externalMemberChangeCount}`}</span>
          <span>{`跨频道证据审批 ${governanceAuditSummary.crossChannelEvidenceApprovalCount}`}</span>
          <span>{`AgentHub ${agentHubAuditCount}`}</span>
          <span>{`OntoCore ${ontoCoreAuditCount}`}</span>
          <span>{`Slack fan-out ${slackFanoutAuditCount}`}</span>
          <span>{`Jira fan-out ${jiraFanoutAuditCount}`}</span>
        </div>
        <p className="notice-text">跨频道证据审批需要来源频道和目标频道管理员确认，SignalHub 只展示可追溯审计行。</p>
        {recentAuditRows.length === 0 ? (
          <div className="audit-row">
            <strong>暂无治理审计行</strong>
            <span>外部成员协作或跨频道证据审批发生后，会在这里显示最近记录。</span>
          </div>
        ) : (
          <div className="audit-list">
            {recentAuditRows.map((row) => (
              <article className="audit-row" key={row.id}>
                <strong>{row.action}</strong>
                <span>{row.summary}</span>
                <AuditEventDetailGrid event={row} />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
