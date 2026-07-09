import type { ChannelCanvasBlock } from './types';

export interface ChannelCanvasSourceSummaryGroup {
  blockIds: string[];
  blockCount: number;
  blockOverflowCount: number;
  blockTitles: string[];
  count: number;
  kind: 'message' | 'document' | 'list' | 'agent' | 'channel' | 'knowledge' | 'external' | 'other';
  label: string;
}

export interface ChannelCanvasSourceSummary {
  blockCount: number;
  groups: ChannelCanvasSourceSummaryGroup[];
  hasAgentSourceContext: boolean;
  hasExternalSourceContext: boolean;
  hasKnowledgeSourceContext: boolean;
  multiBlockSourceContextCount: number;
  multiBlockSourceContextLabels: string[];
  multiBlockSourceContextOverflowCount: number;
  reusedSourceContextLabels: string[];
  reusedSourceContextOverflowCount: number;
  reusedSourceRefCount: number;
  sourceContextCount: number;
  sourceContextLabels: string[];
  sourceContextOverflowCount: number;
  sourceCoverageStatus: 'empty' | 'partial' | 'complete';
  sourcedBlockCount: number;
  totalRefs: number;
  unsourcedBlockIds: string[];
  unsourcedBlockCount: number;
  unsourcedBlockOverflowCount: number;
  unsourcedBlockTitles: string[];
}

const sourceGroupOrder: ChannelCanvasSourceSummaryGroup['kind'][] = [
  'message',
  'document',
  'list',
  'agent',
  'channel',
  'knowledge',
  'external',
  'other',
];

const sourceGroupLabelByKind: Record<ChannelCanvasSourceSummaryGroup['kind'], string> = {
  agent: 'Agent',
  channel: '频道',
  document: '文档',
  external: '外部',
  knowledge: '知识',
  list: 'List',
  message: '消息',
  other: '其他',
};

const normalizeBlockTitle = (value: string) => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : '未命名块';
};

const getSourceGroupKind = (sourceRef: string): ChannelCanvasSourceSummaryGroup['kind'] => {
  if (sourceRef.startsWith('message:') || sourceRef.startsWith('channel-message:')) {
    return 'message';
  }
  if (sourceRef.startsWith('canvas:') || sourceRef.startsWith('canvas-block:')) {
    return 'document';
  }
  if (sourceRef.startsWith('list:') || sourceRef.startsWith('list-item:')) {
    return 'list';
  }
  if (
    sourceRef.startsWith('agenthub:') ||
    sourceRef.startsWith('agent-run:') ||
    sourceRef.startsWith('agent-draft:') ||
    sourceRef.startsWith('agent:')
  ) {
    return 'agent';
  }
  if (sourceRef.startsWith('channel:')) {
    return 'channel';
  }
  if (sourceRef.startsWith('knowledge:') || sourceRef.startsWith('ontology:') || sourceRef.startsWith('ontocore:')) {
    return 'knowledge';
  }
  if (
    sourceRef.startsWith('external-scan-digest:') ||
    sourceRef.startsWith('external:') ||
    sourceRef.startsWith('file:') ||
    sourceRef.startsWith('url:')
  ) {
    return 'external';
  }
  return 'other';
};

