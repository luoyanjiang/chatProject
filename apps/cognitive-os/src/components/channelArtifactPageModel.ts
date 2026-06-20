import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';

export type ChannelArtifactPageKind = 'canvas' | 'list';

export interface ChannelArtifactPageRequest {
  artifactId: string;
  blockId?: string;
  channelId: string;
  kind: ChannelArtifactPageKind;
  tab: Extract<ChannelWorkspaceTabKey, 'canvas' | 'lists'>;
}

const channelArtifactHashPrefix = '#artifact=';

export function buildChannelArtifactPageHash({
  artifactId,
  blockId,
  channelId,
  kind,
}: {
  artifactId: string;
  blockId?: string;
  channelId: string;
  kind: ChannelArtifactPageKind;
}) {
  const params = new URLSearchParams();
  params.set('artifact', kind);
  params.set('channelId', channelId);
  params.set('artifactId', artifactId);
  params.set('tab', kind === 'canvas' ? 'canvas' : 'lists');
  if (blockId && kind === 'canvas') {
    params.set('blockId', blockId);
  }
  return `#${params.toString()}`;
}

export function buildChannelArtifactPageUrl(input: {
  artifactId: string;
  blockId?: string;
  channelId: string;
  kind: ChannelArtifactPageKind;
}) {
  const hash = buildChannelArtifactPageHash(input);

  if (typeof window === 'undefined') {
    return hash;
  }

  return `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
}

export function parseChannelArtifactPageHash(hash: string): ChannelArtifactPageRequest | undefined {
  if (!hash.startsWith(channelArtifactHashPrefix)) {
    return undefined;
  }

  const params = new URLSearchParams(hash.slice(1));
  const kind = params.get('artifact');
  const channelId = params.get('channelId');
  const artifactId = params.get('artifactId');
  const blockId = params.get('blockId') ?? undefined;
  const tab = params.get('tab');

  if (!channelId || !artifactId || (kind !== 'canvas' && kind !== 'list')) {
    return undefined;
  }

  if (tab !== 'canvas' && tab !== 'lists') {
    return undefined;
  }

  return {
    artifactId,
    blockId: kind === 'canvas' ? blockId : undefined,
    channelId,
    kind,
    tab,
  };
}
