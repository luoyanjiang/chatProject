import { ShieldCheck } from 'lucide-react';
import type { Channel, ChannelArtifactPermissions, ChannelMember } from '../domain/types';
import { Badge } from './commonUi';

const visibilityOptions: Array<{
  description: string;
  label: string;
  value: ChannelArtifactPermissions['visibility'];
}> = [
  {
    description: '沿用当前频道成员可见范围。',
    label: '频道成员',
    value: 'channel_members',
  },
  {
    description: '只允许明确指定的人访问。',
    label: '指定成员',
    value: 'specific_members',
  },
  {
    description: '允许整个工作区查看。',
    label: '工作区成员',
    value: 'workspace_members',
  },
];

const visibilityLabelByValue: Record<ChannelArtifactPermissions['visibility'], string> = {
  channel_members: '频道成员',
  specific_members: '指定成员',
  workspace_members: '工作区成员',
};

const channelVisibilityLabelByValue = {
  external: '外部协作频道',
  private: '私有频道',
  public: '公开频道',
  restricted: '受限频道',
} as const;

const kindLabelByValue = {
  document: '文档',
  list: 'List',
} as const;

export function ChannelArtifactPermissionsPanel({
  artifactTitle,
  channel,
  kind,
  members,
  permissions,
  sourceCount,
  onChangePermissions,
}: {
  artifactTitle: string;
  channel: Channel;
  kind: 'document' | 'list';
  members: ChannelMember[];
  permissions: ChannelArtifactPermissions;
  sourceCount: number;
  onChangePermissions: (permissions: ChannelArtifactPermissions) => void;
}) {
  const scopeNote =
    kind === 'document'
      ? '共享前需确认外部成员范围、来源引用和敏感信息。'
      : '字段、筛选和来源引用继承频道可见范围。';
  const channelVisibilityLabel = channelVisibilityLabelByValue[channel.visibility ?? 'private'];
  const externalOrgLabel = channel.externalOrgRefs?.join('、') || '仅内部成员';
  const memoryModeLabel = channel.aiMemoryMode ?? 'standard';

  const handleToggleMember = (memberId: string, target: 'editor' | 'viewer') => {
    const editorMemberIds = permissions.editorMemberIds.filter((id) => id !== memberId);
    const viewerMemberIds = permissions.viewerMemberIds.filter((id) => id !== memberId);

    if (target === 'editor') {
      onChangePermissions({
        ...permissions,
        editorMemberIds: editorMemberIds.includes(memberId) ? editorMemberIds : [...editorMemberIds, memberId],
        viewerMemberIds,
      });
      return;
    }

    onChangePermissions({
      ...permissions,
      editorMemberIds,
      viewerMemberIds: viewerMemberIds.includes(memberId) ? viewerMemberIds : [...viewerMemberIds, memberId],
    });
  };

  return (
    <section
      className="channel-artifact-permissions"
      aria-label={kind === 'document' ? '文档共享治理' : 'List 共享治理'}
    >
      <div className="channel-artifact-permissions-header">
        <div>
          <span>权限设置</span>
          <strong>{artifactTitle}</strong>
        </div>
        <Badge tone="accent">{visibilityLabelByValue[permissions.visibility]}</Badge>
      </div>

      <div className="channel-artifact-permissions-meta">
        <span>{channelVisibilityLabel}</span>
        <span>{externalOrgLabel}</span>
        <span>{memoryModeLabel}</span>
        <span>{sourceCount} 条来源已保留为底层数据</span>
        <span>{permissions.allowExport ? '允许导出' : '禁止导出'}</span>
      </div>
      <p className="channel-artifact-permission-note">{scopeNote}</p>

      <div className="channel-artifact-permission-visibility" role="group" aria-label="权限可见范围">
        {visibilityOptions.map((option) => (
          <button
            className={permissions.visibility === option.value ? 'active' : undefined}
            key={option.value}
            onClick={() => onChangePermissions({ ...permissions, visibility: option.value })}
            type="button"
          >
            <strong>{option.label}</strong>
            <small>{option.description}</small>
          </button>
        ))}
      </div>

      <label className="channel-artifact-permission-export">
        <input
          checked={permissions.allowExport}
          onChange={(event) => onChangePermissions({ ...permissions, allowExport: event.target.checked })}
          type="checkbox"
        />
        <span>允许导出此{kindLabelByValue[kind]}</span>
      </label>

      <div className="channel-artifact-permission-member-list" aria-label="成员权限列表">
        {members.map((member) => {
          const isEditor = permissions.editorMemberIds.includes(member.id);
          const isViewer = permissions.viewerMemberIds.includes(member.id);
          return (
            <article key={member.id}>
              <div>
                <strong>{member.name}</strong>
                <span>{member.role}</span>
              </div>
              <div className="channel-artifact-permission-member-actions">
                <button
                  className={isEditor ? 'active' : undefined}
                  onClick={() => handleToggleMember(member.id, 'editor')}
                  type="button"
                >
                  <ShieldCheck size={14} aria-hidden="true" />
                  可编辑
                </button>
                <button
                  className={isViewer ? 'active' : undefined}
                  onClick={() => handleToggleMember(member.id, 'viewer')}
                  type="button"
                >
                  可查看
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <button className="secondary-action compact-action" type="button">
        {kind === 'document' ? '共享文档' : '共享 List'}
      </button>
    </section>
  );
}
