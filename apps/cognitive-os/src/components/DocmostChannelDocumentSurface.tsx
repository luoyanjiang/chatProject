import { useEffect, useMemo, useRef, useState } from 'react';

import './DocmostChannelDocumentSurface.css';

/**
 * SignalHub × Docmost 融合 · DF-B / DFP-4 / DFC。
 *
 * 频道「文档」页的 Docmost 版：保留 SignalHub 的聊天/频道外壳，文档正文换成嵌入的
 * 真 Docmost 协同编辑器（iframe → 无壳 /embed/channel 路由）。
 *
 * DFC「一个不丢」：
 * - 评论：用 Docmost 原生行内评论（在 embed 侧的评论面板里，见 EmbedAside）——比
 *   原来的块级评论更细。
 * - 大纲：**重接到 SignalHub 侧**。embed 内的桥（EmbedBridge）postMessage 上报
 *   Docmost 文档的小节结构，这里渲染 SignalHub 侧大纲栏；点击回发 scrollTo 让
 *   iframe 定位——即原「大纲/定位到区块」的跨 iframe 版。
 * - 同一 `docmost:doc` 桥消息（小节 + 全文）就是 SignalHub 各「特有」rails
 *   （AI 主理/证据/BRD 就绪/讨论上下文…）的数据源：把小节合成 ChannelCanvasBlock[]
 *   即可原样喂给现有 rails（分阶段接入；flag 关闭时原生 SignalHub 文档全功能不变，
 *   所以任何时候都不丢功能）。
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

function resolveEmbedToken(): string | null {
  try {
    return localStorage.getItem('signalhub.docmostEmbedToken');
  } catch {
    return null;
  }
}

interface DocmostSection {
  id: string;
  title: string;
  level: number;
  text: string;
}

export interface DocmostChannelDocumentSurfaceProps {
  channelId: string;
  channelName: string;
}

export function DocmostChannelDocumentSurface({
  channelId,
  channelName,
}: DocmostChannelDocumentSurfaceProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [sections, setSections] = useState<DocmostSection[]>([]);
  const [showOutline, setShowOutline] = useState(true);

  const src = useMemo(() => {
    const params = new URLSearchParams({ name: channelName });
    const token = resolveEmbedToken();
    if (token) params.set('token', token);
    return `${EMBED_ORIGIN}/embed/channel/${encodeURIComponent(channelId)}?${params.toString()}`;
  }, [channelId, channelName]);

  // 桥：接收 Docmost 文档结构（小节 + 全文）。这既驱动大纲，也是「特有」rails 的
  // 数据源（后续把 sections 合成 ChannelCanvasBlock[] 喂给现有 rails）。
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== EMBED_ORIGIN) return;
      const data = e.data;
      if (data && data.type === 'docmost:doc' && Array.isArray(data.sections)) {
        setSections(data.sections as DocmostSection[]);
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // 换频道时清空上一篇的大纲，避免串味。
  useEffect(() => {
    setSections([]);
  }, [channelId]);

  function scrollTo(id: string) {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'docmost:scrollTo', id },
      EMBED_ORIGIN,
    );
  }

  return (
    <section aria-label="频道文档（Docmost）" className="docmost-doc-surface">
      <header className="docmost-doc-surface-bar">
        <span className="docmost-doc-surface-title">
          {channelName} · 文档
          <span className="docmost-doc-surface-badge">Docmost 协同编辑器</span>
        </span>
        <span className="docmost-doc-surface-actions">
          <button
            className={`docmost-doc-outline-toggle${showOutline ? ' is-on' : ''}`}
            onClick={() => setShowOutline((v) => !v)}
            type="button"
            title="大纲（来自 Docmost 文档结构）"
          >
            大纲{sections.length ? ` · ${sections.length}` : ''}
          </button>
          <a className="docmost-doc-surface-open" href={src} rel="noreferrer" target="_blank">
            在新窗口打开 ↗
          </a>
        </span>
      </header>
      <div className="docmost-doc-body">
        {showOutline ? (
          <nav aria-label="文档大纲" className="docmost-doc-outline">
            {sections.length === 0 ? (
              <p className="docmost-doc-outline-empty">
                文档暂无标题小节。<br />在正文用「## 标题」即可生成大纲。
              </p>
            ) : (
              <ul>
                {sections.map((s) => (
                  <li
                    key={s.id}
                    className={`docmost-doc-outline-item level-${Math.min(s.level, 4)}`}
                  >
                    <button onClick={() => scrollTo(s.id)} type="button" title={s.title}>
                      {s.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>
        ) : null}
        <iframe
          ref={iframeRef}
          className="docmost-doc-frame"
          src={src}
          title={`${channelName} · Docmost 文档`}
          allow="clipboard-read; clipboard-write"
        />
      </div>
    </section>
  );
}
