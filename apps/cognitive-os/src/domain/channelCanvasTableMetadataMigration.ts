import {
  parseChannelCanvasTableMetadata,
  stripChannelCanvasTableMetadata,
} from '../components/channelCanvasTableModel';
import type { ChannelCanvasBlock } from './types';

/**
 * 历史版本（cognitive-os.snapshot.v8 及更早）把表格样式 meta（列宽 / 合并 / 高亮 / 对齐等）
 * 序列化进 note 块 body 尾部的 `cognitive-os-table-meta` HTML 注释。本模块负责在快照 normalize /
 * 后端水合时对 table note 块做一次性迁移：抽出注释里的 meta 写入结构化 `block.tableMetadata` 字段，
 * 并把注释从 body 剥离。除迁移读取外，任何运行时代码都不应再往 body 藏样式注释。
 */

/**
 * 给 v8 及更早快照里的 table note 块把 body 注释里的样式 meta 迁到 `block.tableMetadata` 字段，
 * 同时剥掉 body 尾注释。幂等：非 table note 块、已带 `tableMetadata` 字段、或无遗留注释可迁的块
 * 原样返回同一引用（无样式的普通表格不落字段，视为缺省无样式）。
 */
export function migrateChannelCanvasBlockTableMetadata(block: ChannelCanvasBlock): ChannelCanvasBlock {
  if (block.kind !== 'note' || block.noteFormat !== 'table' || block.tableMetadata !== undefined) {
    return block;
  }

  const strippedBody = stripChannelCanvasTableMetadata(block.body);
  const metadata = parseChannelCanvasTableMetadata(block.body);
  const hasMetadata = Object.keys(metadata).length > 0;

  if (!hasMetadata && strippedBody === block.body) {
    return block;
  }

  return {
    ...block,
    body: strippedBody,
    ...(hasMetadata ? { tableMetadata: metadata } : {}),
  };
}
