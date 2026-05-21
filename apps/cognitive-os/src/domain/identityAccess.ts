import type { ChannelGovernanceRole, ChannelMember, ChannelParticipantKind } from './types';

export type WorkspaceUserGlobalRole = 'workspace_admin' | 'member' | 'ai_operator';

export interface WorkspaceUser {
  id: string;
  name: string;
  kind: ChannelParticipantKind;
  globalRole: WorkspaceUserGlobalRole;
  channelIds: string[];
}

export interface ChannelAccessContext {
  userId: string;
  userName: string;
  channelId: string;
  role: ChannelGovernanceRole | 'guest';
  canObserve: boolean;
  canInviteMembers: boolean;
  canApproveKnowledge: boolean;
  canApproveHighRiskActions: boolean;
  canRecommendCrossChannelContent: boolean;
}

export interface AdminApprovalToken {
  token: string;
  workspaceId: string;
  channelId: string;
  actorId: string;
  operation: string;
  issuedAt: string;
  expiresAt: string;
}

export interface AdminApprovalTokenRequest {
  workspaceId: string;
  channelId: string;
  actorId: string;
  operation: string;
  issuedAt: string;
  ttlMinutes?: number;
}

export interface AdminApprovalTokenVerificationRequest {
  token: string;
  workspaceId: string;
  channelId: string;
  actorId: string;
  operation: string;
  now: string;
}

export interface AdminApprovalTokenVerification {
  valid: boolean;
  reason:
    | 'approval_token_valid'
    | 'approval_token_malformed'
    | 'approval_token_scope_mismatch'
    | 'approval_token_expired';
  token?: AdminApprovalToken;
}

const defaultApprovalTokenTtlMinutes = 30;

const encodeTokenPart = (value: string) => encodeURIComponent(value);
const decodeTokenPart = (value: string) => decodeURIComponent(value);

const unique = (items: string[]) => [...new Set(items)];

const resolveGovernanceRole = (member?: ChannelMember): ChannelAccessContext['role'] => {
  if (!member) {
    return 'guest';
  }

  if (member.kind === 'ai') {
    return member.role.includes('主持') ? 'ai_facilitator' : 'ai_expert_colleague';
  }

  return member.isAdmin ? 'channel_admin' : 'channel_member';
};

const buildUserFromMemberGroup = ([id, members]: [string, ChannelMember[]]): WorkspaceUser => {
  const first = members[0];
  const isAdmin = members.some((member) => member.kind === 'human' && member.isAdmin);
  const isAi = first.kind === 'ai';

  return {
    id,
    name: first.name,
    kind: first.kind,
    globalRole: isAdmin ? 'workspace_admin' : isAi ? 'ai_operator' : 'member',
    channelIds: unique(members.map((member) => member.channelId)),
  };
};

export function buildWorkspaceUsersFromChannelMembers(channelMembers: ChannelMember[]): WorkspaceUser[] {
  const grouped = channelMembers.reduce<Record<string, ChannelMember[]>>((groups, member) => {
    groups[member.id] = [...(groups[member.id] ?? []), member];
    return groups;
  }, {});

  return Object.entries(grouped).map(buildUserFromMemberGroup);
}

export function resolveChannelAccessContext({
  channelId,
  channelMembers,
  userId,
  users = buildWorkspaceUsersFromChannelMembers(channelMembers),
}: {
  channelId: string;
  channelMembers: ChannelMember[];
  userId: string;
  users?: WorkspaceUser[];
}): ChannelAccessContext {
  const member = channelMembers.find((item) => item.channelId === channelId && item.id === userId);
  const user = users.find((item) => item.id === userId);
  const role = resolveGovernanceRole(member);
  const isChannelAdmin = role === 'channel_admin';
  const isAiParticipant = role === 'ai_expert_colleague' || role === 'ai_facilitator';

  return {
    userId,
    userName: member?.name ?? user?.name ?? userId,
    channelId,
    role,
    canObserve: !!member || user?.globalRole === 'workspace_admin',
    canInviteMembers: isChannelAdmin,
    canApproveKnowledge: isChannelAdmin,
    canApproveHighRiskActions: isChannelAdmin || user?.globalRole === 'workspace_admin',
    canRecommendCrossChannelContent: isChannelAdmin || isAiParticipant,
  };
}

export function createAdminApprovalToken({
  actorId,
  channelId,
  issuedAt,
  operation,
  ttlMinutes = defaultApprovalTokenTtlMinutes,
  workspaceId,
}: AdminApprovalTokenRequest): AdminApprovalToken {
  const expiresAt = new Date(Date.parse(issuedAt) + ttlMinutes * 60_000).toISOString();
  const token = [
    'approval',
    workspaceId,
    channelId,
    actorId,
    operation,
    issuedAt,
    expiresAt,
  ]
    .map(encodeTokenPart)
    .join(':');

  return {
    token,
    workspaceId,
    channelId,
    actorId,
    operation,
    issuedAt,
    expiresAt,
  };
}

const parseAdminApprovalToken = (token: string): AdminApprovalToken | undefined => {
  const parts = token.split(':').map(decodeTokenPart);

  if (parts.length !== 7 || parts[0] !== 'approval') {
    return undefined;
  }

  return {
    token,
    workspaceId: parts[1],
    channelId: parts[2],
    actorId: parts[3],
    operation: parts[4],
    issuedAt: parts[5],
    expiresAt: parts[6],
  };
};

export function verifyAdminApprovalToken(
  requestOrToken: AdminApprovalTokenVerificationRequest | string,
  scopedRequest?: Omit<AdminApprovalTokenVerificationRequest, 'token'>,
): AdminApprovalTokenVerification {
  const request =
    typeof requestOrToken === 'string' && scopedRequest
      ? {
          ...scopedRequest,
          token: requestOrToken,
        }
      : (requestOrToken as AdminApprovalTokenVerificationRequest);
  const { actorId, channelId, now, operation, token, workspaceId } = request;
  const parsed = parseAdminApprovalToken(token);

  if (!parsed) {
    return {
      valid: false,
      reason: 'approval_token_malformed',
    };
  }

  if (
    parsed.workspaceId !== workspaceId ||
    parsed.channelId !== channelId ||
    parsed.actorId !== actorId ||
    parsed.operation !== operation
  ) {
    return {
      valid: false,
      reason: 'approval_token_scope_mismatch',
      token: parsed,
    };
  }

  if (Date.parse(parsed.expiresAt) < Date.parse(now)) {
    return {
      valid: false,
      reason: 'approval_token_expired',
      token: parsed,
    };
  }

  return {
    valid: true,
    reason: 'approval_token_valid',
    token: parsed,
  };
}
