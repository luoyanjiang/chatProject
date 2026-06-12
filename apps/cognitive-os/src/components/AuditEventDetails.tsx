import type { AuditEvent } from '../domain/types';

export interface AuditRecordDetails {
  action: AuditEvent['action'];
  actor: string;
  channelId?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
  permissionScope?: string[];
  result?: string;
  sessionId?: string;
  sourceRefs?: string[];
  targetId: string;
  targetType: AuditEvent['targetType'];
  timestamp?: string;
}

const formatAuditList = (values?: string[]) => (values && values.length > 0 ? values.join(', ') : '未记录');

const formatAuditMetadata = (metadata?: Record<string, unknown>) => {
  if (!metadata || Object.keys(metadata).length === 0) {
    return '未记录';
  }

  return JSON.stringify(metadata);
};

export function AuditEventDetailGrid({ event }: { event: AuditRecordDetails }) {
  const detailItems: Array<[string, string]> = [
    ['eventType', event.action],
    ['actor', event.actor],
    ['targetId', event.targetId],
    ['targetType', event.targetType],
    ['channelId', event.channelId ?? '未记录'],
    ['permissionScope', formatAuditList(event.permissionScope)],
    ['sourceRefs', formatAuditList(event.sourceRefs)],
    ['timestamp', event.timestamp ?? event.createdAt],
    ['sessionId', event.sessionId ?? '未记录'],
    ['result', event.result ?? '未记录'],
    ['metadata', formatAuditMetadata(event.metadata)],
  ];

  return (
    <dl className="audit-detail-grid">
      {detailItems.map(([label, value]) => (
        <div className="audit-detail-field" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
