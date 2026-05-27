import type { AgentRuntimeResearchArtifact, IdeaRecord, IdeaResearchDossier } from './types';

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const uniqueStrings = (values: Array<string | undefined>) =>
  [...new Set(values.filter((value): value is string => Boolean(value && value.length > 0)))];

const buildEvidenceRefs = (idea: IdeaRecord, dossier: IdeaResearchDossier) =>
  uniqueStrings([
    `idea:${idea.id}`,
    ...idea.evidence.map((evidence) => `evidence:${evidence.id}`),
    ...idea.knowledgeLinks.map((knowledgeLink) => `knowledge:${knowledgeLink}`),
    ...dossier.internalSignals
      .filter((signal) => signal.sourceType === 'knowledge_candidate')
      .map((signal) => `knowledge-candidate:${signal.id}`),
    ...dossier.externalSignals.map((signal) => `external-scan-digest:${signal.id}`),
  ]);

export function buildLocalIdeaResearchArtifact({
  dossier,
  idea,
  now,
}: {
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
  now: string;
}): AgentRuntimeResearchArtifact {
  const primarySkill = dossier.researchPlaybook?.skillSnapshots[0];
  const evidenceRefs = buildEvidenceRefs(idea, dossier);
  const primaryFinding = dossier.keyFindings[0] ?? `围绕 ${idea.title} 已形成初步可行性判断。`;
  const confidence = Number(Math.min(0.92, Math.max(0.68, dossier.feasibility.score / 100)).toFixed(2));

  return {
    id: `research-artifact-local-${compactId(idea.id)}-${compactId(now)}`,
    taskId: `local-idea-research-${compactId(idea.id)}`,
    playbookId: dossier.researchPlaybook?.id,
    skillId: primarySkill?.id ?? 'idea-feasibility-synthesis',
    title: `可行性调研：${idea.title}`,
    summary: `已完成 ${idea.title} 的本地 AI 辅助调研，整合 ${evidenceRefs.length} 个来源引用，结论为：${dossier.feasibility.rationale}`,
    findings: [
      `${idea.title} 已形成可复核的结构化可行性判断。`,
      primaryFinding,
      `当前建议：${dossier.feasibility.recommendation}，准备度 ${dossier.feasibility.score}/100。`,
    ],
    evidenceRefs,
    riskSignals:
      idea.risks.length > 0
        ? idea.risks.map((risk) => `风险：${risk}`)
        : ['风险：尚未登记明确风险，需要人工补充反证或替代解释。'],
    nextActions: [
      '人工复核调研结论与证据引用。',
      dossier.projectPackageIntent.canCreateDraft
        ? '确认后可进入立项包判断。'
        : `补齐立项阻塞：${dossier.projectPackageIntent.blockers[0] ?? '关键证据'}`,
    ],
    confidence,
  };
}
