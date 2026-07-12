import { useMemo } from 'react';

import './DocmostChannelDocumentSurface.css';

/**
 * SignalHub × Docmost 融合 · DF-B。
 *
 * 频道「文档」页的 Docmost 版：保留 SignalHub 的聊天/频道外壳不动，只把文档正文
 * 换成嵌入的 **真** Docmost 协同编辑器（Yjs/TipTap，经 iframe 指向 Docmost 的
 * 无壳 /embed 路由）。鉴权复用同站 authToken cookie。
 *
 * 落地边界（诚实记录）：
 * - 频道 → Docmost pageId 的映射，spike 阶段用 localStorage（signalhub.docmostPageByChannel）
 *   或全局兜底页（signalhub.docmostDemoPage / VITE_DOCMOST_DEMO_PAGE）。
 *   「打开频道即自动在 Docmost 建页并回填映射」是切片之后的下一步（需服务端代建，
 *   避免前端跨源带凭据调用 Docmost API 被 CORS 挡）。
 * - 由 feature flag 控制（localStorage signalhub.docmostDocs==='1' 或 VITE_DOCMOST_DOCS）。
 */
const EMBED_ORIGIN =
  (import.meta.env.VITE_DOCMOST_EMBED_ORIGIN as string | undefined) ?? 'http://localhost:5199';

export function isDocmostDocsEnabled(): boolean {
  try {
    if (localStorage.getItem('signalhub.docmostDocs') === '1') return true;
  } catch {
    /* ignore */
  }
  return import.meta.env.VITE_DOCMOST_DOCS === 'true';
}

function resolveDocmostPageId(channelId: string): string | null {
  try {
    const raw = localStorage.getItem('signalhub.docmostPageByChannel');
    if (raw) {
      const map = JSON.parse(raw) as Record<string, string>;
      if (map && typeof map[channelId] === 'string') return map[channelId];
    }
    const demo = localStorage.getItem('signalhub.docmostDemoPage');
    if (demo) return demo;
  } catch {
    /* ignore */
  }
  return (import.meta.env.VITE_DOCMOST_DEMO_PAGE as string | undefined) ?? null;
}

export interface DocmostChannelDocumentSurfaceProps {
  channelId: string;
  channelName: string;
}

export function DocmostChannelDocumentSurface({
  channelId,
  channelName,
}: DocmostChannelDocumentSurfaceProps) {
  const pageId = useMemo(() => resolveDocmostPageId(channelId), [channelId]);
  const src = pageId ? `${EMBED_ORIGIN}/embed/p/${pageId}` : null;

  return (
    <section aria-label="频道文档（Docmost）" className="docmost-doc-surface">
      <header className="docmost-doc-surface-bar">
        <span className="docmost-doc-surface-title">
          {channelName} · 文档
          <span className="docmost-doc-surface-badge">Docmost 协同编辑器</span>
        </span>
        {src ? (
          <a className="docmost-doc-surface-open" href={src} rel="noreferrer" target="_blank">
            在新窗口打开 ↗
          </a>
        ) : null}
      </header>
      {src ? (
        <iframe
          className="docmost-doc-frame"
          src={src}
          title={`${channelName} · Docmost 文档`}
          // 允许协同编辑所需的能力；同站 cookie 随 iframe 一起发送。
          allow="clipboard-read; clipboard-write"
        />
      ) : (
        <div className="docmost-doc-surface-empty">
          <p>尚未为该频道关联 Docmost 文档页。</p>
          <p className="docmost-doc-surface-hint">
            设置 <code>localStorage.signalhub.docmostPageByChannel</code>（按频道映射 pageId）
            或 <code>signalhub.docmostDemoPage</code> 兜底页后即可嵌入。自动建页在切片之后接入。
          </p>
        </div>
      )}
    </section>
  );
}
