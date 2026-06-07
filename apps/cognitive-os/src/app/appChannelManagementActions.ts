import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import {
  persistChannelCreationResources,
  persistChannelLifecycleMutationResources,
  persistInactiveChannelArchiveResources,
} from '../domain/backendResourceMutations';
import {
  resolveChannelNavigationGroup,
  type ChannelListNavigationGroupKey,
  type ChannelNavigationGroupKey,
  type ChannelTreeExpansionState,
} from '../domain/channelNavigation';
import {
  createChannelFromManagement,
  type ChannelCreationGroup,
} from '../domain/channelCreation';
import {
  archiveChannel,
  archiveInactiveChannels,
  restoreChannel,
  type ChannelLifecycleActor,
} from '../domain/channelLifecycle';
import {
  createSourceChannelOrganizationScope,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
  type UserChannelPreference,
  type WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type { AuditEvent, Channel, ChannelMember, ChannelMessage, ChannelSmartLinkKey } from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateManagedChannelInput {
  externalOrgRef?: string;
  group: ChannelCreationGroup;
  name: string;
  summary?: string;
}

interface CreateChannelManagementActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  auditEvents: AuditEvent[];
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  channelRows: Channel[];
  channelWorkspaceAdmins: ChannelMember[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannelId: string;
  setActiveChannelNavigationGroup: StateSetter<ChannelNavigationGroupKey>;
  setActiveChannelSmartLink: StateSetter<ChannelSmartLinkKey>;
  setActiveChannelTab: StateSetter<ChannelWorkspaceTabKey>;
  setActiveView: StateSetter<WorkspaceViewKey>;
  setAuditEvents: StateSetter<AuditEvent[]>;
  setChannelMemberRows: StateSetter<ChannelMember[]>;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
  setChannelRows: StateSetter<Channel[]>;
  setChannelTreeExpansion: StateSetter<ChannelTreeExpansionState>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
  setOrganizationScope: StateSetter<OrganizationScope>;
  setSelectedChannelId: (channelId: string) => void;
  setUserChannelPreferences: StateSetter<Record<string, UserChannelPreference>>;
}

const systemAdminLifecycleActor: ChannelLifecycleActor = {
  id: 'system-admin',
  name: '系统管理员',
  role: 'system_admin',
};

export function createChannelManagementActions({
  addAuditEvent,
  auditEvents,
  channelMemberRows,
  channelMessageRows,
  channelRows,
  channelWorkspaceAdmins,
  persistBackendResourceMutation,
  selectedChannelId,
  setActiveChannelNavigationGroup,
  setActiveChannelSmartLink,
  setActiveChannelTab,
  setActiveView,
  setAuditEvents,
  setChannelMemberRows,
  setChannelMessageRows,
  setChannelRows,
  setChannelTreeExpansion,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
  setOrganizationScope,
  setSelectedChannelId,
  setUserChannelPreferences,
}: CreateChannelManagementActionsOptions) {
  const focusCreatedChannel = (channel: Channel, navigationGroup: ChannelListNavigationGroupKey) => {
    setSelectedChannelId(channel.id);
    setActiveChannelNavigationGroup(navigationGroup);
    setChannelTreeExpansion((current) => ({
      ...current,
      [navigationGroup]: true,
    }));
    setActiveView('channels');
    setActiveChannelTab('discussion');
    setActiveChannelSmartLink('summary');
    setOrganizationScope(createSourceChannelOrganizationScope(channel.id));
  };

  const focusChannelManagementAfterArchive = (archivedChannelIds: string[], nextChannels: Channel[]) => {
    if (!archivedChannelIds.includes(selectedChannelId)) {
      return;
    }

    const nextChannel = nextChannels.find((channel) => channel.status !== 'Archived');
    if (nextChannel) {
      setSelectedChannelId(nextChannel.id);
      setActiveChannelNavigationGroup(resolveChannelNavigationGroup(nextChannel));
      setOrganizationScope(createSourceChannelOrganizationScope(nextChannel.id));
    }
    setActiveView('channelManagement');
    setActiveChannelNavigationGroup('management');
  };

  const handleCreateManagedChannel = ({
    externalOrgRef,
    group,
    name,
    summary,
  }: CreateManagedChannelInput) => {
    const actor =
      channelWorkspaceAdmins[0] ??
      channelMemberRows.find((member) => member.kind === 'human' && member.isAdmin) ??
      channelMemberRows.find((member) => member.kind === 'human');

    if (!actor) {
      return;
    }

    const result = createChannelFromManagement({
      actorId: actor.id,
      actorName: actor.name,
      existingChannels: channelRows,
      externalOrgRef,
      group,
      name,
      now: new Date().toISOString(),
      summary,
    });
    const navigationGroup = resolveChannelNavigationGroup(result.channel);

    setChannelRows((current) =>
      current.some((channel) => channel.id === result.channel.id) ? current : [...current, result.channel],
    );
    setChannelMemberRows((current) =>
      current.some((member) => member.id === result.adminMember.id) ? current : [...current, result.adminMember],
    );
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    setUserChannelPreferences((current) => ({
      ...current,
      [result.preference.channelId]: result.preference,
    }));
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelCreationResources(api, result), {
      operation: '创建频道资源包',
      resourceId: result.channel.id,
      resourceTable: 'channels/channel_members/channel_messages/audit_events',
    });

    focusCreatedChannel(result.channel, navigationGroup);
  };

  const handleArchiveManagedChannel = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);
    if (!channel || channel.status === 'Archived') {
      return;
    }

    const result = archiveChannel({
      actor: systemAdminLifecycleActor,
      channel,
      members: channelMemberRows,
      now: new Date().toISOString(),
    });
    const nextChannels = channelRows.map((item) => (item.id === result.channel.id ? result.channel : item));
    setChannelRows(nextChannels);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelLifecycleMutationResources(api, result), {
      operation: '归档频道',
      resourceId: result.channel.id,
      resourceTable: 'channels',
    });
    focusChannelManagementAfterArchive([channelId], nextChannels);
  };

  const handleRestoreManagedChannel = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);
    if (!channel || channel.status !== 'Archived') {
      return;
    }

    const result = restoreChannel({
      actor: systemAdminLifecycleActor,
      channel,
      members: channelMemberRows,
      now: new Date().toISOString(),
    });
    const navigationGroup = resolveChannelNavigationGroup(result.channel);

    setChannelRows((current) => current.map((item) => (item.id === result.channel.id ? result.channel : item)));
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelLifecycleMutationResources(api, result), {
      operation: '恢复频道',
      resourceId: result.channel.id,
      resourceTable: 'channels',
    });
    setActiveChannelNavigationGroup(navigationGroup);
    setChannelTreeExpansion((current) => ({
      ...current,
      [navigationGroup]: true,
    }));
  };

  const handleArchiveInactiveManagedChannels = () => {
    const result = archiveInactiveChannels({
      auditEvents,
      channels: channelRows,
      messages: channelMessageRows,
      now: new Date().toISOString(),
    });

    if (result.archivedChannelIds.length === 0) {
      return;
    }

    setChannelRows(result.channels);
    setAuditEvents((current) => [...result.auditEvents, ...current].slice(0, 8));
    persistBackendResourceMutation((api) => persistInactiveChannelArchiveResources(api, result), {
      operation: '自动归档不活跃频道',
      resourceId: result.archivedChannelIds.join(','),
      resourceTable: 'channels/audit_events',
    });
    focusChannelManagementAfterArchive(result.archivedChannelIds, result.channels);
    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(true);
  };

  return {
    handleArchiveInactiveManagedChannels,
    handleArchiveManagedChannel,
    handleCreateManagedChannel,
    handleRestoreManagedChannel,
  };
}
