import type { Channel, ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import {
  buildChannelArtifactPageHash,
  parseChannelArtifactPageHash,
} from './channelArtifactPageModel';
import { stripChannelMessageHtmlToText } from './channelMessageRichTextModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export interface ChannelMessageBlockLinkPreview {
  blockExcerpt: string;
  blockId: string;
  blockTitle: string;
  canvasId: string;
  canvasTitle: string;
  channelId: string;
  channelName: string;
  hash: string;
  id: string;
}

const artifactHashPattern = /(?:https?:\/\/[^\s"'<>]+)?#artifact=[^\s"'<>]+/g;
const trailingPunctuationPattern = /[),.;，。；）]+$/;

const decodeHtmlAttributeSeparators = (value: string) => value.replace(/&amp;/g, '&');

const normalizeArtifactHashCandidate = (candidate: string) => {
  const decodedCandidate = decodeHtmlAttributeSeparators(candidate).replace(trailingPunctuationPattern, '');
  const hashIndex = decodedCandidate.indexOf('#artifact=');
  return hashIndex >= 0 ? decodedCandidate.slice(hashIndex) : decodedCandidate;
};

export function extractChannelArtifactHashesFromMessageContent(content: string): string[] {
  const candidates = [
    content,
    stripChannelMessageHtmlToText(content),
  ].flatMap((source) => source.match(artifactHashPattern) ?? []);
  const hashes = candidates
    .map(normalizeArtifactHashCandidate)
    .filter((hash) => hash.startsWith('#artifact='));
  return Array.from(new Set(hashes));
}

const compactPreviewText = (value: string) => {
  const normalized = stripChannelMessageHtmlToText(value).replace(/\s+/g, ' ').trim();
  return normalized.length > 90 ? `${normalized.slice(0, 87)}...` : normalized;
};

export function buildChannelMessageBlockLinkPreviews({
  blocks,
  canvases,
  channel,
  content,
}: {
  blocks: ChannelCanvasBlock[];
  canvases: ChannelCanvas[];
  channel: Channel;
  content: string;
}): ChannelMessageBlockLinkPreview[] {
  const canvasById = new Map(canvases.map((canvas) => [canvas.id, canvas]));
  const blockById = new Map(blocks.map((block) => [block.id, block]));
  const previews = extractChannelArtifactHashesFromMessageContent(content).flatMap((hash) => {
    const request = parseChannelArtifactPageHash(hash);
    if (request?.kind !== 'canvas' || !request.blockId || request.channelId !== channel.id) {
      return [];
    }

    const canvas = canvasById.get(request.artifactId);
    const block = blockById.get(request.blockId);
    if (!canvas || !block || block.canvasId !== canvas.id) {
      return [];
    }

    return [
      {
        blockExcerpt: compactPreviewText(block.body),
        blockId: block.id,
        blockTitle: block.title || '未命名块',
        canvasId: canvas.id,
        canvasTitle: formatChannelDocumentTitle(canvas.title),
        channelId: channel.id,
        channelName: channel.name,
        hash: buildChannelArtifactPageHash({
          artifactId: canvas.id,
          blockId: block.id,
          channelId: channel.id,
          kind: 'canvas',
        }),
        id: `${canvas.id}:${block.id}`,
      },
    ];
  });

  return Array.from(new Map(previews.map((preview) => [preview.id, preview])).values());
}
