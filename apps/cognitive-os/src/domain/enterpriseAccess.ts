import type { AuditEvent } from './types';

export type EnterprisePrincipalType = 'user' | 'group' | 'service_account' | 'ai_principal';

export type EnterpriseRole =
  | 'tenant_owner'
  | 'workspace_admin'
  | 'integration_admin'
  | 'compliance_admin'
  | 'channel_admin'
  | 'channel_member'
  | 'idea_owner'
  | 'project_owner'
  | 'ai_operator'
  | 'auditor'
  | 'external_service';

export type EnterprisePermissionAction =
  | 'channel.read'
  | 'channel.write'
  | 'channel.invite'
  | 'channel.manage'
  | 'channel.archive'
  | 'idea.read'
  | 'idea.write'
  | 'idea.assign_owner'
  | 'idea.promote'
  | 'project_package.read'
  | 'project_package.write'
  | 'project_package.approve'
  | 'project_package.handoff'
  | 'knowledge.query'
  | 'knowledge.sync'
  | 'knowledge.approve_callback'
  | 'scanner.source_manage'
  | 'scanner.job_run'
  | 'scanner.result_ingest'
  | 'scanner.legal_review'
  | 'connector.config_validate'
  | 'connector.run'
  | 'connector.sync_callback'
  | 'approval.request'
  | 'approval.decide'
  | 'rbac.manage'
  | 'audit.read'
  | 'audit.export'
  | 'audit.write'
  | 'operations.manage';

export type EnterpriseResourceType =
  | 'channel'
  | 'idea'
  | 'project_package'
  | 'knowledge_interaction'
  | 'scanner_source'
  | 'scanner_run'
  | 'connector'
  | 'approval'
  | 'enterprise_permission'
  | 'audit'
  | 'operations';

export interface EnterpriseScope {
  type: 'tenant' | 'workspace' | 'channel' | 'idea' | 'project_package' | 'connector';
  id: string;
}

export interface EnterpriseRoleBinding {
  id: string;
  tenantId: string;
  workspaceId: string;
  principalId: string;
  principalType: EnterprisePrincipalType;
  role: EnterpriseRole;
  scope: EnterpriseScope;
  allowedActions?: EnterprisePermissionAction[];
  status?: 'active' | 'disabled';
}

export interface EnterpriseActor {
  id: string;
  type: EnterprisePrincipalType;
  serviceAccountId?: string;
}

export interface EnterpriseAccessContext {
  tenantId: string;
  workspaceId: string;
  actor: EnterpriseActor;
  roleBindings: EnterpriseRoleBinding[];
}

export interface EnterpriseResourceRef {
  tenantId: string;
  workspaceId: string;
  type: EnterpriseResourceType;
  id: string;
  channelId?: string;
}

export interface EnterpriseAuthorizationRequest {
  action: EnterprisePermissionAction;
  resource: EnterpriseResourceRef;
  sourceRefs?: string[];
  idempotencyKey?: string;
}

export interface EnterpriseAuthorizationDecision {
  allowed: boolean;
  actorId: string;
  actorType: EnterprisePrincipalType;
  tenantId: string;
  workspaceId: string;
  action: EnterprisePermissionAction;
  resource: EnterpriseResourceRef;
  matchedRole?: EnterpriseRole;
  matchedBindingId?: string;
  reason: string;
  sourceRefs: string[];
  idempotencyKey?: string;
}

export interface EnterpriseRolePermissionMatrixEntry {
  role: EnterpriseRole;
  actions: EnterprisePermissionAction[];
}

const permissionsByRole: Record<EnterpriseRole, EnterprisePermissionAction[]> = {
  ai_operator: ['channel.read', 'idea.read', 'knowledge.query', 'scanner.job_run'],
  auditor: ['audit.read', 'audit.export'],
  channel_admin: [
    'approval.request',
    'channel.archive',
    'channel.invite',
    'channel.manage',
    'channel.read',
    'channel.write',
    'idea.assign_owner',
    'idea.promote',
    'idea.read',
    'idea.write',
    'knowledge.query',
    'knowledge.sync',
    'project_package.read',
    'scanner.job_run',
  ],
  channel_member: ['channel.read', 'channel.write', 'idea.read', 'knowledge.query', 'project_package.read'],
  compliance_admin: ['audit.read', 'audit.export', 'scanner.legal_review', 'knowledge.approve_callback'],
  external_service: [
    'scanner.source_manage',
    'scanner.job_run',
    'scanner.result_ingest',
    'connector.sync_callback',
    'knowledge.approve_callback',
  ],
  idea_owner: ['idea.read', 'idea.write', 'project_package.write', 'knowledge.query'],
  integration_admin: ['connector.config_validate', 'connector.run', 'connector.sync_callback', 'scanner.source_manage'],
  project_owner: ['project_package.read', 'project_package.write', 'project_package.approve', 'project_package.handoff'],
  tenant_owner: [
    'approval.decide',
    'approval.request',
    'audit.export',
    'audit.read',
    'audit.write',
    'channel.archive',
    'channel.invite',
    'channel.manage',
    'channel.read',
    'channel.write',
    'connector.config_validate',
    'connector.run',
    'connector.sync_callback',
    'idea.assign_owner',
    'idea.promote',
    'idea.read',
    'idea.write',
    'knowledge.approve_callback',
    'knowledge.query',
    'knowledge.sync',
    'project_package.approve',
    'project_package.handoff',
    'project_package.read',
    'project_package.write',
    'rbac.manage',
    'operations.manage',
    'scanner.job_run',
    'scanner.legal_review',
    'scanner.result_ingest',
    'scanner.source_manage',
  ],
  workspace_admin: [
    'approval.decide',
    'approval.request',
    'audit.read',
    'audit.write',
    'channel.archive',
    'channel.invite',
    'channel.manage',
    'channel.read',
    'channel.write',
    'connector.config_validate',
    'connector.run',
    'idea.assign_owner',
    'idea.promote',
    'idea.read',
    'idea.write',
    'knowledge.query',
    'knowledge.sync',
    'project_package.approve',
    'project_package.handoff',
    'project_package.read',
    'project_package.write',
    'rbac.manage',
    'operations.manage',
    'scanner.job_run',
    'scanner.source_manage',
  ],
};

