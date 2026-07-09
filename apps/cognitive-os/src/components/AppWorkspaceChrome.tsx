import {
  ChannelHeaderPanel,
  type ChannelAiRoleRequest,
  type ChannelInviteRequest,
} from './ChannelHeaderPanel';
import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { OpportunityLifecycleSpineBanner } from './OpportunityLifecycleSpineBanner';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import type {
  ChannelLifecycleStageKey,
  ChannelToolDraftKey,
  ChannelWorkspaceTabKey,
  WorkspaceViewKey,
} from '../domain/workspaceNavigation';
import type { ChannelMember, ChannelWorkspace } from '../domain/types';
import type {
  OpportunityLifecycleSpine,
  OpportunityLifecycleTargetView,
} from '../domain/opportunityLifecycle';

export function AppWorkspaceChrome({
  activeChannelLifecycleStage,
  activeChannelTab,
  activeView,
  channelWorkspace,
  memberDirectory,
  shouldShowChannelTabs,
  shouldShowOpportunitySpine,
  spine,
  onAddAiRole,
  onAdvanceOpportunityLifecycle,
  onCreateHuddleNote,
  onInviteMember,
  onOpenOpportunityStep,
  onCreateChannelCanvas,
  onCreateChannelList,
  onOpenChannelToolDraft,
  onSelectChannelTab,
}: {
  activeChannelLifecycleStage: ChannelLifecycleStageKey;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeView: WorkspaceViewKey;
  channelWorkspace: ChannelWorkspace;
  memberDirectory: ChannelMember[];
  shouldShowChannelTabs: boolean;
  shouldShowOpportunitySpine: boolean;
  spine: OpportunityLifecycleSpine;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onAdvanceOpportunityLifecycle: () => void;
  onCreateHuddleNote?: () => string | undefined;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
  onOpenOpportunityStep: (view: OpportunityLifecycleTargetView) => void;
  onCreateChannelCanvas?: () => string | undefined;
  onCreateChannelList?: () => string | undefined;
  onOpenChannelToolDraft?: (draft: ChannelToolDraftKey) => void;
  onSelectChannelTab: (tab: ChannelWorkspaceTabKey) => void;
}) {
  return (
    <>
      {shouldShowChannelTabs && activeView !== 'channels' && (
        <ChannelHeaderPanel
          channelDisplayName={getChannelNavigationLabel(channelWorkspace.channel)}
          memberDirectory={memberDirectory}
          tabs={
            <ChannelWorkspaceTabs
              activeTab={activeChannelTab}
              activeLifecycleStage={activeChannelLifecycleStage}
              smartLinks={channelWorkspace.smartLinks}
              workspace={channelWorkspace}
              onCreateCanvas={onCreateChannelCanvas}
              onCreateList={onCreateChannelList}
              onOpenToolDraft={onOpenChannelToolDraft}
              onSelectTab={onSelectChannelTab}
            />
          }
          workspace={channelWorkspace}
          onAddAiRole={onAddAiRole}
          onCreateHuddleNote={onCreateHuddleNote}
          onInviteMember={onInviteMember}
        />
      )}
      {shouldShowOpportunitySpine && (
        <OpportunityLifecycleSpineBanner
          spine={spine}
          onAdvance={onAdvanceOpportunityLifecycle}
          onOpenStep={onOpenOpportunityStep}
        />
      )}
    </>
  );
}
