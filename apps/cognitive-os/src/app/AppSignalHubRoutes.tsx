import type { ComponentProps } from 'react';

import {
  ActionQueueView,
  DailyDiffView,
} from '../components/ChannelInsightPanels';
import { AssistantView } from '../components/AssistantView';
import { ChannelManagementView } from '../components/ChannelManagementView';
import { OpportunityRadarView } from '../components/OpportunityRadarView';
import { SignalHubDirectoryView } from '../components/SignalHubDirectoryView';
import { SignalHubDirectMessagesView } from '../components/SignalHubDirectMessagesView';
import {
  buildDirectMessageConversations,
  createOutgoingDirectMessageRecord,
} from '../domain/directMessageConversations';
import { SignalHubHuddlesView } from '../components/SignalHubHuddlesView';
import { SignalHubContextHubView } from '../components/SignalHubContextHubView';
import { SignalHubInboxView, type SignalHubInboxItem } from '../components/SignalHubInboxView';
import { SignalHubSearchView } from '../components/SignalHubSearchView';
import { createManualChannelCanvas } from '../domain/channelWorkArtifacts';
import type { HuddleFollowUpDraft } from '../domain/channelHuddleNotes';
import { buildSignalHubSearchSubscriptionAuditEvent } from '../domain/signalHubSearchSubscriptionAudit';
import { markSignalHubSearchSubscriptionSeen } from '../domain/signalHubSearchSubscriptions';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import type {
  AuditEvent,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelMessage,
} from '../domain/types';
import type { useAppChannelWorkspaceActions } from './useAppChannelWorkspaceActions';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppOperationsAdminActions } from './useAppOperationsAdminActions';
import type { useAppSignalHubActions } from './useAppSignalHubActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';
import {
  cognitiveOsApiMode,
  cognitiveOsResourceApi,
} from './appRuntime';