export function buildChannelCanvasSourceSummary({
  blocks,
  blockTitleLimit = 3,
  sourceContextLabelLimit = 3,
}: {
  blocks: ChannelCanvasBlock[];
  blockTitleLimit?: number;
  sourceContextLabelLimit?: number;
}): ChannelCanvasSourceSummary {
  const seenRefs = new Set<string>();
  const groupsByKind = new Map<
    ChannelCanvasSourceSummaryGroup['kind'],
    { blockIds: Set<string>; blockTitles: Set<string>; count: number }
  >();
  const refBlocksByRef = new Map<string, { blockIds: Set<string>; kind: ChannelCanvasSourceSummaryGroup['kind'] }>();
  let sourcedBlockCount = 0;
  const unsourcedBlockIds: string[] = [];
  const unsourcedBlockTitles: string[] = [];

  for (const block of blocks) {
    const blockTitle = normalizeBlockTitle(block.title);
    if (!block.sourceRefs.some((sourceRef) => sourceRef.trim().length > 0)) {
      unsourcedBlockIds.push(block.id);
      unsourcedBlockTitles.push(blockTitle);
      continue;
    }

    sourcedBlockCount += 1;

    for (const sourceRef of block.sourceRefs) {
      const normalizedRef = sourceRef.trim();
      if (!normalizedRef) {
        continue;
      }

      const kind = getSourceGroupKind(normalizedRef);
      const refBlocks = refBlocksByRef.get(normalizedRef) ?? {
        blockIds: new Set<string>(),
        kind,
      };
      refBlocks.blockIds.add(block.id);
      refBlocksByRef.set(normalizedRef, refBlocks);
      const group = groupsByKind.get(kind) ?? {
        blockIds: new Set<string>(),
        blockTitles: new Set<string>(),
        count: 0,
      };
      group.blockIds.add(block.id);
      group.blockTitles.add(blockTitle);
      if (!seenRefs.has(normalizedRef)) {
        seenRefs.add(normalizedRef);
        group.count += 1;
      }
      groupsByKind.set(kind, group);
    }
  }

  const groups = sourceGroupOrder.flatMap((kind) => {
      const group = groupsByKind.get(kind);
      if (!group) {
        return [];
      }

      return [
        {
          blockIds: Array.from(group.blockIds).slice(0, blockTitleLimit),
          blockCount: group.blockIds.size,
          blockOverflowCount: Math.max(group.blockIds.size - blockTitleLimit, 0),
          blockTitles: Array.from(group.blockTitles).slice(0, blockTitleLimit),
          count: group.count,
          kind,
          label: sourceGroupLabelByKind[kind],
        },
      ];
    });
  const sourceContextKinds = new Set(groups.map((group) => group.kind));
  const multiBlockSourceGroups = groups.filter((group) => group.blockCount > 1);
  const reusedSourceContextKinds = new Set<ChannelCanvasSourceSummaryGroup['kind']>();
  let reusedSourceRefCount = 0;

  for (const refBlocks of refBlocksByRef.values()) {
    if (refBlocks.blockIds.size <= 1) {
      continue;
    }

    reusedSourceRefCount += 1;
    reusedSourceContextKinds.add(refBlocks.kind);
  }
  const reusedSourceContextLabels = sourceGroupOrder
    .filter((kind) => reusedSourceContextKinds.has(kind))
    .map((kind) => sourceGroupLabelByKind[kind]);

  return {
    blockCount: blocks.length,
    groups,
    hasAgentSourceContext: sourceContextKinds.has('agent'),
    hasExternalSourceContext: sourceContextKinds.has('external'),
    hasKnowledgeSourceContext: sourceContextKinds.has('knowledge'),
    multiBlockSourceContextCount: multiBlockSourceGroups.length,
    multiBlockSourceContextLabels: multiBlockSourceGroups.map((group) => group.label).slice(0, sourceContextLabelLimit),
    multiBlockSourceContextOverflowCount: Math.max(multiBlockSourceGroups.length - sourceContextLabelLimit, 0),
    reusedSourceContextLabels: reusedSourceContextLabels.slice(0, sourceContextLabelLimit),
    reusedSourceContextOverflowCount: Math.max(reusedSourceContextLabels.length - sourceContextLabelLimit, 0),
    reusedSourceRefCount,
    sourceContextCount: groups.length,
    sourceContextLabels: groups.map((group) => group.label).slice(0, sourceContextLabelLimit),
    sourceContextOverflowCount: Math.max(groups.length - sourceContextLabelLimit, 0),
    sourceCoverageStatus:
      sourcedBlockCount === 0 ? 'empty' : unsourcedBlockIds.length === 0 && sourcedBlockCount === blocks.length ? 'complete' : 'partial',
    sourcedBlockCount,
    totalRefs: seenRefs.size,
    unsourcedBlockIds: unsourcedBlockIds.slice(0, blockTitleLimit),
    unsourcedBlockCount: unsourcedBlockTitles.length,
    unsourcedBlockOverflowCount: Math.max(unsourcedBlockIds.length - blockTitleLimit, 0),
    unsourcedBlockTitles: unsourcedBlockTitles.slice(0, blockTitleLimit),
  };
}
