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
    expect(alerts).toContain('CognitiveOSNexaOSAgentHubDeadLetters');
    expect(alerts).toContain('cognitive_os_nexaos_agenthub_operations{status="dead_letter"} > 0');
    expect(alerts).toContain('CognitiveOSNexaOSAgentHubHitlPending');
    expect(alerts).toContain('cognitive_os_nexaos_agenthub_operations{status="hitl_pending"} > 0');
    expect(alerts).toContain('CognitiveOSNexaOSOntoCoreFanoutFailures');
    expect(alerts).toContain('cognitive_os_nexaos_ontocore_fanout{status="failed"} > 0');
  });

  it('documents worker loop scripts and health probes for operators', () => {
    const runbook = readText('../docs/production-worker-runbook.md');

    expect(packageJson.scripts['worker:outbox:postgres:loop']).toBe('tsx server/postgresWorkflowOutboxWorkerLoop.ts');
    expect(packageJson.scripts['worker:connector:postgres:loop']).toBe('tsx server/postgresConnectorWorkerLoop.ts');
    expect(packageJson.scripts['db:release']).toBe('tsx server/postgresReleaseNodeService.ts');
    expect(packageJson.scripts.test).toBe('VITE_COGNITIVE_OS_API_BASE_URL= vitest run --no-file-parallelism');
    expect(packageJson.scripts['smoke:nexaos-integrations']).toBe('tsx server/nexaosIntegrationSmoke.ts');
    expect(runbook).toContain('GET /api/workspaces/:workspaceId/worker-health');
    expect(runbook).toContain('npm run db:release');
    expect(runbook).toContain('npm run worker:outbox:postgres:loop');
    expect(runbook).toContain('npm run worker:connector:postgres:loop');
    expect(runbook).toContain('npm run smoke:nexaos-integrations');
    expect(runbook).toContain('POST /api/workflow-outbox/:itemId/retry');
    expect(runbook).toContain('workflow_outbox.item_replayed');
    expect(runbook).toContain('POST /api/connector-jobs/:jobId/retry');
    expect(runbook).toContain('connector.job_replayed');
    expect(runbook).toContain('curl -fsS "$SIGNALHUB_API_BASE_URL/api/workspaces/$WORKSPACE_ID/audit/export?integration=agenthub"');
    expect(runbook).toContain('curl -fsS -X POST "$SIGNALHUB_API_BASE_URL/api/workflow-outbox/$OUTBOX_ITEM_ID/retry"');
    expect(runbook).toContain('curl -fsS -X POST "$SIGNALHUB_API_BASE_URL/api/connector-jobs/$CONNECTOR_JOB_ID/retry"');
    expect(runbook).toContain('SIGNALHUB_AGENTHUB_ESCALATION_CONTACT');
    expect(runbook).toContain('SIGNALHUB_JIRA_ESCALATION_CONTACT');
    expect(runbook).toContain('SIGNALHUB_AGENTHUB_HITL_PENDING_SLO_MINUTES');
    expect(runbook).toContain('WORKER_LOOP_MAX_FAILURES');
    expect(runbook).toContain('SIGTERM');
    expect(runbook).toContain('shutdown_signal');
    expect(runbook).toContain('dead-letter');
  });

  it('ships a production topology with API, workers, Postgres and Prometheus scrape wiring', () => {
    const compose = readText('../ops/docker-compose.production.yml');
    const prometheus = readText('../ops/prometheus.yml');
    const envExample = readText('../.env.production.example');
    const dockerfile = readText('../Dockerfile');
    const dockerignore = readText('../.dockerignore');

    expect(compose).toContain('x-cognitive-os-image');
    expect(compose).toContain('build:');
    expect(compose).toContain('dockerfile: Dockerfile');
    expect(compose).toContain('api:');
    expect(compose).toContain('web:');
    expect(compose).toContain('db-release:');
    expect(compose).toContain('outbox-worker:');
    expect(compose).toContain('connector-worker:');
    expect(compose).toContain('postgres:');
    expect(compose).toContain('"${POSTGRES_PORT:-55433}:5432"');
    expect(compose).toContain('prometheus:');
    expect(compose).toContain('npm run db:release');
    expect(compose).toContain('condition: service_completed_successfully');
    expect(compose).toContain('npm run worker:outbox:postgres:loop');
    expect(compose).toContain('npm run worker:connector:postgres:loop');
    expect(compose).toContain('/api/health');
    expect(prometheus).toContain('/api/workspaces/default/metrics');
    expect(prometheus).toContain('prometheus-alerts.yml');
    expect(envExample).toContain('DATABASE_URL=');
    expect(envExample).toContain('POSTGRES_PORT=55433');
    expect(envExample).toContain('COGNITIVE_OS_PREVIEW_PORT=');
    expect(envExample).toContain('COGNITIVE_OS_PROXY_TARGET=');
    expect(envExample).toContain('WORKER_LOOP_MAX_FAILURES=');
    expect(envExample).toContain('SIGNALHUB_API_BASE_URL=');
    expect(envExample).toContain('AGENTHUB_URL=');
    expect(envExample).toContain('AGENTHUB_SERVICE_JWT=');
    expect(envExample).toContain('AGENTHUB_WEBHOOK_SECRET=');
    expect(envExample).toContain('SIGNALHUB_WEBHOOK_SECRET=');
    expect(envExample).toContain('SLACK_BOT_TOKEN=');
    expect(envExample).toContain('SLACK_CHANNEL_ID=');
    expect(envExample).toContain('SIGNALHUB_AGENTHUB_ESCALATION_CONTACT=');
    expect(envExample).toContain('SIGNALHUB_ONTOCORE_ESCALATION_CONTACT=');
    expect(envExample).toContain('SIGNALHUB_JIRA_ESCALATION_CONTACT=');
    expect(envExample).toContain('SIGNALHUB_AGENTHUB_HITL_PENDING_SLO_MINUTES=');
    expect(envExample).toContain('SIGNALHUB_ONTOCORE_FANOUT_FAILURE_SLO_MINUTES=');
    expect(envExample).toContain('JIRA_BASE_URL=');
    expect(dockerfile).toContain('FROM deps AS build');
    expect(dockerfile).toContain('FROM node:24-alpine AS runtime');
    expect(dockerfile).toContain('RUN npm run build');
    expect(dockerfile).toContain('CMD ["npm", "run", "backend"]');
    expect(dockerignore).toContain('node_modules');
    expect(dockerignore).toContain('dist');
  });
});
