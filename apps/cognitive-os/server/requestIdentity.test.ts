import { describe, expect, it } from 'vitest';
import { readEnterpriseRequestIdentity, RequestIdentityError } from './requestIdentity';

const request = (headers: HeadersInit) =>
  new Request('http://localhost/api/test', {
    headers,
  });

const base64UrlEncode = (value: unknown) =>
  Buffer.from(JSON.stringify(value), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

describe('request identity boundary', () => {
  it('parses service account headers into the enterprise principal shape', () => {
    const identity = readEnterpriseRequestIdentity(
      request({
        'x-cognitive-os-service-account-id': 'svc-jira-config',
        'x-cognitive-os-workspace-id': 'ws-1',
      }),
      {
        actor: 'body-user',
        actorType: 'user',
      },
      {
        enterpriseRequired: true,
      },
    );

    expect(identity).toEqual({
      actor: 'svc-jira-config',
      actorType: 'service_account',
      serviceAccountId: 'svc-jira-config',
      workspaceId: 'ws-1',
    });
  });

  it('parses upstream-verified JWT claims from a base64url JSON header', () => {
    const identity = readEnterpriseRequestIdentity(
      request({
        'x-cognitive-os-verified-jwt-claims': base64UrlEncode({
          actor_type: 'user',
          sub: 'user-channel-admin',
          tenant_id: 'tenant-acme',
          workspace_id: 'ws-oidc',
        }),
      }),
      {},
      {
        enterpriseRequired: true,
      },
    );

    expect(identity).toEqual({
      actor: 'user-channel-admin',
      actorType: 'user',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-oidc',
    });
  });

  it('rejects malformed actor types when enterprise access is enabled', () => {
    expect(() =>
      readEnterpriseRequestIdentity(
        request({
          'x-cognitive-os-actor': 'user-1',
          'x-cognitive-os-actor-type': 'robot',
        }),
        {},
        {
          enterpriseRequired: true,
        },
      ),
    ).toThrow(RequestIdentityError);
  });

  it('rejects conflicting service account and user actor type headers', () => {
    expect(() =>
      readEnterpriseRequestIdentity(
        request({
          'x-cognitive-os-actor-type': 'user',
          'x-cognitive-os-service-account-id': 'svc-scanner',
        }),
        {},
        {
          enterpriseRequired: true,
        },
      ),
    ).toThrow('Service account identity cannot be combined with actor type user.');
  });
});
