import { describe, expect, it } from 'vitest';
import { runNexaosIntegrationSmoke } from './nexaosIntegrationSmoke';

describe('NexaOS integration smoke lane', () => {
  it('exercises canonical SignalHub integration callbacks without real external secrets', async () => {
    const result = await runNexaosIntegrationSmoke({
      now: '2026-06-18T10:30:00.000Z',
    });

    expect(result.ok).toBe(true);
    expect(result.steps).toEqual([
      expect.objectContaining({ endpoint: '/api/webhooks/github', ok: true, status: 200 }),
      expect.objectContaining({ endpoint: '/api/webhooks/agenthub', ok: true, status: 200 }),
      expect.objectContaining({ endpoint: '/api/webhooks/jira', ok: true, status: 200 }),
      expect.objectContaining({
        endpoint: '/api/workspaces/ws-nexaos-smoke/commands/knowledge-platform-callback',
        ok: true,
        status: 200,
      }),
    ]);
    expect(result.agentHubRequests).toBeGreaterThanOrEqual(2);
    expect(result.slackRequests).toBe(1);
    expect(result.jiraRequests).toBe(1);
    expect(JSON.stringify(result)).not.toContain('"snapshot"');
    expect(JSON.stringify(result).length).toBeLessThan(6000);
  });
});
