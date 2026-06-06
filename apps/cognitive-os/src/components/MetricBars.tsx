import type { calculateReadinessScore } from '../domain/selectors';

export function MetricBars({ dimensions }: { dimensions: ReturnType<typeof calculateReadinessScore>['dimensions'] }) {
  const rows = [
    ['证据强度', dimensions.evidenceStrength],
    ['假设可信度', dimensions.assumptionConfidence],
    ['指标清晰度', dimensions.metricClarity],
    ['风险识别', dimensions.riskReadiness],
    ['知识覆盖', dimensions.knowledgeCoverage],
    ['范围清晰', dimensions.scopeClarity],
  ] as const;

  return (
    <div className="metric-bars">
      {rows.map(([label, value]) => (
        <div className="metric-row" key={label}>
          <div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
          <meter max="100" min="0" value={value} />
        </div>
      ))}
    </div>
  );
}
