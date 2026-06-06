import type { ChannelCanvasBlock, ChannelCanvasBlockKind } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';
import { stripChannelCanvasHtmlToText } from './channelCanvasRichTextModel';

export type ChannelCanvasVersionBlockSnapshot = Pick<ChannelCanvasBlock, 'body' | 'kind' | 'order' | 'title'>;

export type ChannelCanvasVersionSnapshot = {
  blocks: ChannelCanvasVersionBlockSnapshot[];
  createdAt: string;
  id: string;
  label: string;
  title: string;
};

export type ChannelCanvasVersionDiffTone = 'added' | 'deleted' | 'modified' | 'unchanged';

export type ChannelCanvasVersionDiffPart = {
  text: string;
  tone: ChannelCanvasVersionDiffTone;
};

export type ChannelCanvasVersionCompareBlock = {
  bodyParts: ChannelCanvasVersionDiffPart[];
  key: string;
  title: string;
};

export const channelCanvasVersionRefPrefix = 'canvas-version:';

const channelCanvasVersionBlockKinds = new Set<ChannelCanvasBlockKind>([
  'note',
  'image',
  'attachment',
  'evidence',
  'assumption',
  'decision',
  'experiment',
  'list_ref',
  'package_ref',
]);

export const serializeChannelCanvasVersionRef = (version: ChannelCanvasVersionSnapshot) =>
  `${channelCanvasVersionRefPrefix}${encodeURIComponent(JSON.stringify(version))}`;

const normalizeChannelCanvasVersionBlockKind = (kind: unknown): ChannelCanvasBlockKind =>
  typeof kind === 'string' && channelCanvasVersionBlockKinds.has(kind as ChannelCanvasBlockKind)
    ? (kind as ChannelCanvasBlockKind)
    : 'note';

export const parseChannelCanvasVersionRef = (ref: string): ChannelCanvasVersionSnapshot | undefined => {
  if (!ref.startsWith(channelCanvasVersionRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(ref.slice(channelCanvasVersionRefPrefix.length))) as Partial<ChannelCanvasVersionSnapshot>;
    if (!parsed.id || !parsed.label || !parsed.createdAt || !Array.isArray(parsed.blocks)) {
      return undefined;
    }

    const parsedBlocks = parsed.blocks as unknown[];

    return {
      blocks: parsedBlocks
        .filter(
          (block): block is Partial<ChannelCanvasVersionBlockSnapshot> =>
            typeof block === 'object' && block !== null,
        )
        .map((block, index) => ({
          body: typeof block.body === 'string' ? block.body : '',
          kind: normalizeChannelCanvasVersionBlockKind(block.kind),
          order: typeof block.order === 'number' ? block.order : index + 1,
          title: typeof block.title === 'string' ? block.title : '',
        })),
      createdAt: parsed.createdAt,
      id: parsed.id,
      label: parsed.label,
      title: typeof parsed.title === 'string' ? parsed.title : '未命名文档',
    };
  } catch {
    return undefined;
  }
};

export const getChannelCanvasVersions = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasVersionRef)
    .filter((version): version is ChannelCanvasVersionSnapshot => Boolean(version))
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt));

