import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import packageJson from '../package.json' with { type: 'json' };

const readText = (relativePath: string) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

describe('worker operations deployment artifacts', () => {
  it('ships Prometheus alert rules for the production worker loop', () => {
    const alerts = readText('../ops/prometheus-alerts.yml');

    expect(alerts).toContain('CognitiveOSWorkerUnhealthy');
    expect(alerts).toContain('cognitive_os_worker_health{health="critical"} == 1');
    expect(alerts).toContain('CognitiveOSWorkflowOutboxDeadLetters');
    expect(alerts).toContain('cognitive_os_workflow_outbox_dead_letters > 0');
    expect(alerts).toContain('CognitiveOSWorkflowWorkerStale');
    expect(alerts).toContain('cognitive_os_worker_stale_count > 0');
    expect(alerts).toContain('CognitiveOSConnectorWorkerFailedRuns');
    expect(alerts).toContain('cognitive_os_connector_worker_failed_runs > 0');
    expect(alerts).toContain('CognitiveOSProjectStatusPollingFailures');
    expect(alerts).toContain('cognitive_os_project_status_polling_failures > 0');
  });

  it('documents worker loop scripts and health probes for operators', () => {
    const runbook = readText('../docs/production-worker-runbook.md');

    expect(packageJson.scripts['worker:outbox:postgres:loop']).toBe('tsx server/postgresWorkflowOutboxWorkerLoop.ts');
    expect(packageJson.scripts['worker:connector:postgres:loop']).toBe('tsx server/postgresConnectorWorkerLoop.ts');
    expect(runbook).toContain('GET /api/workspaces/:workspaceId/worker-health');
    expect(runbook).toContain('npm run worker:outbox:postgres:loop');
    expect(runbook).toContain('npm run worker:connector:postgres:loop');
    expect(runbook).toContain('WORKER_LOOP_MAX_FAILURES');
    expect(runbook).toContain('dead-letter');
  });
});
