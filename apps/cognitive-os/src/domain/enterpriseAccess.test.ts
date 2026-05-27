import { describe, expect, it } from 'vitest';
import {
  authorizeEnterpriseAction,
  buildAuditEventFromEnterpriseDecision,
  buildEnterpriseRolePermissionMatrix,
  type EnterpriseAccessContext,
} from './enterpriseAccess';

const baseContext: EnterpriseAccessContext = {
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  actor: {
    id: 'user-admin',
    type: 'user',
  },
  roleBindings: [
    {
      id: 'rb-tenant-owner',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      principalId: 'user-admin',
      principalType: 'user',
      role: 'tenant_owner',
      scope: {
        type: 'tenant',
        id: 'tenant-acme',
      },
    },
    {
      id: 'rb-channel-member',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      principalId: 'user-member',
      principalType: 'user',
      role: 'channel_member',
      scope: {
        type: 'channel',
        id: 'channel-sales',
      },
    },
    {
      id: 'rb-channel-admin',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      principalId: 'user-channel-admin',
      principalType: 'user',
      role: 'channel_admin',
      scope: {
        type: 'channel',
        id: 'channel-sales',
      },
    },
    {
      id: 'rb-external-scanner',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      principalId: 'svc-scanner',
      principalType: 'service_account',
      role: 'external_service',
      scope: {
        type: 'workspace',
        id: 'ws-1',
      },
      allowedActions: ['scanner.result_ingest'],
    },
    {
      id: 'rb-auditor',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      principalId: 'user-auditor',
      principalType: 'user',
      role: 'auditor',
      scope: {
        type: 'workspace',
        id: 'ws-1',
      },
    },
  ],
};

