import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface ContractArtifactManifest {
  schemaVersion: 'cognitive-os.contract-artifacts.v1';
  artifacts: Array<{
    capability: string;
    kind: 'json_schema' | 'example';
    path: string;
    ownerSystem: string;
    contractVersion: string;
  }>;
}

const readJson = <T>(path: string) =>
  JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')) as T;

describe('production contract artifacts manifest', () => {
  it('publishes a machine-readable index of schema and example handoff artifacts', () => {
    const manifest = readJson<ContractArtifactManifest>('docs/contracts/production-contract-artifacts.json');

    expect(manifest.schemaVersion).toBe('cognitive-os.contract-artifacts.v1');
    expect(manifest.artifacts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          capability: 'external-scanner-service',
          kind: 'json_schema',
          path: 'docs/contracts/external-scanner-result-v2.schema.json',
        }),
        expect.objectContaining({
          capability: 'knowledge-platform-connector',
          kind: 'json_schema',
          path: 'docs/contracts/knowledge-platform-request-v1.schema.json',
        }),
        expect.objectContaining({
          capability: 'knowledge-platform-connector',
          kind: 'example',
          path: 'docs/examples/knowledge-integration-items.request.json',
        }),
        expect.objectContaining({
          capability: 'knowledge-platform-connector',
          kind: 'example',
          path: 'docs/examples/knowledge-integration-project-retrospective.request.json',
        }),
        expect.objectContaining({
          capability: 'knowledge-platform-connector',
          kind: 'example',
          path: 'docs/examples/knowledge-integration-source.request.json',
        }),
        expect.objectContaining({
          capability: 'knowledge-platform-connector',
          kind: 'example',
          path: 'docs/examples/knowledge-integration-query.request.json',
        }),
        expect.objectContaining({
          capability: 'project-management-status-callback',
          kind: 'example',
          path: 'docs/examples/project-management-status-callback.jira.needs-review.json',
        }),
      ]),
    );
    expect(manifest.artifacts).toHaveLength(14);

    for (const artifact of manifest.artifacts) {
      expect(existsSync(new URL(`../../../${artifact.path}`, import.meta.url))).toBe(true);
      expect(() => readJson(artifact.path)).not.toThrow();
    }
  });
});
