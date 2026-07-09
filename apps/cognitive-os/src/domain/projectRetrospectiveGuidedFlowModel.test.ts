import { describe, expect, it } from 'vitest';

import {
  buildProjectRetrospectiveGuidedFlow,
  projectRetrospectiveConfidenceBandLabel,
  type ProjectRetrospectiveGuidedFlowInput,
} from './projectRetrospectiveGuidedFlowModel';

const phaseStatus = (flow: ReturnType<typeof buildProjectRetrospectiveGuidedFlow>, key: string) =>
  flow.phases.find((phase) => phase.key === key)?.status;

describe('buildProjectRetrospectiveGuidedFlow', () => {
  it('starts at the recap phase with zero confidence when nothing has been collected', () => {
    const flow = buildProjectRetrospectiveGuidedFlow({});

    expect(flow.phases.map((phase) => phase.key)).toEqual(['recap', 'reflect', 'capture', 'archive']);
    expect(phaseStatus(flow, 'recap')).toBe('active');
    expect(phaseStatus(flow, 'reflect')).toBe('pending');
    expect(flow.activePhaseKey).toBe('recap');
    expect(flow.completedPhaseCount).toBe(0);
    expect(flow.confidenceScore).toBe(0);
    expect(flow.confidenceBand).toBe('low');
  });

  it('blocks the recap phase and caps confidence low when effect data still needs supplementing', () => {
    const input: ProjectRetrospectiveGuidedFlowInput = {
      effectRecapConfirmationStatusLabel: '数据需补充',
      effectRecapSummary: '有初步读数但被判定需补充',
      // 即便后续状态看似齐全，地基不牢也不能给高分。
      knowledgeProposalSummary: '一份提案',
      knowledgeProposalConfirmationStatusLabel: '确认可回流',
      learningArchiveConfirmationStatusLabel: '已归档',
    };

    const flow = buildProjectRetrospectiveGuidedFlow(input);

    expect(phaseStatus(flow, 'recap')).toBe('blocked');
    expect(flow.activePhaseKey).toBe('recap');
    // recap 未完成 → 后续阶段的 done 依赖被切断，completedPhaseCount 为 0。
    expect(flow.completedPhaseCount).toBe(0);
    expect(flow.confidenceScore).toBeLessThanOrEqual(15);
    expect(flow.confidenceBand).toBe('low');
    expect(flow.confidenceReason).toContain('待补充');
  });

  it('advances the active phase as each real asset/confirmation lands', () => {
    const recapOnly = buildProjectRetrospectiveGuidedFlow({
      effectRecapConfirmationStatusLabel: '效果已确认',
      effectRecapSummary: '上线后 GMV +12%',
    });
    expect(phaseStatus(recapOnly, 'recap')).toBe('done');
    expect(recapOnly.activePhaseKey).toBe('reflect');
    expect(recapOnly.completedPhaseCount).toBe(1);
    expect(recapOnly.confidenceScore).toBe(25);

    const withProposal = buildProjectRetrospectiveGuidedFlow({
      effectRecapConfirmationStatusLabel: '效果已确认',
      effectRecapSummary: '上线后 GMV +12%',
      knowledgeProposalSummary: '沉淀：定价灰度先跑一周',
    });
    expect(phaseStatus(withProposal, 'reflect')).toBe('done');
    expect(withProposal.activePhaseKey).toBe('capture');
    expect(withProposal.completedPhaseCount).toBe(2);
    expect(withProposal.confidenceScore).toBe(50);
    expect(withProposal.confidenceBand).toBe('medium');
  });

  it('reaches full confidence only when the learning is archived', () => {
    const flow = buildProjectRetrospectiveGuidedFlow({
      effectRecapConfirmationStatusLabel: '效果已确认',
      effectRecapSummary: '上线后 GMV +12%',
      knowledgeProposalSummary: '沉淀：定价灰度先跑一周',
      knowledgeProposalConfirmationStatusLabel: '确认可回流',
      learningArchiveConfirmationStatusLabel: '已归档',
    });

    expect(flow.phases.every((phase) => phase.status === 'done')).toBe(true);
    expect(flow.activePhaseKey).toBeNull();
    expect(flow.completedPhaseCount).toBe(4);
    expect(flow.confidenceScore).toBe(100);
    expect(flow.confidenceBand).toBe('high');
    expect(flow.confidenceReason).toContain('高置信');
  });

  it('exposes readable band labels', () => {
    expect(projectRetrospectiveConfidenceBandLabel('high')).toBe('高');
    expect(projectRetrospectiveConfidenceBandLabel('medium')).toBe('中');
    expect(projectRetrospectiveConfidenceBandLabel('low')).toBe('低');
  });
});
