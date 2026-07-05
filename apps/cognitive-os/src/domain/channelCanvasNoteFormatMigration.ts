import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelCanvasNoteFormat,
  ChannelCanvasVersionBlockSnapshot,
} from './types';

/**
 * 历史版本（cognitive-os.snapshot.v7 及更早）的 note 块没有显式格式字段，
 * 待办 / 表格靠 body 正则嗅探识别。本模块负责在快照 normalize / 后端水合时
 * 做一次性嗅探并把结果 stamping 到 `block.noteFormat`。
 * 除迁移读取外，任何运行时代码都不应再嗅探 body。
 */

const legacyChannelCanvasTodoBodyPattern = /^\s*-\s*\[[ xX]\]/;
const legacyChannelCanvasTableBodyPattern = /\|[\s:-]*---[\s:-]*\|/;

/**
 * @deprecated 迁移专用：按旧版渲染分派的优先级（todo 先于 table）嗅探 note 块 body。
 * 运行时判定一律使用显式的 `block.noteFormat`。
 */
export const sniffLegacyChannelCanvasNoteFormat = (
  body: string,
): Extract<ChannelCanvasNoteFormat, 'table' | 'todo'> | undefined =>
  legacyChannelCanvasTodoBodyPattern.test(body)
    ? 'todo'
    : legacyChannelCanvasTableBodyPattern.test(body)
      ? 'table'
      : undefined;

/**
 * 给 v7 及更早快照里的 note 块补上显式 `noteFormat`。幂等：已带格式字段、
 * 非 note 块或嗅探不出待办 / 表格的块原样返回同一引用（缺省即 rich_text，不落字段）。
 */
export function stampChannelCanvasBlockNoteFormat(block: ChannelCanvasBlock): ChannelCanvasBlock {
  if (block.kind !== 'note' || block.noteFormat) {
    return block;
  }

  const sniffedNoteFormat = sniffLegacyChannelCanvasNoteFormat(block.body);
  return sniffedNoteFormat ? { ...block, noteFormat: sniffedNoteFormat } : block;
}

const stampChannelCanvasVersionBlockNoteFormat = (
  block: ChannelCanvasVersionBlockSnapshot,
): ChannelCanvasVersionBlockSnapshot => {
  if (block.kind !== 'note' || block.noteFormat) {
    return block;
  }

  const sniffedNoteFormat = sniffLegacyChannelCanvasNoteFormat(block.body);
  return sniffedNoteFormat ? { ...block, noteFormat: sniffedNoteFormat } : block;
};

/**
 * 给 canvas 版本快照里的块补上显式 `noteFormat`，保证恢复旧版本时待办 / 表格
 * 不退化成富文本。幂等：无需变更的 canvas 原样返回同一引用。
 */
export function stampChannelCanvasVersionSnapshotNoteFormats(canvas: ChannelCanvas): ChannelCanvas {
  if (!canvas.versionSnapshots || canvas.versionSnapshots.length === 0) {
    return canvas;
  }

  let hasStampedBlocks = false;
  const versionSnapshots = canvas.versionSnapshots.map((version) => {
    let hasStampedVersionBlocks = false;
    const blocks = version.blocks.map((block) => {
      const stampedBlock = stampChannelCanvasVersionBlockNoteFormat(block);
      if (stampedBlock !== block) {
        hasStampedVersionBlocks = true;
      }
      return stampedBlock;
    });

    if (!hasStampedVersionBlocks) {
      return version;
    }

    hasStampedBlocks = true;
    return { ...version, blocks };
  });

  return hasStampedBlocks ? { ...canvas, versionSnapshots } : canvas;
}
