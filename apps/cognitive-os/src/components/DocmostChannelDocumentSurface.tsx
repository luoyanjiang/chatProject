import { useMemo } from 'react';

import './DocmostChannelDocumentSurface.css';

/**
 * SignalHub × Docmost 融合 · DF-B / DFP-4。
 *
 * 频道「文档」页的 Docmost 版：保留 SignalHub 的聊天/频道外壳不动，只把文档正文
 * 换成嵌入的 **真** Docmost 协同编辑器（Yjs/TipTap，经 iframe 指向 Docmost 的
 * 无壳 /embed/channel 路由）。
 *
 * 产品化（DFP）：SignalHub 只传自己的 channelId —— **不**再管理/映射 Docmost pageId。
 * iframe 内（Docmost 源）自动 find-or-create 该频道对应的页面并持久化映射（DFP-1），
 * 鉴权走同站 cookie；跨站部署时可注入短时 embed token（DFP-2）由 iframe 换 cookie。
 * 由 feature flag 控制（localStorage signalhub.docmostDocs==='1' 或 VITE_DOCMOST_DOCS）。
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

/**
 * 跨站部署时的 embed token（可选）：由 SignalHub 后端/SSO 预先向 Docmost 换取，
 * 注入到 localStorage（signalhub.docmostEmbedToken）。同站部署留空即可（cookie 直接生效）。
 */
function resolveEmbedToken(): string | null {
  try {
    return localStorage.getItem('signalhub.docmostEmbedToken');
  } catch {
    return null;
  }
}

export interface DocmostChannelDocumentSurfaceProps {
  channelId: string;
  channelName: string;
}

export function DocmostChannelDocumentSurface({
  channelId,
  channelName,
}: DocmostChannelDocumentSurfaceProps) {
  const src = useMemo(() => {
    const params = new URLSearchParams({ name: channelName });
    const token = resolveEmbedToken();
    if (token) params.set('token', token);
    return `${EMBED_ORIGIN}/embed/channel/${encodeURIComponent(channelId)}?${params.toString()}`;
  }, [channelId, channelName]);

  return (
    <section aria-label="频道文档（Docmost）" className="docmost-doc-surface">
      <header className="docmost-doc-surface-bar">
        <span className="docmost-doc-surface-title">
          {channelName} · 文档
          <span className="docmost-doc-surface-badge">Docmost 协同编辑器</span>
        </span>
        <a className="docmost-doc-surface-open" href={src} rel="noreferrer" target="_blank">
          在新窗口打开 ↗
        </a>
      </header>
      <iframe
        className="docmost-doc-frame"
        src={src}
        title={`${channelName} · Docmost 文档`}
        allow="clipboard-read; clipboard-write"
      />
    </section>
  );
}
