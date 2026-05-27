import type { EnterprisePrincipalType } from '../src/domain/enterpriseAccess';

export interface BackendRequestIdentity {
  actor?: string;
  actorType?: EnterprisePrincipalType;
  serviceAccountId?: string;
  tenantId?: string;
  workspaceId?: string;
}

export interface RequestIdentityOptions {
  enterpriseRequired?: boolean;
}

export class RequestIdentityError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'RequestIdentityError';
    this.status = status;
  }
}

const enterprisePrincipalTypes = new Set<EnterprisePrincipalType>([
  'ai_principal',
  'group',
  'service_account',
  'user',
]);

export const isEnterprisePrincipalType = (value: unknown): value is EnterprisePrincipalType =>
  typeof value === 'string' && enterprisePrincipalTypes.has(value as EnterprisePrincipalType);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const readString = (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined);

const parseClaimsJson = (value: string): Record<string, unknown> => {
  const trimmed = value.trim();

  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');

    return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as Record<string, unknown>;
  }
};

const readVerifiedClaims = (request: Request, options: RequestIdentityOptions) => {
  const claimsHeader = request.headers.get('x-cognitive-os-verified-jwt-claims');

  if (!claimsHeader) {
    return {};
  }

  try {
    return parseClaimsJson(claimsHeader);
  } catch {
    if (options.enterpriseRequired) {
      throw new RequestIdentityError('Verified JWT claims header is not valid JSON or base64url JSON.');
    }

    return {};
  }
};

const actorTypeFromUnknown = (value: unknown, options: RequestIdentityOptions) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  if (isEnterprisePrincipalType(value)) {
    return value;
  }

  if (options.enterpriseRequired) {
    throw new RequestIdentityError(`Unsupported enterprise actor type ${String(value)}.`);
  }

  return undefined;
};

export const readEnterpriseRequestIdentity = (
  request: Request,
  body: unknown,
  options: RequestIdentityOptions = {},
): BackendRequestIdentity => {
  const record = isRecord(body) ? body : {};
  const claims = readVerifiedClaims(request, options);
  const serviceAccountHeader =
    request.headers.get('x-cognitive-os-service-account-id') ??
    request.headers.get('x-cognitive-os-service-account') ??
    undefined;
  const actorHeader = request.headers.get('x-cognitive-os-actor') ?? undefined;
  const actorTypeHeader = request.headers.get('x-cognitive-os-actor-type') ?? undefined;
  const workspaceHeader = request.headers.get('x-cognitive-os-workspace-id') ?? undefined;
  const tenantHeader = request.headers.get('x-cognitive-os-tenant-id') ?? undefined;
  const claimActorType = claims.actorType ?? claims.actor_type;
  const bodyActorType = record.actorType ?? record.actor_type;
  const explicitActorType = actorTypeHeader ?? claimActorType ?? bodyActorType;

  const serviceAccountConflictType = actorTypeHeader ?? claimActorType;

  if (serviceAccountHeader && serviceAccountConflictType && serviceAccountConflictType !== 'service_account') {
    throw new RequestIdentityError(
      `Service account identity cannot be combined with actor type ${String(serviceAccountConflictType)}.`,
    );
  }

  if (serviceAccountHeader) {
    return {
      actor: serviceAccountHeader,
      actorType: 'service_account',
      serviceAccountId: serviceAccountHeader,
      tenantId: tenantHeader ?? readString(claims.tenantId) ?? readString(claims.tenant_id),
      workspaceId: workspaceHeader ?? readString(claims.workspaceId) ?? readString(claims.workspace_id) ?? readString(record.workspaceId),
    };
  }

  const actorType = actorTypeFromUnknown(explicitActorType, options);
  const serviceAccountId = readString(claims.serviceAccountId) ?? readString(claims.service_account_id);

  if (serviceAccountId && actorType && actorType !== 'service_account') {
    throw new RequestIdentityError(
      `Service account claim cannot be combined with actor type ${String(actorType)}.`,
    );
  }

  if (serviceAccountId) {
    return {
      actor: serviceAccountId,
      actorType: 'service_account',
      serviceAccountId,
      tenantId: tenantHeader ?? readString(claims.tenantId) ?? readString(claims.tenant_id),
      workspaceId: workspaceHeader ?? readString(claims.workspaceId) ?? readString(claims.workspace_id) ?? readString(record.workspaceId),
    };
  }

  return {
    actor: actorHeader ?? readString(claims.sub) ?? readString(claims.actor) ?? readString(record.actor),
    actorType,
    tenantId: tenantHeader ?? readString(claims.tenantId) ?? readString(claims.tenant_id),
    workspaceId: workspaceHeader ?? readString(claims.workspaceId) ?? readString(claims.workspace_id) ?? readString(record.workspaceId),
  };
};
