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

export function buildChannelPinnedItem(input: BuildChannelPinnedItemInput): ChannelPinnedItem {
  return {
    id: `pin-${input.channelId}-${compactSourceRef(input.sourceRef)}`,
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
