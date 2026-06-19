import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { stripChannelCanvasHtmlToText } from './channelCanvasRichTextModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export type ChannelCanvasDocumentSearchResult = {
  blockCount: number;
  canvasId: string;
  matchLabel: string;
  pathLabel: string;
  title: string;
};

const normalizeSearchValue = (value: string) => value.trim().toLocaleLowerCase('zh-Hans-CN');

const getCanvasPathLabel = (canvas: ChannelCanvas) =>
  (canvas.directoryPath?.length ?? 0) > 0 ? (canvas.directoryPath ?? []).join(' / ') : '频道文档';

export const searchChannelCanvasDocuments = ({
  blocksByCanvasId,
  canvases,
  query,
}: {
  blocksByCanvasId: Map<string, ChannelCanvasBlock[]>;
  canvases: ChannelCanvas[];
  query: string;
}): ChannelCanvasDocumentSearchResult[] => {
  const normalizedQuery = normalizeSearchValue(query);
  if (!normalizedQuery) {
    return [];
  }

  return canvases
    .map((canvas) => {
      const title = formatChannelDocumentTitle(canvas.title);
      const pathLabel = getCanvasPathLabel(canvas);
      const blocks = blocksByCanvasId.get(canvas.id) ?? [];
      const matchedBlock = blocks
        .slice()
        .sort((first, second) => first.order - second.order)
        .find((block) => {
          const blockText = `${block.title} ${stripChannelCanvasHtmlToText(block.body)}`;
          return normalizeSearchValue(blockText).includes(normalizedQuery);
        });
      const matchesTitle = normalizeSearchValue(title).includes(normalizedQuery);
      const matchesPath = normalizeSearchValue(pathLabel).includes(normalizedQuery);

      if (!matchesTitle && !matchesPath && !matchedBlock) {
        return undefined;
      }

      return {
        blockCount: blocks.length,
        canvasId: canvas.id,
        matchLabel: matchedBlock?.title.trim() || (matchesTitle ? '标题匹配' : '目录匹配'),
        pathLabel,
        title,
      };
    })
    .filter((result): result is ChannelCanvasDocumentSearchResult => Boolean(result))
    .sort((first, second) => first.title.localeCompare(second.title, 'zh-Hans-CN'));
};