export const formatChannelCanvasVersionTime = (createdAt: string) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return createdAt;
  }

  return `${date.toLocaleDateString('zh-CN')} ${date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const tokenizeChannelCanvasVersionDiffText = (value: string) =>
  value.match(/[\u3400-\u9fff]+|[A-Za-z0-9_]+|\s+|[^\sA-Za-z0-9_\u3400-\u9fff]+/g) ?? [];

const appendChannelCanvasVersionDiffPart = (
  parts: ChannelCanvasVersionDiffPart[],
  tone: ChannelCanvasVersionDiffTone,
  text: string,
) => {
  if (!text) {
    return;
  }

  const lastPart = parts.at(-1);
  if (lastPart?.tone === tone) {
    lastPart.text += text;
    return;
  }

  parts.push({ text, tone });
};

export const createChannelCanvasVersionBodyDiffParts = (
  lowVersionText: string,
  highVersionText: string,
): { highParts: ChannelCanvasVersionDiffPart[]; lowParts: ChannelCanvasVersionDiffPart[] } => {
  const lowTokens = tokenizeChannelCanvasVersionDiffText(lowVersionText);
  const highTokens = tokenizeChannelCanvasVersionDiffText(highVersionText);
  const lcs = Array.from({ length: lowTokens.length + 1 }, () => Array<number>(highTokens.length + 1).fill(0));

  for (let lowIndex = lowTokens.length - 1; lowIndex >= 0; lowIndex -= 1) {
    for (let highIndex = highTokens.length - 1; highIndex >= 0; highIndex -= 1) {
      lcs[lowIndex][highIndex] =
        lowTokens[lowIndex] === highTokens[highIndex]
          ? lcs[lowIndex + 1][highIndex + 1] + 1
          : Math.max(lcs[lowIndex + 1][highIndex], lcs[lowIndex][highIndex + 1]);
    }
  }

  const operations: Array<{ text: string; type: 'add' | 'delete' | 'equal' }> = [];
  const appendOperation = (type: 'add' | 'delete' | 'equal', text: string) => {
    const lastOperation = operations.at(-1);
    if (lastOperation?.type === type) {
      lastOperation.text += text;
      return;
    }
    operations.push({ text, type });
  };

  let lowIndex = 0;
  let highIndex = 0;
  while (lowIndex < lowTokens.length || highIndex < highTokens.length) {
    if (lowIndex < lowTokens.length && highIndex < highTokens.length && lowTokens[lowIndex] === highTokens[highIndex]) {
      appendOperation('equal', lowTokens[lowIndex]);
      lowIndex += 1;
      highIndex += 1;
      continue;
    }

    if (
      highIndex >= highTokens.length ||
      (lowIndex < lowTokens.length && lcs[lowIndex + 1][highIndex] >= lcs[lowIndex][highIndex + 1])
    ) {
      appendOperation('delete', lowTokens[lowIndex]);
      lowIndex += 1;
      continue;
    }

    appendOperation('add', highTokens[highIndex]);
    highIndex += 1;
  }

  const lowParts: ChannelCanvasVersionDiffPart[] = [];
  const highParts: ChannelCanvasVersionDiffPart[] = [];
  const appendReplacementParts = (deletedText: string, addedText: string) => {
    const deletedTokens = tokenizeChannelCanvasVersionDiffText(deletedText);
    const addedTokens = tokenizeChannelCanvasVersionDiffText(addedText);
    const pairedTokenCount = Math.min(deletedTokens.length, addedTokens.length);
    const deletedReplacement = deletedTokens.slice(0, pairedTokenCount).join('');
    const addedReplacement = addedTokens.slice(0, pairedTokenCount).join('');
    const deletedRemainder = deletedTokens.slice(pairedTokenCount).join('');
    const addedRemainder = addedTokens.slice(pairedTokenCount).join('');

    appendChannelCanvasVersionDiffPart(lowParts, 'modified', deletedReplacement);
    appendChannelCanvasVersionDiffPart(highParts, 'modified', addedReplacement);
    appendChannelCanvasVersionDiffPart(lowParts, 'deleted', deletedRemainder);
    appendChannelCanvasVersionDiffPart(highParts, 'added', addedRemainder);
  };

  for (let operationIndex = 0; operationIndex < operations.length; operationIndex += 1) {
    const operation = operations[operationIndex];
    const nextOperation = operations[operationIndex + 1];
    if (operation.type === 'equal') {
      appendChannelCanvasVersionDiffPart(lowParts, 'unchanged', operation.text);
      appendChannelCanvasVersionDiffPart(highParts, 'unchanged', operation.text);
      continue;
    }

    if (operation.type === 'delete' && nextOperation?.type === 'add') {
      appendReplacementParts(operation.text, nextOperation.text);
      operationIndex += 1;
      continue;
    }

    if (operation.type === 'add' && nextOperation?.type === 'delete') {
      appendReplacementParts(nextOperation.text, operation.text);
      operationIndex += 1;
      continue;
    }

    if (operation.type === 'delete') {
      appendChannelCanvasVersionDiffPart(lowParts, 'deleted', operation.text);
      continue;
    }

    appendChannelCanvasVersionDiffPart(highParts, 'added', operation.text);
  }

  return { highParts, lowParts };
};

export const getChannelCanvasVersionCompareBlocks = (
  version: ChannelCanvasVersionSnapshot,
  otherVersion: ChannelCanvasVersionSnapshot,
  highVersionId: string,
) => {
  const isVersionHigh = version.id === highVersionId;
  const lowBlocks = isVersionHigh ? otherVersion.blocks : version.blocks;
  const highBlocks = isVersionHigh ? version.blocks : otherVersion.blocks;
  const maxBlockCount = Math.max(lowBlocks.length, highBlocks.length);
  const compareBlocks: ChannelCanvasVersionCompareBlock[] = [];

  for (let blockIndex = 0; blockIndex < maxBlockCount; blockIndex += 1) {
    const lowBlock = lowBlocks[blockIndex];
    const highBlock = highBlocks[blockIndex];
    const versionBlock = isVersionHigh ? highBlock : lowBlock;
    const fallbackBlock = highBlock ?? lowBlock;
    if (!versionBlock && !fallbackBlock) {
      continue;
    }

    const lowText = lowBlock ? stripChannelCanvasHtmlToText(lowBlock.body) : '';
    const highText = highBlock ? stripChannelCanvasHtmlToText(highBlock.body) : '';
    const { highParts, lowParts } = createChannelCanvasVersionBodyDiffParts(lowText, highText);
    const bodyParts = isVersionHigh ? highParts : lowParts;
    compareBlocks.push({
      bodyParts,
      key: `${version.id}-compare-block-${blockIndex}`,
      title: formatChannelDocumentTitle(versionBlock?.title ?? fallbackBlock?.title, '无标题块'),
    });
  }

  return compareBlocks;
};

export const getHigherChannelCanvasVersionId = (
  firstVersion: ChannelCanvasVersionSnapshot,
  secondVersion: ChannelCanvasVersionSnapshot,
) => (firstVersion.createdAt.localeCompare(secondVersion.createdAt) >= 0 ? firstVersion.id : secondVersion.id);