export const buildEnterpriseRolePermissionMatrix = (): EnterpriseRolePermissionMatrixEntry[] =>
  (Object.entries(permissionsByRole) as Array<[EnterpriseRole, EnterprisePermissionAction[]]>)
    .map(([role, actions]) => ({
      role,
      actions: [...actions].sort(),
    }))
    .sort((left, right) => left.role.localeCompare(right.role));

const scopeMatches = (binding: EnterpriseRoleBinding, resource: EnterpriseResourceRef) => {
  if (binding.scope.type === 'tenant') {
    return binding.scope.id === resource.tenantId;
  }

  if (binding.scope.type === 'workspace') {
    return binding.scope.id === resource.workspaceId;
  }

  if (binding.scope.type === 'channel') {
    return binding.scope.id === (resource.channelId ?? (resource.type === 'channel' ? resource.id : undefined));
  }

  if (binding.scope.type === 'idea') {
    return binding.scope.id === resource.id && resource.type === 'idea';
  }

  if (binding.scope.type === 'project_package') {
    return binding.scope.id === resource.id && resource.type === 'project_package';
  }

  return binding.scope.id === resource.id && resource.type === 'connector';
};

const denied = (
  context: EnterpriseAccessContext,
  request: EnterpriseAuthorizationRequest,
  reason: string,
): EnterpriseAuthorizationDecision => ({
  action: request.action,
  actorId: context.actor.id,
  actorType: context.actor.type,
  allowed: false,
  idempotencyKey: request.idempotencyKey,
  reason,
  resource: request.resource,
  sourceRefs: request.sourceRefs ?? [],
  tenantId: context.tenantId,
  workspaceId: context.workspaceId,
});

export function authorizeEnterpriseAction(
  context: EnterpriseAccessContext,
  request: EnterpriseAuthorizationRequest,
): EnterpriseAuthorizationDecision {
  if (request.resource.tenantId !== context.tenantId) {
    return denied(context, request, `Resource tenant ${request.resource.tenantId} is outside actor tenant ${context.tenantId}.`);
  }

  if (request.resource.workspaceId !== context.workspaceId) {
    return denied(
      context,
      request,
      `Resource workspace ${request.resource.workspaceId} is outside actor workspace ${context.workspaceId}.`,
    );
  }

  const actorBindings = context.roleBindings.filter(
    (binding) =>
      binding.tenantId === context.tenantId &&
      binding.workspaceId === context.workspaceId &&
      binding.status !== 'disabled' &&
      binding.principalId === context.actor.id &&
      binding.principalType === context.actor.type,
  );

  if (context.actor.type === 'service_account') {
    const explicitActionAllowed = actorBindings.some((binding) => binding.allowedActions?.includes(request.action));

    if (!explicitActionAllowed) {
      return denied(
        context,
        request,
        `Service account ${context.actor.serviceAccountId ?? context.actor.id} is not allowed to perform ${request.action}.`,
      );
    }
  }

  const matchedBinding = actorBindings.find((binding) => {
    const rolePermits = permissionsByRole[binding.role].includes(request.action);
    const bindingPermits = !binding.allowedActions || binding.allowedActions.includes(request.action);

    return rolePermits && bindingPermits && scopeMatches(binding, request.resource);
  });

  if (!matchedBinding) {
    return denied(
      context,
      request,
      `No role binding permits ${request.action} on ${request.resource.type}:${request.resource.id}.`,
    );
  }

  return {
    action: request.action,
    actorId: context.actor.id,
    actorType: context.actor.type,
    allowed: true,
    idempotencyKey: request.idempotencyKey,
    matchedBindingId: matchedBinding.id,
    matchedRole: matchedBinding.role,
    reason: `${matchedBinding.role} permits ${request.action} on ${request.resource.type}:${request.resource.id}.`,
    resource: request.resource,
    sourceRefs: request.sourceRefs ?? [],
    tenantId: context.tenantId,
    workspaceId: context.workspaceId,
  };
}

export function buildAuditEventFromEnterpriseDecision(
  decision: EnterpriseAuthorizationDecision,
  now: string,
): AuditEvent {
  const decisionLabel = decision.allowed ? 'allowed' : 'denied';

  return {
    id: `audit-enterprise-permission-${decisionLabel}-${decision.action.replace(/[^a-z0-9_-]/gi, '-')}-${decision.resource.id}-${now.replace(/[^0-9]/g, '')}`,
    action: decision.allowed ? 'enterprise.permission_allowed' : 'enterprise.permission_denied',
    actor: decision.actorId,
    targetId: decision.resource.id,
    targetType: decision.resource.type,
    summary: decision.reason,
    createdAt: now,
    metadata: {
      actorType: decision.actorType,
      idempotencyKey: decision.idempotencyKey,
      matchedBindingId: decision.matchedBindingId,
      matchedRole: decision.matchedRole,
      permissionAction: decision.action,
      permissionDecision: decision.allowed ? 'allowed' : 'denied',
      resourceType: decision.resource.type,
      sourceRefs: decision.sourceRefs,
      tenantId: decision.tenantId,
      workspaceId: decision.workspaceId,
    },
  };
}
