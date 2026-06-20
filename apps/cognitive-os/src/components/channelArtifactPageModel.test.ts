import { describe, expect, it } from 'vitest';
import {
  buildChannelArtifactPageHash,
  parseChannelArtifactPageHash,
} from './channelArtifactPageModel';

describe('channelArtifactPageModel', () => {
  it('round-trips canvas artifact hashes with optional block focus', () => {
    const hash = buildChannelArtifactPageHash({
      artifactId: 'canvas-channel-sales-idea_validation',
      blockId: 'canvas-block-canvas-channel-sales-idea_validation-1',
      channelId: 'channel-sales',
      kind: 'canvas',
    });

    expect(parseChannelArtifactPageHash(hash)).toEqual({
      artifactId: 'canvas-channel-sales-idea_validation',
      blockId: 'canvas-block-canvas-channel-sales-idea_validation-1',
      channelId: 'channel-sales',
      kind: 'canvas',
      tab: 'canvas',
    });
  });

  it('ignores block focus on list artifact hashes', () => {
    const hash = buildChannelArtifactPageHash({
      artifactId: 'list-sales-decisions',
      blockId: 'canvas-block-ignored',
      channelId: 'channel-sales',
      kind: 'list',
    });

    expect(parseChannelArtifactPageHash(hash)).toEqual({
      artifactId: 'list-sales-decisions',
      blockId: undefined,
      channelId: 'channel-sales',
      kind: 'list',
      tab: 'lists',
    });
  });
});
