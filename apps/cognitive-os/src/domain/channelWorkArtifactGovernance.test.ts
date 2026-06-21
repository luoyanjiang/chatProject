import { describe, expect, it } from 'vitest';
import {
  buildChannelWorkArtifactGovernanceDiscovery,
  summarizeChannelWorkArtifactGovernanceFindings,
} from './channelWorkArtifactGovernance';
import type { ChannelCanvasBlock, ChannelListItem } from './types';

const canvasBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '',
  canvasId: 'canvas-sales',
  channelId: 'channel-sales',
  createdAt: '2026-06-15T10:00:00.000Z',
  createdBy: 'member-sales',
  id: 'block-sales',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: ['channel:channel-sales'],
  title: '客户预算证据',
  updatedAt: '2026-06-15T10:00:00.000Z',
  ...patch,
});

const listItem = (patch: Partial<ChannelListItem>): ChannelListItem => ({
  channelId: 'channel-sales',
  createdAt: '2026-06-15T10:00:00.000Z',
  createdBy: 'member-sales',
  fieldValues: {},
  id: 'item-sales',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  listId: 'list-sales',
  order: 1,
  sourceRefs: ['channel:channel-sales'],
  status: 'open',
  title: '跟进客户',
  updatedAt: '2026-06-15T10:00:00.000Z',
  ...patch,
});

describe('channel work artifact governance discovery', () => {
  it('creates DLP findings and audit events for sensitive Canvas and List content', () => {
    const result = buildChannelWorkArtifactGovernanceDiscovery({
      actorId: 'governance-bot',
      actorName: '治理巡检',
      canvasBlocks: [
        canvasBlock({
          body: '临时凭证 secret://crm/customer-budget-token 不得外发。',
          id: 'block-secret',
          title: '预算系统凭证',
        }),
      ],
      listItems: [
        listItem({
          fieldValues: {
            contact: '客户手机号 13800138000',
            owner: 'member-sales',
          },
          id: 'item-phone',
          title: '客户联系人',
        }),
      ],
      now: '2026-06-15T10:30:00.000Z',
    });

    expect(result.findings).toEqual([
      expect.objectContaining({
        artifactId: 'block-secret',
        artifactType: 'canvas_block',
        hook: 'dlp',
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        severity: 'restricted',
      }),
      expect.objectContaining({
        artifactId: 'item-phone',
        artifactType: 'list_item',
        hook: 'dlp',
        policyId: 'personal_data_contact',
        recommendedAction: 'review_before_share',
        severity: 'review',
      }),
    ]);
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'channel_artifact.governance_discovery_recorded',
      'channel_artifact.governance_discovery_recorded',
    ]);
    expect(result.auditEvents[0]).toMatchObject({
      actor: '治理巡检',
      channelId: 'channel-sales',
      targetId: 'block-secret',
      targetType: 'ChannelCanvasBlock',
      permissionScope: ['channel:channel-sales'],
      metadata: {
        hook: 'dlp',
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        severity: 'restricted',
      },
    });
  });

  it('adds Discovery findings for external evidence refs without duplicating identical policy hits', () => {
    const result = buildChannelWorkArtifactGovernanceDiscovery({
      actorId: 'governance-bot',
      canvasBlocks: [
        canvasBlock({
          body: '引用供应商公告：https://example.com/pricing',
          id: 'block-external',
          sourceRefs: ['channel:channel-sales', 'external:https://example.com/pricing'],
        }),
      ],
      listItems: [],
      now: '2026-06-15T10:30:00.000Z',
    });

    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      artifactId: 'block-external',
      hook: 'discovery',
      policyId: 'external_evidence_reference',
      recommendedAction: 'preserve_evidence',
      severity: 'info',
    });
    expect(result.findings[0].sourceRefs).toEqual([
      'channel:channel-sales',
      'external:https://example.com/pricing',
      'canvas-block:block-external',
    ]);
    expect(summarizeChannelWorkArtifactGovernanceFindings(result.findings)).toEqual({
      byExportEligibility: {
        blocked: 0,
        eligible: 1,
        review_required: 0,
      },
      byHook: {
        discovery: 1,
        dlp: 0,
      },
      byRecommendedAction: {
        preserve_evidence: 1,
        restrict_export: 0,
        review_before_share: 0,
      },
      byRetentionCategory: {
        evidence: 1,
        regulated: 0,
        standard: 0,
      },
      bySeverity: {
        info: 1,
        restricted: 0,
        review: 0,
      },
      legalHoldRecommendedCount: 1,
      total: 1,
    });
  });

  it('classifies retention legal hold and export eligibility for operator triage', () => {
    const result = buildChannelWorkArtifactGovernanceDiscovery({
      actorId: 'governance-bot',
      canvasBlocks: [
        canvasBlock({
          body: '临时凭证 secret://crm/customer-budget-token 不得外发。',
          id: 'block-secret',
          title: '预算系统凭证',
        }),
      ],
      listItems: [
        listItem({
          fieldValues: {
            contact: '客户手机号 13800138000',
          },
          id: 'item-phone',
          title: '客户联系人',
        }),
        listItem({
          fieldValues: {
            source: '外部证据 https://example.com/case',
          },
          id: 'item-external-evidence',
          title: '外部证据',
        }),
      ],
      now: '2026-06-15T10:30:00.000Z',
    });

    expect(result.findings).toEqual([
      expect.objectContaining({
        artifactId: 'block-secret',
        exportEligibility: 'blocked',
        legalHoldRecommended: true,
        recommendedAction: 'restrict_export',
        retentionCategory: 'regulated',
      }),
      expect.objectContaining({
        artifactId: 'item-phone',
        exportEligibility: 'review_required',
        legalHoldRecommended: false,
        recommendedAction: 'review_before_share',
        retentionCategory: 'regulated',
      }),
      expect.objectContaining({
        artifactId: 'item-external-evidence',
        exportEligibility: 'eligible',
        legalHoldRecommended: true,
        recommendedAction: 'preserve_evidence',
        retentionCategory: 'evidence',
      }),
    ]);
    expect(result.auditEvents[0].metadata).toMatchObject({
      exportEligibility: 'blocked',
      legalHoldRecommended: true,
      retentionCategory: 'regulated',
    });
    expect(summarizeChannelWorkArtifactGovernanceFindings(result.findings)).toMatchObject({
      byExportEligibility: {
        blocked: 1,
        eligible: 1,
        review_required: 1,
      },
      byRecommendedAction: {
        preserve_evidence: 1,
        restrict_export: 1,
        review_before_share: 1,
      },
      byRetentionCategory: {
        evidence: 1,
        regulated: 2,
        standard: 0,
      },
      legalHoldRecommendedCount: 2,
    });
  });
});
