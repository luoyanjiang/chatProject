import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import { buildChannelArtifactPageHash, buildChannelArtifactPageUrl } from './channelArtifactPageModel';
import {
  buildChannelMessageBlockLinkPreviews,
  extractChannelArtifactHashesFromMessageContent,
} from './channelMessageArtifactPreviewModel';

const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
const salesChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales') ?? snapshot.channels[0];
const salesCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === salesChannel.id);
const salesBlock = snapshot.channelCanvasBlocks.find(
  (block) => block.canvasId === salesCanvas?.id && block.title === '验证假设',
);

if (!salesCanvas || !salesBlock) {
  throw new Error('Expected channel canvas preview fixtures.');
}

describe('channelMessageArtifactPreviewModel', () => {
  it('extracts artifact hashes from plain text, URLs, and rich text hrefs', () => {
    const hash = buildChannelArtifactPageHash({
      artifactId: salesCanvas.id,
      blockId: salesBlock.id,
      channelId: salesChannel.id,
      kind: 'canvas',
    });
    const fullUrl = buildChannelArtifactPageUrl({
      artifactId: salesCanvas.id,
      blockId: salesBlock.id,
      channelId: salesChannel.id,
      kind: 'canvas',
    });
    const richTextHref = fullUrl.replace(/&/g, '&amp;');

    expect(extractChannelArtifactHashesFromMessageContent(`请看 ${hash}。`)).toEqual([hash]);
    expect(extractChannelArtifactHashesFromMessageContent(`请看 ${fullUrl}`)).toEqual([hash]);
    expect(extractChannelArtifactHashesFromMessageContent(`<a href="${richTextHref}">块链接</a>`)).toEqual([hash]);
  });

  it('builds compact previews only for resolvable current-channel canvas blocks', () => {
    const blockHash = buildChannelArtifactPageHash({
      artifactId: salesCanvas.id,
      blockId: salesBlock.id,
      channelId: salesChannel.id,
      kind: 'canvas',
    });
    const listHash = buildChannelArtifactPageHash({
      artifactId: 'list-sales-decisions',
      blockId: salesBlock.id,
      channelId: salesChannel.id,
      kind: 'list',
    });
    const foreignChannelHash = buildChannelArtifactPageHash({
      artifactId: salesCanvas.id,
      blockId: salesBlock.id,
      channelId: 'channel-ops',
      kind: 'canvas',
    });

    const previews = buildChannelMessageBlockLinkPreviews({
      blocks: snapshot.channelCanvasBlocks,
      canvases: snapshot.channelCanvases,
      channel: salesChannel,
      content: `${blockHash} ${listHash} ${foreignChannelHash}`,
    });

    expect(previews).toHaveLength(1);
    expect(previews[0]).toMatchObject({
      blockId: salesBlock.id,
      blockTitle: '验证假设',
      canvasId: salesCanvas.id,
      canvasTitle: 'Idea 验证文档',
      channelId: salesChannel.id,
      channelName: salesChannel.name,
      hash: blockHash,
    });
    expect(previews[0].blockExcerpt).toContain('明确待验证假设、目标用户、关键证据和退出标准');
  });
});
