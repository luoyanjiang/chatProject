import type { ChannelCanvasBlock } from './types';
import {
  isLegacyChannelCanvasHostedRef,
  stripLegacyChannelCanvasHostedRefsFromBlock,
} from './channelCanvasSourceRefMigration';

/**
 * 历史 SignalHub 原生画布 → Docmost 文档迁移（C4）。
 *
 * 把原生 ChannelCanvasBlock[]（标题 + 正文 + sourceRefs）转成 Docmost 可插入的 HTML：
 * 每块 => 标题小节 + 正文段落；块若带**真实**来源引用（剥离 v6 遗留托管引用后），
 * 末尾补一个 sourceRef mark 标注的「来源」行，这样迁移进 Docmost 后，证据 rail 依旧
 * 能统计到覆盖率与 OntoCore 实体——即「老文档已有的证据数据搬进新 mark，一个不丢」。
 *
 * 纯函数、无副作用；HTML 会被 embed 桥经 editor.insertContent 落进协同文档。
 */

export interface DocmostMigrationResult {
  html: string;
  blockCount: number;
  /** 带真实来源引用的块数。 */
  sourcedBlockCount: number;
  /** 去重后的来源引用总数。 */
  refCount: number;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function bodyToParagraphs(body: string): string {
  return body
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** 真实来源引用（剥离遗留托管引用、去重、非空）。 */
export function realSourceRefsOfBlock(block: ChannelCanvasBlock): string[] {
  const cleaned = stripLegacyChannelCanvasHostedRefsFromBlock(block);
  const refs = Array.isArray(cleaned.sourceRefs) ? cleaned.sourceRefs : [];
  return Array.from(
    new Set(
      refs
        .map((r) => (typeof r === 'string' ? r.trim() : ''))
        .filter((r) => r.length > 0 && !isLegacyChannelCanvasHostedRef(r)),
    ),
  );
}

/**
 * 构造迁移 HTML。sourceRefs 通过 sourceRef mark（data-source-refs）挂在「来源」span 上，
 * OntoCore 引用（ontocore:/ontology:）保留原样，进 Docmost 后由 C3 角标解析。
 */
export function buildDocmostMigrationHtml(
  blocks: ChannelCanvasBlock[],
): DocmostMigrationResult {
  const allRefs = new Set<string>();
  let sourcedBlockCount = 0;
  const parts: string[] = [];

  for (const block of blocks) {
    const title = (block.title ?? '').trim();
    const body = (block.body ?? '').trim();
    if (!title && !body) continue;

    if (title) parts.push(`<h2>${escapeHtml(title)}</h2>`);
    if (body) parts.push(bodyToParagraphs(body));

    const refs = realSourceRefsOfBlock(block);
    if (refs.length > 0) {
      sourcedBlockCount += 1;
      refs.forEach((r) => allRefs.add(r));
      const label = title ? `来源（${title}）` : '来源';
      parts.push(
        `<p><span data-source-refs="${escapeHtml(refs.join(','))}" data-source-label="${escapeHtml(label)}">来源：${escapeHtml(refs.join(' · '))}</span></p>`,
      );
    }
  }

  return {
    html: parts.join(''),
    blockCount: blocks.filter((b) => (b.title ?? '').trim() || (b.body ?? '').trim())
      .length,
    sourcedBlockCount,
    refCount: allRefs.size,
  };
}