describe('enterprise access control', () => {
  it('exposes the enterprise role permission matrix for admin UI and audit review', () => {
    const matrix = buildEnterpriseRolePermissionMatrix();

    expect(matrix.map((entry) => entry.role)).toEqual([
      'ai_operator',
      'auditor',
      'channel_admin',
      'channel_member',
      'compliance_admin',
      'external_service',
      'idea_owner',
      'integration_admin',
      'project_owner',
      'tenant_owner',
      'workspace_admin',
    ]);
    expect(matrix.find((entry) => entry.role === 'tenant_owner')?.actions).toEqual(
      expect.arrayContaining(['rbac.manage', 'operations.manage', 'connector.sync_callback']),
    );
    expect(matrix.find((entry) => entry.role === 'workspace_admin')?.actions).not.toContain('audit.export');
    expect(matrix.find((entry) => entry.role === 'integration_admin')?.actions).toEqual([
      'connector.config_validate',
      'connector.run',
      'connector.sync_callback',
      'scanner.source_manage',
    ]);
    expect(matrix.find((entry) => entry.role === 'auditor')?.actions).toEqual(['audit.export', 'audit.read']);
  });

  it('allows tenant owners across workspace resources inside their tenant', () => {
    const decision = authorizeEnterpriseAction(baseContext, {
      action: 'connector.config_validate',
      resource: {
        tenantId: 'tenant-acme',
        workspaceId: 'ws-1',
        type: 'connector',
        id: 'jira',
      },
    });

    expect(decision).toMatchObject({
      allowed: true,
      actorId: 'user-admin',
      matchedRole: 'tenant_owner',
      reason: 'tenant_owner permits connector.config_validate on connector:jira.',
    });
  });

  it('ignores disabled role bindings during authorization', () => {
    const decision = authorizeEnterpriseAction(
      {
        ...baseContext,
        actor: {
          id: 'user-auditor',
          type: 'user',
        },
        roleBindings: baseContext.roleBindings.map((binding) =>
          binding.id === 'rb-auditor' ? { ...binding, status: 'disabled' as const } : binding,
        ),
      },
      {
        action: 'audit.export',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'audit',
          id: 'audit-export:ws-1',
        },
      },
    );

    expect(decision).toMatchObject({
      allowed: false,
      reason: 'No role binding permits audit.export on audit:audit-export:ws-1.',
    });
  });

  it('denies cross-tenant access before evaluating roles', () => {
    const decision = authorizeEnterpriseAction(baseContext, {
      action: 'channel.read',
      resource: {
        tenantId: 'tenant-other',
        workspaceId: 'ws-1',
        type: 'channel',
        id: 'channel-sales',
      },
    });

    expect(decision).toMatchObject({
      allowed: false,
      reason: 'Resource tenant tenant-other is outside actor tenant tenant-acme.',
    });
  });

  it('scopes channel roles to channel resources and blocks connector operations', () => {
    const readDecision = authorizeEnterpriseAction(
      {
        ...baseContext,
        actor: {
          id: 'user-channel-admin',
          type: 'user',
        },
      },
      {
        action: 'channel.invite',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'channel',
          id: 'channel-sales',
        },
      },
    );
    const connectorDecision = authorizeEnterpriseAction(
      {
        ...baseContext,
        actor: {
          id: 'user-channel-admin',
          type: 'user',
        },
      },
      {
        action: 'connector.run',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'connector',
          id: 'jira',
        },
      },
    );

    expect(readDecision.allowed).toBe(true);
    expect(connectorDecision).toMatchObject({
      allowed: false,
      reason: 'No role binding permits connector.run on connector:jira.',
    });
  });

  it('allows channel scoped roles to read resources linked to the channel', () => {
    const ideaDecision = authorizeEnterpriseAction(
      {
        ...baseContext,
        actor: {
          id: 'user-member',
          type: 'user',
        },
      },
      {
        action: 'idea.read',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'idea',
          id: 'idea-roi',
          channelId: 'channel-sales',
        },
      },
    );
    const projectPackageDecision = authorizeEnterpriseAction(
      {
        ...baseContext,
        actor: {
          id: 'user-member',
          type: 'user',
        },
      },
      {
        action: 'project_package.read',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'project_package',
          id: 'pip-idea-roi',
          channelId: 'channel-sales',
        },
      },
    );

    expect(ideaDecision).toMatchObject({
      allowed: true,
      matchedBindingId: 'rb-channel-member',
      matchedRole: 'channel_member',
    });
    expect(projectPackageDecision).toMatchObject({
      allowed: true,
      matchedBindingId: 'rb-channel-member',
      matchedRole: 'channel_member',
    });
  });

  it('limits service accounts to explicitly allowed actions', () => {
    const context: EnterpriseAccessContext = {
      ...baseContext,
      actor: {
        id: 'svc-scanner',
        type: 'service_account',
        serviceAccountId: 'svc-scanner',
      },
    };

    expect(
      authorizeEnterpriseAction(context, {
        action: 'scanner.result_ingest',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'scanner_run',
          id: 'scan-1',
        },
      }).allowed,
    ).toBe(true);
    expect(
      authorizeEnterpriseAction(context, {
        action: 'knowledge.sync',
        resource: {
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          type: 'knowledge_interaction',
          id: 'knowledge-interaction-1',
        },
      }),
    ).toMatchObject({
      allowed: false,
      reason: 'Service account svc-scanner is not allowed to perform knowledge.sync.',
    });
  });

  it('turns permission decisions into append-only audit events', () => {
    const decision = authorizeEnterpriseAction(baseContext, {
      action: 'audit.export',
      resource: {
        tenantId: 'tenant-acme',
        workspaceId: 'ws-1',
        type: 'audit',
        id: 'audit-2026-05-25',
      },
      sourceRefs: ['connector-job:jira-1'],
      idempotencyKey: 'audit-export:2026-05-25',
    });

    expect(buildAuditEventFromEnterpriseDecision(decision, '2026-05-25T12:00:00.000Z')).toMatchObject({
      action: 'enterprise.permission_allowed',
      actor: 'user-admin',
      targetId: 'audit-2026-05-25',
      targetType: 'audit',
      metadata: {
        idempotencyKey: 'audit-export:2026-05-25',
        sourceRefs: ['connector-job:jira-1'],
      },
    });
  });
});
