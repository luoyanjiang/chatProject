import type { ChannelPinnedItem } from './types';

export interface BuildChannelPinnedItemInput {
  channelId: string;
  sourceRef: string;
  label: string;
  kind: ChannelPinnedItem['kind'];
  pinnedBy: string;
  pinnedAt: string;
}

const compactSourceRef = (sourceRef: string) =>
  sourceRef
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const stableSourceRefHash = (sourceRef: string) => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < sourceRef.length; index += 1) {
    hash ^= sourceRef.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(36).padStart(7, '0');
};

export function buildChannelPinnedItem(input: BuildChannelPinnedItemInput): ChannelPinnedItem {
  const readableSourceRef = compactSourceRef(input.sourceRef) || 'source';

  return {
    id: `pin-${input.channelId}-${readableSourceRef}-${stableSourceRefHash(input.sourceRef)}`,
    channelId: input.channelId,
    sourceRef: input.sourceRef,
    label: input.label,
    kind: input.kind,
    pinnedBy: input.pinnedBy,
    pinnedAt: input.pinnedAt,
  };
}

export function upsertChannelPinnedItem(items: ChannelPinnedItem[], item: ChannelPinnedItem): ChannelPinnedItem[] {
  const existingIndex = items.findIndex(
    (candidate) => candidate.channelId === item.channelId && candidate.sourceRef === item.sourceRef,
  );

  if (existingIndex === -1) {
    return [...items, item];
  }

  return items.map((candidate, index) => (index === existingIndex ? item : candidate));
}
