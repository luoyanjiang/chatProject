import type { ChannelMember, IdeaRecord } from './types';

export interface ProjectApprovalGrantRequest {
  channelId: string;
  operation: 'project_approve';
  ttlMinutes?: number;
  userId: string;
}

export function buildProjectApprovalGrantRequest({
  channelMembers,
  idea,
  operation,
  ttlMinutes,
}: {
  channelMembers: ChannelMember[];
  idea: IdeaRecord;
  operation: 'project_approve';
  ttlMinutes?: number;
  workspaceId: string;
}): ProjectApprovalGrantRequest | undefined {
  const admin = channelMembers.find(
    (member) => member.channelId === idea.sourceChannelId && member.kind === 'human' && member.isAdmin,
  );

  if (!admin) {
    return undefined;
  }

  return {
    channelId: idea.sourceChannelId,
    operation,
    ttlMinutes,
    userId: admin.id,
  };
}