interface AppSignalHubRoutesProps {
  channelWorkspaceActions: ReturnType<typeof useAppChannelWorkspaceActions>;
  globalSearchQuery?: string;
  models: ReturnType<typeof useAppWorkspaceModels>;
  onInsertHuddleFollowUpDraftToComposer?: (request: {
    channelId: string;
    draft: HuddleFollowUpDraft;
    noteId: string;
  }) => void;
  onOpenChannelThreadFromInbox: (channelId: string, rootMessageId: string) => void;
  onOpenGlobalSearchFromInbox: (query: string) => void;
  operationsAdminActions: ReturnType<typeof useAppOperationsAdminActions>;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  signalHubActions: ReturnType<typeof useAppSignalHubActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

export function AppSignalHubRoutes({
  channelWorkspaceActions,
  globalSearchQuery = '',
  models,
  onInsertHuddleFollowUpDraftToComposer,
  onOpenChannelThreadFromInbox,
  onOpenGlobalSearchFromInbox,
  operationsAdminActions,
  runtimeActions,
  signalHubActions,
  snapshotState,
}: AppSignalHubRoutesProps) {
  const {
    activeView,
    agentModelDryRunResults,
    agentModelProviders,
    agentModelRoutes,
    agentRecommendationProposals,
    agentRuntimeRuns,
    auditEvents,
    channelCanvases,
    channelMemberRows,
    channelRows,
    contextSignals,
    contextSnapshots,
    cognitiveDiffRows,
    handledSignalHubInboxItemIds,
    organizationScope,
    riskFilter,
    savedSearchSubscriptions,
    selectedChannelId,
    serviceCredentials,
    setActiveChannelTab,
    setSelectedChannelId,
    setAuditEvents,
    setChannelMessageRows,
    setChannelRows,
    setHandledSignalHubInboxItemIds,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusListId,
    setRiskFilter,
    setSavedSearchSubscriptions,
    setSignalHubInboxFilter,
    signalHubInboxFilter,
    userChannelPreferences,
    directMessages,
    setDirectMessages,
  } = snapshotState;
  const {
    channelArchiveCandidates,
    channelWorkspace,
    opportunityRadarRows,
    opportunitySignalInboxRows,
    organizationScopeLabel,
    selectedChannel,
    selectedOpportunityRow,
    signalHubInboxItems,
    signalHubNotificationDeliverySummary,
    signalHubReadStateOverview,
    signalHubSearchIndex,
    signalHubSearchPermissionTraceForQuery,
    visibleActions,
  } = models;
  const {
    handleChannelSelect,
    handleJoinChannel,
    handleOrganizationScopeChange,
    handleToggleFollowChannel,
    handleTogglePinChannel,
  } = runtimeActions;
  const {
    handleAgentModelCredentialChange,
    handleAgentModelProviderChange,
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
  } = operationsAdminActions;
  const {
    handleActionDecision,
    handleArchiveInactiveManagedChannels,
    handleArchiveManagedChannel,
    handleArchiveOpportunity,
    handleAssignOpportunityOwner,
    handleCreateIdeaFromOpportunity,
    handleCreateManagedChannel,
    handleCreateOpportunityFromSignal,
    handleDismissOpportunity,
    handlePromoteApprovedActionToIdea,
    handleRequestOpportunityResearch,
    handleRestoreManagedChannel,
  } = signalHubActions;
  const {
    handleCreateListItemFromSearchResult,
    handleCreateHuddleNote,
    handleCreateOpportunityFromSearchResult,
    handleGenerateHuddleListItems,
    handleGenerateHuddleOpportunityDraft,
    handleInsertSearchResultToDocument,
  } = channelWorkspaceActions;
  const visibleContextChannelIds = channelRows
    .filter((channel) => {
      const preference = userChannelPreferences[channel.id];

      return channel.id === selectedChannelId || preference?.isJoined || preference?.isFollowed;
    })
    .map((channel) => channel.id);

  const recordSearchSubscriptionAuditEvent: NonNullable<
    ComponentProps<typeof SignalHubSearchView>['onSavedSearchSubscriptionAudit']
  > = ({ currentResultCount, currentSourceRefs, operation, subscription }) => {
    const auditEvent = buildSignalHubSearchSubscriptionAuditEvent({
      actor: '我',
      currentResultCount,
      currentSourceRefs,
      now: new Date().toISOString(),
      operation,
      subscription,
    });

    setAuditEvents((current) => [auditEvent, ...current].slice(0, 8));
  };

  const recordSearchAnswerAuditEvent: NonNullable<
    ComponentProps<typeof SignalHubSearchView>['onSearchAnswerAuditDraft']
  > = (auditEvent) => {
    setAuditEvents((current) => [auditEvent, ...current.filter((event) => event.id !== auditEvent.id)].slice(0, 8));
  };
  const backendSearchResourceApi = cognitiveOsResourceApi;
  const buildBackendSearchAnswer: ComponentProps<typeof SignalHubSearchView>['onBuildSearchAnswer'] | undefined =
    cognitiveOsApiMode.mode === 'backend' && backendSearchResourceApi
      ? async ({ actor, query }) => {
          const response = await backendSearchResourceApi.querySignalHubSearchAnswer({
            actorId: actor,
            maxResults: 30,
            query,
            selectedChannelId,
            visibleChannelIds: visibleContextChannelIds,
          });

          return {
            answer: response.answer,
            auditEventDraft: response.auditEventDraft,
          };
        }
      : undefined;

  const handleOpenInboxItem = (item: SignalHubInboxItem) => {
    if (item.kind === 'search_subscription_result' && item.searchQuery) {
      const searchSubscriptionId = item.searchSubscriptionId;
      const searchCurrentSourceRefs = item.searchCurrentSourceRefs;

      if (searchSubscriptionId && searchCurrentSourceRefs) {
        const searchCurrentResultCount = item.searchCurrentResultCount ?? searchCurrentSourceRefs.length;

        setSavedSearchSubscriptions((current) =>
          markSignalHubSearchSubscriptionSeen({
            currentResultCount: searchCurrentResultCount,
            currentSourceRefs: searchCurrentSourceRefs,
            subscriptionId: searchSubscriptionId,
            subscriptions: current,
          }),
        );
      }

      onOpenGlobalSearchFromInbox(item.searchQuery);
      return;
    }

    const threadId =
      item.kind === 'thread_reply'
        ? item.id.slice('inbox-thread-'.length)
        : item.kind === 'thread_artifact'
          ? item.id.slice('inbox-thread-artifact-'.length)
          : undefined;

    if (!threadId) {
      return;
    }

    const thread = channelWorkspace.threads.find((candidate) => candidate.id === threadId);
    if (!thread) {
      return;
    }

    onOpenChannelThreadFromInbox(thread.channelId, thread.rootMessageId);
  };

  const handleForwardDirectMessageToChannel = (content: string) => {
    const now = new Date().toISOString();
    const messageId = `message-dm-forward-${Date.now()}`;
    const message: ChannelMessage = {
      id: messageId,
      channelId: selectedChannelId,
      authorId: 'member-current-user',
      authorKind: 'human',
      authorName: '我',
      authorRole: '频道成员',
      content,
      createdAt: now,
      kind: 'message',
    };
    const auditEvent: AuditEvent = {
      id: `audit-dm-forward-${messageId}`,
      action: 'channel.message_sent',
      actor: '我',
      targetId: messageId,
      targetType: 'ChannelMessage',
      summary: '我将私信结论转发到当前频道',
      createdAt: now,
    };

    setChannelMessageRows((current) => [...current, message]);
    setAuditEvents((current) => [auditEvent, ...current]);
  };

  // Phase 2a：发送私信 → 追加到持久化快照 directMessages（跨刷新不丢）。
  // Phase 2b：backend 模式再把一条「带真实发件人姓名」的同 id 记录经实时中继定向送给
  // 会话对端，对端即时可见；本端保持乐观的「我」记录（同 id 幂等，回环不覆盖）。
  const handleSendDirectMessage = (conversationId: string, content: string) => {
    const createdAt = new Date().toISOString();
    const id = `dm-${conversationId}-${Date.now()}`;
    const record = createOutgoingDirectMessageRecord({
      channelId: selectedChannelId,
      conversationId,
      content,
      createdAt,
      id,
    });
    setDirectMessages((current) => [...current, record]);

    if (cognitiveOsApiMode.mode !== 'backend') {
      return;
    }
    // 会话对端（人类成员）+ 本人：定向投递，DM 不外泄给整个工作区。
    const conversation = buildDirectMessageConversations(channelMemberRows, selectedChannelId).find(
      (item) => item.id === conversationId,
    );
    const senderId = models.channelActor?.id;
    const targetUserIds = Array.from(
      new Set(
        [
          senderId,
          ...(conversation?.participants ?? [])
            .filter((participant) => participant.kind === 'human')
            .map((participant) => participant.id),
        ].filter((value): value is string => Boolean(value)),
      ),
    );
    // 中继记录带真实发件人姓名（对端展示用），id 与本端一致以保幂等。
    const relayRecord = {
      ...record,
      authorName: models.channelActor?.name ?? '成员',
      authorRole: models.channelActor?.role ?? '频道成员',
    };
    void fetch(
      `${cognitiveOsApiMode.backendBaseUrl}/api/workspaces/${encodeURIComponent(
        cognitiveOsApiMode.workspaceId,
      )}/realtime/direct-message`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ record: relayRecord, targetUserIds }),
      },
    ).catch(() => {
      /* 中继 best-effort，失败不影响本端已落库的私信 */
    });
  };

  // P2①：把个人助理的结论「引用到频道」——复用 SignalHub 原生 createChannelMessage 写 ai_insight 卡片，
  // 打通「私域探索 → 公域协作」。backend 模式落库；local 模式退化为乐观本地追加。
  const handleForwardAssistantMessageToChannel = async (channelId: string, content: string) => {
    const actorId = models.channelActor?.id ?? 'member-current-user';
    const sourceRefs = ['assistant:personal-workspace'];
    if (cognitiveOsResourceApi) {
      const response = await cognitiveOsResourceApi.createChannelMessage(channelId, {
        actorId,
        content,
        kind: 'ai_insight',
        sourceRefs,
      });
      setChannelMessageRows((current) =>
        current.some((message) => message.id === response.message.id) ? current : [...current, response.message],
      );
      setAuditEvents((current) => [response.auditEvent, ...current]);
      return;
    }
    const now = new Date().toISOString();
    const messageId = `message-assistant-forward-${Date.now()}`;
    const message: ChannelMessage = {
      id: messageId,
      channelId,
      authorId: actorId,
      authorKind: 'ai',
      authorName: 'AI 助理',
      authorRole: '个人助理',
      content,
      createdAt: now,
      kind: 'ai_insight',
      sourceRefs,
    };
    setChannelMessageRows((current) => [...current, message]);
    setAuditEvents((current) => [
      {
        id: `audit-assistant-forward-${messageId}`,
        action: 'channel.message_sent',
        actor: '我',
        targetId: messageId,
        targetType: 'ChannelMessage',
        summary: '我把个人助理的结论引用到频道',
        createdAt: now,
      },
      ...current,
    ]);
  };

  // P2③：把个人助理的结论「沉淀为文档」——经用户确认后，在用户【个人频道】新建一篇画布文档
  // （createManualChannelCanvas + 内容块，upsertResource 落库）。不自动进任何协作频道；用户之后再用
  // 频道文档目录能力自行发布到目标频道。返回落点信息供 UI 反馈，无个人频道/非 backend 模式则返回 null。
  const resolvePersonalChannelId = (): string | undefined =>
    channelRows.find((channel) => channel.id.startsWith('channel-personal-'))?.id ??
    channelRows.find((channel) => (channel.name ?? '').includes('个人'))?.id;

  const handleCrystallizeAssistantMessageToDocument = async (
    content: string,
  ): Promise<{ documentTitle: string; channelName: string } | null> => {
    if (!cognitiveOsResourceApi) {
      return null;
    }
    const personalChannelId = resolvePersonalChannelId();
    if (!personalChannelId) {
      return null;
    }
    const actorId = models.channelActor?.id ?? 'member-current-user';
    const now = new Date().toISOString();
    const firstLine = content
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean);
    const documentTitle = firstLine
      ? firstLine.length > 40
        ? `${firstLine.slice(0, 40)}…`
        : firstLine
      : 'AI 助理文档';
    const { canvas, firstBlock } = createManualChannelCanvas({ actorId, channelId: personalChannelId, now });
    const documentCanvas: ChannelCanvas = {
      ...canvas,
      title: documentTitle,
      sourceRefs: [...canvas.sourceRefs, 'assistant:personal-workspace'],
    };
    const contentBlock: ChannelCanvasBlock = {
      ...firstBlock,
      title: documentTitle,
      body: content,
    };
    await cognitiveOsResourceApi.upsertResource<ChannelCanvas>('channel_canvases', documentCanvas, documentCanvas.id);
    await cognitiveOsResourceApi.upsertResource<ChannelCanvasBlock>(
      'channel_canvas_blocks',
      contentBlock,
      contentBlock.id,
    );
    const channelName = channelRows.find((channel) => channel.id === personalChannelId)?.name ?? '个人频道';
    return { documentTitle, channelName };
  };

  const handleUpdateChannelDefaultTab = (channelId: string, tab: ChannelWorkspaceTabKey) => {
    // 「日历」「项目仪表盘」是具体项目频道专属的主 tab，不作为任何频道的默认着陆页
    //（也不在 ChannelDefaultWorkspaceTabKey 内）。挡掉后 tab 恰好收窄为该字段类型。
    if (tab === 'calendar' || tab === 'dashboard') {
      return;
    }

    setChannelRows((current) =>
      current.map((channel) => (channel.id === channelId ? { ...channel, defaultWorkspaceTab: tab } : channel)),
    );
  };

  const handleOpenDirectoryCanvas = (channelId: string, canvasId: string) => {
    handleChannelSelect(channelId);
    setActiveChannelTab('canvas');
    setPendingChannelCanvasFocusCanvasId(canvasId);
    setPendingChannelListFocusListId(undefined);
  };

  // P2②：把当前所选频道的最近讨论作为上下文带进 AI 助理新会话（"带上下文开问"）。
  const assistantChannelContext =
    selectedChannel && channelWorkspace.messages.length > 0
      ? {
          channelName: selectedChannel.name,
          contextText: channelWorkspace.messages
            .slice(-8)
            .map((message) => {
              const trimmed = message.content.length > 200 ? `${message.content.slice(0, 200)}…` : message.content;
              return `${message.authorName}：${trimmed}`;
            })
            .join('\n'),
        }
      : undefined;

  return (
    <>
      {activeView === 'assistant' && (
        <AssistantView
          actorId={models.channelActor?.id ?? 'member-current-user'}
          channels={channelRows.map((channel) => ({ id: channel.id, name: channel.name }))}
          onForwardToChannel={handleForwardAssistantMessageToChannel}
          onCrystallizeToDocument={handleCrystallizeAssistantMessageToDocument}
          currentChannelContext={assistantChannelContext}
        />
      )}
      {activeView === 'dms' && (
        <SignalHubDirectMessagesView
          channels={channelRows}
          members={channelMemberRows}
          selectedChannelId={selectedChannelId}
          onForwardToChannel={handleForwardDirectMessageToChannel}
          directMessages={directMessages}
          onSendDirectMessage={handleSendDirectMessage}
        />
      )}
      {activeView === 'huddles' && (
        <SignalHubHuddlesView
          activeListCount={channelWorkspace.lists.filter((list) => list.status === 'active').length}
          channels={channelRows.filter((channel) =>
            channelMemberRows.some((member) => member.channelId === channel.id && member.kind === 'human'),
          )}
          currentChannel={selectedChannel}
          notes={channelWorkspace.huddleNotes}
          participants={[
            ...channelWorkspace.admins,
            ...channelWorkspace.participants,
            ...channelWorkspace.aiParticipants,
          ]}
          onCreateNote={handleCreateHuddleNote}
          onGenerateListItems={handleGenerateHuddleListItems}
          onGenerateOpportunityDraft={handleGenerateHuddleOpportunityDraft}
          onInsertFollowUpDraftToComposer={onInsertHuddleFollowUpDraftToComposer}
          onOpenChannel={setSelectedChannelId}
        />
      )}
      {activeView === 'directory' && (
        <SignalHubDirectoryView
          activeChannelId={selectedChannelId}
          canvases={channelCanvases}
          channels={channelRows}
          members={channelMemberRows}
          onOpenChannel={handleChannelSelect}
          onOpenCanvas={handleOpenDirectoryCanvas}
        />
      )}
      {activeView === 'inbox' && (
        <SignalHubInboxView
          activeFilter={signalHubInboxFilter}
          handledItemIds={handledSignalHubInboxItemIds}
          items={signalHubInboxItems}
          notificationDeliverySummary={signalHubNotificationDeliverySummary}
          onFilterChange={setSignalHubInboxFilter}
          onMarkHandled={(itemId) => {
            setHandledSignalHubInboxItemIds((current) =>
              current.includes(itemId) ? current : [...current, itemId],
            );
          }}
          onOpenItem={handleOpenInboxItem}
          readStateOverview={signalHubReadStateOverview}
        />
      )}
      {activeView === 'search' && (
        <SignalHubSearchView
          answerAuditActor="我"
          initialQuery={globalSearchQuery}
          index={signalHubSearchIndex}
          key={`search-${globalSearchQuery}`}
          onBuildSearchAnswer={buildBackendSearchAnswer}
          onCreateListItemFromResult={handleCreateListItemFromSearchResult}
          onCreateOpportunityFromResult={handleCreateOpportunityFromSearchResult}
          onInsertResultToDocument={handleInsertSearchResultToDocument}
          onOpenContextHub={() => runtimeActions.openWorkspaceView('context')}
          onSearchAnswerAuditDraft={recordSearchAnswerAuditEvent}
          onSavedSearchSubscriptionAudit={recordSearchSubscriptionAuditEvent}
          onSavedSearchSubscriptionsChange={setSavedSearchSubscriptions}
          permissionTraceForQuery={signalHubSearchPermissionTraceForQuery}
          savedSearchSubscriptions={savedSearchSubscriptions}
        />
      )}
      {activeView === 'context' && (
        <SignalHubContextHubView
          agentRecommendationProposals={agentRecommendationProposals}
          agentRuntimeRuns={agentRuntimeRuns}
          auditEvents={auditEvents}
          channels={channelRows}
          contextSignals={contextSignals}
          contextSnapshots={contextSnapshots}
          visibleChannelIds={visibleContextChannelIds}
        />
      )}
      {activeView === 'channelManagement' && (
        <ChannelManagementView
          agentModelDryRunResults={agentModelDryRunResults}
          agentModelProviders={agentModelProviders}
          agentModelRoutes={agentModelRoutes}
          archiveCandidates={channelArchiveCandidates}
          channels={channelRows}
          members={channelMemberRows}
          serviceCredentials={serviceCredentials}
          userChannelPreferences={userChannelPreferences}
          onAgentModelCredentialChange={handleAgentModelCredentialChange}
          onAgentModelProviderChange={handleAgentModelProviderChange}
          onAgentModelRouteChange={handleAgentModelRouteChange}
          onAgentModelRouteDryRun={handleAgentModelRouteDryRun}
          onArchiveChannel={handleArchiveManagedChannel}
          onArchiveInactiveChannels={handleArchiveInactiveManagedChannels}
          onCreateChannel={handleCreateManagedChannel}
          onJoinChannel={handleJoinChannel}
          onOpenChannel={handleChannelSelect}
          onRestoreChannel={handleRestoreManagedChannel}
          onToggleFollowChannel={handleToggleFollowChannel}
          onUpdateChannelDefaultTab={handleUpdateChannelDefaultTab}
        />
      )}
      {activeView === 'diff' && <DailyDiffView diffs={cognitiveDiffRows} />}
      {activeView === 'radar' && (
        <OpportunityRadarView
          channels={channelRows}
          organizationScope={organizationScope}
          organizationScopeLabel={organizationScopeLabel}
          rows={opportunityRadarRows}
          selectedRow={selectedOpportunityRow}
          signalInboxRows={opportunitySignalInboxRows}
          userChannelPreferences={userChannelPreferences}
          onArchive={handleArchiveOpportunity}
          onAssignOwner={handleAssignOpportunityOwner}
          onCreateOpportunityFromSignal={handleCreateOpportunityFromSignal}
          onCreateIdea={handleCreateIdeaFromOpportunity}
          onDismiss={handleDismissOpportunity}
          onJoinChannel={handleJoinChannel}
          onOrganizationScopeChange={handleOrganizationScopeChange}
          onRequestResearch={handleRequestOpportunityResearch}
          onSelectOpportunity={snapshotState.setSelectedOpportunityId}
          onToggleFollowChannel={handleToggleFollowChannel}
          onTogglePinChannel={handleTogglePinChannel}
        />
      )}
      {activeView === 'actions' && (
        <ActionQueueView
          actions={visibleActions}
          cognitiveDiffs={cognitiveDiffRows}
          riskFilter={riskFilter}
          setRiskFilter={setRiskFilter}
          onDecision={handleActionDecision}
          onPromoteToIdea={handlePromoteApprovedActionToIdea}
        />
      )}
    </>
  );
}
