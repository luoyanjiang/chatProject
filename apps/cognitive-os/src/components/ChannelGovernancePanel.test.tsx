/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChannelGovernancePolicy } from '../domain/types';
import { ChannelGovernancePanel } from './ChannelGovernancePanel';

afterEach(() => {
  cleanup();
});

const governancePolicy: ChannelGovernancePolicy = {
  admins: ['member-admin'],
  aiParticipants: [],
  aiParticipation: {
    canActWithoutMention: false,
    canObserve: true,
    canProactivelySuggest: true,
    canRespondWhenMentioned: true,
    mode: '协作',
  },
  aiRoleDirectory: [],
  approvalChain: [],
  channelId: 'channel-project-management',
  crossChannelReferences: {
    canDiscoverRelatedContent: true,
    canRecommendIntoChannel: false,
    confirmationAction: 'confirm',
    requiresSourceAdminConfirmation: true,
    requiresTargetAdminConfirmation: true,
    visibility: 'channel_members',
  },
  invitationRecords: [],
  knowledgeRecommendation: {
    approverIds: [],
    confirmationAction: 'confirm',
    requiresAdminConfirmation: true,
    status: 'pending_admin_review',
  },
  knowledgeSync: {
    canSyncToKnowledgeBase: false,
    requiresAdminApproval: true,
    reviewStatus: 'pending_admin_review',
    visibility: 'channel_members',
  },
  permissionMatrix: [],
  riskRules: [],
  roleAssignments: [],
};

describe('ChannelGovernancePanel', () => {
  it('shows tenant-level project execution mode choices and external system targets', () => {
    render(<ChannelGovernancePanel policy={governancePolicy} projectPriorityModelId="rice" onProjectPriorityModelChange={() => undefined} />);

    const executionMode = screen.getByRole('combobox', { name: '租户项目执行模式' });
    expect(executionMode).toBeTruthy();
    expect(within(executionMode).getByRole('option', { name: 'SignalHub 基础项目管理' })).toBeTruthy();
    expect(within(executionMode).getByRole('option', { name: '外部项目系统' })).toBeTruthy();
    expect(within(executionMode).getByRole('option', { name: '混合模式' })).toBeTruthy();
    expect(screen.getByText('Jira')).toBeTruthy();
    expect(screen.getByText('DeliveryHub')).toBeTruthy();
  });
});
