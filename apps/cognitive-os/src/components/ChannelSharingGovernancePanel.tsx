import { FileText, ListChecks, ShieldCheck, type LucideIcon } from 'lucide-react';

import type { Channel } from '../domain/types';
import { Badge } from './commonUi';

const visibilityLabelByValue: Record<NonNullable<Channel['visibility']>, string> = {
  external: '外部协作频道',
  private: '私有频道',
  public: '公开频道',
  restricted: '受限频道',
};

const governanceIconByKind: Record<ChannelSharingGovernanceKind, LucideIcon> = {
  document: FileText,
  list: ListChecks,
};

type ChannelSharingGovernanceKind = 'document' | 'list';

export function ChannelSharingGovernancePanel({
  artifactTitle,
  channel,
  kind,
  sourceCount,
}: {
  artifactTitle: string;
  channel: Channel;
  kind: ChannelSharingGovernanceKind;
  sourceCount: number;
}) {
  const Icon = governanceIconByKind[kind];
  const visibilityLabel = visibilityLabelByValue[channel.visibility ?? 'private'];
  const externalOrgLabel = channel.externalOrgRefs?.join('、') || '仅内部成员';
  const aiMemoryMode = channel.aiMemoryMode ?? 'standard';
  const ariaLabel = kind === 'document' ? '文档共享治理' : 'List 共享治理';
  const title = kind === 'document' ? '文档共享治理' : 'List 共享治理';
  const actionLabel = kind === 'document' ? '共享文档' : '共享 List';
  const scopeNote =
    kind === 'document'
      ? '共享前需确认外部成员范围、来源引用和敏感信息。'
      : '字段、筛选和来源引用继承频道可见范围。';

  return (
    <section className="channel-sharing-governance" aria-label={ariaLabel}>
      <div className="sharing-governance-main">
        <div className="sharing-governance-title">
          <ShieldCheck size={15} aria-hidden="true" />
          <div>
            <strong>{title}</strong>
            <span>{artifactTitle}</span>
          </div>
        </div>
        <div className="connector-config-meta">
          <span>{visibilityLabel}</span>
          <span>{externalOrgLabel}</span>
          <span>{aiMemoryMode}</span>
          <span>{sourceCount} 个来源引用</span>
        </div>
        <p>{scopeNote}</p>
      </div>
      <div className="sharing-governance-actions">
        <Badge tone={channel.visibility === 'external' ? 'warn' : 'neutral'}>{channel.roomMode ?? 'standard'}</Badge>
        <button className="secondary-action compact-action" type="button">
          <Icon size={14} aria-hidden="true" />
          {actionLabel}
        </button>
      </div>
    </section>
  );
}
