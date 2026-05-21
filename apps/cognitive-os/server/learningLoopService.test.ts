import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { buildPostLaunchReviewBundle } from './learningLoopService';

describe('learning loop service', () => {
  it('builds a post-launch review bundle with analysis SQL and knowledge intake artifacts', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    const bundle = buildPostLaunchReviewBundle({
      ideaId: 'idea-roi',
      snapshot: {
        ...snapshot,
        projectStatuses: {
          'idea-roi': 'approved',
        },
      },
      targetSystem: 'generic',
    });

    expect(bundle.projectPackage).toMatchObject({
      ideaId: 'idea-roi',
      status: 'approved',
    });
    expect(bundle.analysis.metricModels[0]).toMatchObject({
      databaseTable: 'fact_project_metric_daily',
      databaseField: 'metric_value',
    });
    expect(bundle.analysis.metricModels[0].sql).toContain("WHERE project_package_id = 'pip-idea-roi'");
    expect(bundle.reviewSession.title).toContain('复盘');
    expect(bundle.knowledgeIntakePackage.artifacts.length).toBeGreaterThan(0);
    expect(bundle.knowledgeIntakePackage.ontologyUpdates[0]).toContain('需要更新领域本体');
  });
});
