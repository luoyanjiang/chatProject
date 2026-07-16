import { useEffect, useMemo, useRef, useState } from 'react';

import {
  buildDefaultProjectBrdDocument,
  fixedProjectBrdSections,
  resolveBrdSectionKeyForBlockTitle,
  reviewProjectBrdReadiness,
  type ProjectBrdReadinessReview,
  type ProjectBrdSectionKey,
} from '../domain/projectChannelGovernance';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
} from '../domain/types';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import { ChannelCanvasOntoCoreEntityBadge } from './ChannelCanvasOntoCoreEntityBadge';
import { buildDocmostMigrationHtml } from '../domain/docmostCanvasMigration';
import { flattenDocTree, visibleDocs, type DocDirEntry } from '../domain/docmostDocDirectory';
import './DocmostChannelDocumentSurface.css';

/** DFC 提交请求形状（与 ChannelCanvasSurface 的 onSubmitProjectInitiation 对齐）。 */
export interface DocmostInitiationSubmission {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
  readiness: ProjectBrdReadinessReview;
}

/**
 * SignalHub × Docmost 融合 · DF-B / DFP-4 / DFC。
 *
 * 频道「文档」页的 Docmost 版：保留 SignalHub 的聊天/频道外壳，文档正文换成嵌入的
 * 真 Docmost 协同编辑器（iframe → 无壳 /embed/channel 路由）。
 *
 * DFC「一个不丢」：
 * - 评论：用 Docmost 原生行内评论（在 embed 侧的评论面板里，见 EmbedAside）——比
 *   原来的块级评论更细。
 * - 文档目录：左栏是本频道的多级子文档树（根=主文档，可任意层级嵌套），经桥的
 *   `docmost:tree` 上报、`docmost:openPage`/`docmost:createDoc` 回发，切换/新建
 *   都落成真 Docmost 页面（见 domain/docmostDocDirectory）。
 * - 同一 `docmost:doc` 桥消息（小节 + 全文）是 SignalHub 各「特有」rails
 *   （AI 主理/证据/BRD 就绪/讨论上下文…）的数据源：把小节合成 ChannelCanvasBlock[]
 *   即可原样喂给现有 rails（分阶段接入；flag 关闭时原生 SignalHub 文档全功能不变，
 *   所以任何时候都不丢功能）。
 */
/**
 * Docmost 嵌入源在**运行时**解析,不再把绝对 IP 烤进构建(抗换 IP;VITE_ 是编译期变量,
 * 一旦 build 就写死,机器换 IP 后无法在配置中心/运行时修改)。优先级:
 *  1. 运行时覆盖 `window.__SIGNALHUB_DOCMOST__.origin` —— 部署侧 nginx 按 env 生成 /config.js 注入,
 *     用于 Docmost 部署在别处/换端口的场景,改它只需改 env + 重启 nginx,无需重新 build;
 *  2. **同机自动推导**:浏览器当前 host + Docmost 端口(默认 3100,可经运行时 `.port` 覆盖)。
 *     Docmost 与 SignalHub 同机发布 → 无论用哪个 IP 打开 SignalHub,嵌入都跟随同一 host,换 IP 不断;
 *  3. 编译期 `VITE_DOCMOST_EMBED_ORIGIN`(本地开发/历史构建的回退);
 *  4. 兜底 localhost。
 */
interface DocmostRuntimeConfig { origin?: string; port?: string; enabled?: boolean }
function docmostRuntimeConfig(): DocmostRuntimeConfig {
  return (globalThis as unknown as { __SIGNALHUB_DOCMOST__?: DocmostRuntimeConfig }).__SIGNALHUB_DOCMOST__ ?? {};
}

function resolveEmbedOrigin(): string {
  const cfg = docmostRuntimeConfig();
  if (cfg.origin?.trim()) return cfg.origin.trim();
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const port = cfg.port?.trim() || '3100';
    return `${window.location.protocol}//${window.location.hostname}:${port}`;
  }
  const built = (import.meta.env.VITE_DOCMOST_EMBED_ORIGIN as string | undefined)?.trim();
  return built || 'http://localhost:5199';
}

const EMBED_ORIGIN = resolveEmbedOrigin();

export function isDocmostDocsEnabled(): boolean {
  // 显式开关优先（localStorage 单浏览器）。
  try {
    const flag = localStorage.getItem('signalhub.docmostDocs');
    if (flag === '1') return true;
    if (flag === '0') return false;
  } catch {
    /* ignore */
  }
  // 部署侧运行时配置显式声明启用/停用（nginx 生成的 /config.js）——保持"显式开启"语义,
  // 不因自动推导而在没有 Docmost 的部署里误开空白 iframe。
  const cfg = docmostRuntimeConfig();
  if (typeof cfg.enabled === 'boolean') return cfg.enabled;
  if (import.meta.env.VITE_DOCMOST_DOCS === 'true') return true;
  if (import.meta.env.VITE_DOCMOST_DOCS === 'false') return false;
  // 缺省：配了运行时源或编译期源即视为启用；否则回退原生编辑器，绝不空白 iframe。
  if (cfg.origin?.trim()) return true;
  return Boolean((import.meta.env.VITE_DOCMOST_EMBED_ORIGIN as string | undefined)?.trim());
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

interface SourceRefHit {
  refs: string[];
  label: string | null;
  anchorText: string;
  sectionId: string | null;
}

interface DocEvidence {
  hits: SourceRefHit[];
  ontoCoreRids: string[];
  coverage: { totalSections: number; sourcedSections: number };
}

/** 反向链接：ref → 引用该 ref 的其他文档（C2 服务端索引，经桥查询上报）。 */
interface BacklinkItem {
  pageId: string;
  pageTitle: string | null;
  pageSlugId: string;
}
type BacklinksByRef = Record<string, BacklinkItem[]>;

/**
 * 文档目录：频道拥有一棵以「频道主文档」为根的 Docmost 页面树（根=主文档，其余为
 * 其子文档）。embed 侧把这棵树经桥上报（docmost:tree），这里渲染成真正的多文档目录
 * （不再只是当前单篇文档的标题大纲）。切换/新建经桥回发给 embed 落地。
 * DocDirEntry / flattenDocTree 抽到 domain/docmostDocDirectory（纯函数，带单测）。
 */
interface DocTree {
  rootPageId: string;
  activePageId: string;
  docs: DocDirEntry[];
}

/**
 * 从桥上报的 Docmost 小节合成 BRD 就绪度（用真域函数，不新造判定）。
 * 小节标题 → 立项固定块 key（robust 匹配），正文即该块内容。
 */
interface ReadinessResult {
  readiness: ProjectBrdReadinessReview;
  submission: DocmostInitiationSubmission;
  /** 固定块中当前正文为空的（供 AI 主理起草脚手架）。 */
  missing: { title: string; prompt: string }[];
}

function buildReadinessFromSections(
  sections: DocmostSection[],
  channelId: string,
  projectTitle: string,
): ReadinessResult {
  const sectionContent: Partial<Record<ProjectBrdSectionKey, string>> = {};
  for (const s of sections) {
    const key = resolveBrdSectionKeyForBlockTitle(s.title);
    if (!key) continue;
    const text = (s.text || '').trim();
    if (!text) continue;
    sectionContent[key] = sectionContent[key] ? `${sectionContent[key]}\n\n${text}` : text;
  }
  const nowIso = new Date().toISOString();
  const brd = buildDefaultProjectBrdDocument({
    channelId,
    createdAt: nowIso,
    projectTitle,
    sectionContent,
  });
  const readiness = reviewProjectBrdReadiness(brd);

  // Synthesize the shapes the submit handler reads (it only Picks
  // body/sourceRefs/title from blocks and channelId/createdAt/id/sourceRefs/
  // updatedAt from canvas — see handleSubmitProjectInitiationFromCanvas).
  const canvasId = `docmost:${channelId}`;
  const blocks = sections.map((s, i) => ({
    id: s.id,
    canvasId,
    channelId,
    kind: 'note',
    title: s.title,
    body: s.text,
    sourceRefs: [],
    linkedSignalIds: [],
    linkedIdeaIds: [],
    order: i,
  })) as unknown as ChannelCanvasBlock[];
  const canvas = {
    id: canvasId,
    channelId,
    title: projectTitle,
    purpose: '',
    status: 'draft',
    sourceRefs: [],
    createdBy: 'docmost',
    createdAt: nowIso,
    updatedBy: 'docmost',
    updatedAt: nowIso,
  } as unknown as ChannelCanvas;

  const missing = brd.sections
    .filter((s) => !s.content.trim())
    .map((s) => ({ title: s.title, prompt: s.prompt }));

  return { readiness, submission: { blocks, canvas, readiness }, missing };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** 文档内「问 AI 主理」的请求（来自 embed 桥）与回答（回发给 embed 插入文档）。 */
export interface DocAgentAskRequest {
  question: string;
  sectionTitle?: string;
  sectionText?: string;
}
export interface DocAgentAskResult {
  agentId: string;
  agentName: string;
  answer: string;
  fallback: boolean;
}

export interface DocmostChannelDocumentSurfaceProps {
  channelId: string;
  channelName: string;
  /** 项目型频道才显示立项就绪度（BRD）与提交入口。 */
  isProjectChannel?: boolean;
  projectTitle?: string;
  onSubmitInitiation?: (
    submission: DocmostInitiationSubmission,
  ) => { statusMessage: string; submitted: boolean } | undefined;
  /**
   * 文档内「问 AI 主理」：把 embed 里发起的提问路由到真实 AgentHub 主理 Agent
   * （app 层注入 base + actor，见 docAgentClient.askDocumentAgent）。未提供则该功能
   * 在文档内回报「未接入」。
   */
  onAskAgent?: (req: DocAgentAskRequest) => Promise<DocAgentAskResult>;
  /**
   * 文档内 OntoCore 引用（sourceRef 里的 ontocore:/ontology:）悬停/点击真解析为实体卡
   * （直连 OntoCore 数据面 + CBAC）。未提供则纯角标不解析，与 mock 模式一致优雅降级。
   */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
  /**
   * 该频道原有的 SignalHub 原生画布块。当 Docmost 文档还是空的、而原生画布有内容时，
   * 提供「迁移历史内容」把标题/正文 + 来源引用（转 sourceRef mark）搬进 Docmost，
   * 老文档的证据数据一个不丢。
   */
  legacyCanvasBlocks?: ChannelCanvasBlock[];
}

export function DocmostChannelDocumentSurface({
  channelId,
  channelName,
  isProjectChannel = false,
  projectTitle,
  onSubmitInitiation,
  onAskAgent,
  onResolveOntoCoreRefs,
  legacyCanvasBlocks,
}: DocmostChannelDocumentSurfaceProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [sections, setSections] = useState<DocmostSection[]>([]);
  const [access, setAccess] = useState<{
    spaceName?: string;
    spaceSlug?: string;
    canEdit: boolean;
  } | null>(null);
  const [showDirectory, setShowDirectory] = useState(true);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<DocEvidence | null>(null);
  const [migrated, setMigrated] = useState(false);
  const [backlinksByRef, setBacklinksByRef] = useState<BacklinksByRef>({});
  const [expandedRef, setExpandedRef] = useState<string | null>(null);
  // 立项就绪 / 证据覆盖 收进右上角 chip，点开才展开详情浮层（不再占两整行）。
  const [openPanel, setOpenPanel] = useState<'brd' | 'evidence' | null>(null);
  // 文档目录（多级子文档树）：来自 embed 的 docmost:tree。
  const [docTree, setDocTree] = useState<DocTree | null>(null);
  // 目录里被折叠（隐藏其子树）的文档 id 集合。
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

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
        if (data.access) setAccess(data.access);
        if (data.sourceCoverage) {
          setEvidence({
            hits: (data.sourceRefs as SourceRefHit[]) ?? [],
            ontoCoreRids: (data.ontoCoreRids as string[]) ?? [],
            coverage: data.sourceCoverage,
          });
        }
      }
      // C2 反向链接：桥查询到「本页各 ref 被哪些其他文档引用」后上报。
      if (data && data.type === 'docmost:backlinks' && data.map) {
        setBacklinksByRef(data.map as BacklinksByRef);
      }
      // 文档目录：embed 上报频道文档树（根 + 子文档）与当前活动文档。
      if (data && data.type === 'docmost:tree' && Array.isArray(data.docs) && data.rootPageId) {
        setDocTree({
          rootPageId: String(data.rootPageId),
          activePageId: String(data.activePageId ?? data.rootPageId),
          docs: data.docs as DocDirEntry[],
        });
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // 换频道时清空上一篇的大纲/权限，避免串味。
  useEffect(() => {
    setSections([]);
    setAccess(null);
    setEvidence(null);
    setMigrated(false);
    setBacklinksByRef({});
    setExpandedRef(null);
    setOpenPanel(null);
    setDocTree(null);
    setCollapsed(new Set());
  }, [channelId]);

  // C4 历史 canvas → marks 迁移：原生画布块转 Docmost HTML（来源 → sourceRef mark）。
  const migration = useMemo(
    () => (legacyCanvasBlocks ? buildDocmostMigrationHtml(legacyCanvasBlocks) : null),
    [legacyCanvasBlocks],
  );

  function migrateLegacyCanvas() {
    if (!migration || migration.blockCount === 0) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'docmost:insertContent', html: migration.html, mode: 'append' },
      EMBED_ORIGIN,
    );
    setMigrated(true);
    setSubmitMsg(
      `已迁移 ${migration.blockCount} 个历史块（${migration.sourcedBlockCount} 块带来源、共 ${migration.refCount} 处引用）到 Docmost 文档。`,
    );
  }

  // 文档内「问 AI 主理」：接 embed 桥的 agentRequest → 路由到真实 Agent（onAskAgent，
  // 不可用则回退）→ 把回答回发给 embed，由桥在文档内落地（agentRef + 证据 sourceRef）。
  useEffect(() => {
    async function onAgentMsg(e: MessageEvent) {
      if (e.origin !== EMBED_ORIGIN) return;
      const data = e.data;
      if (!data || data.type !== 'docmost:agentRequest' || !data.requestId) return;
      const post = (payload: Record<string, unknown>) =>
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'docmost:agentResult', requestId: data.requestId, ...payload },
          EMBED_ORIGIN,
        );
      if (!onAskAgent) {
        post({ ok: false, message: 'AI 主理未接入' });
        return;
      }
      try {
        const res = await onAskAgent({
          question: String(data.question ?? ''),
          sectionTitle: data.sectionTitle ? String(data.sectionTitle) : undefined,
          sectionText: data.sectionText ? String(data.sectionText) : undefined,
        });
        post({ ok: true, ...res });
      } catch (err) {
        post({ ok: false, message: err instanceof Error ? err.message : 'AI 主理调用失败' });
      }
    }
    window.addEventListener('message', onAgentMsg);
    return () => window.removeEventListener('message', onAgentMsg);
  }, [onAskAgent]);

  // 文档目录导航：切换到某篇文档（乐观置为活动，embed 会回发 docmost:tree 确认）。
  // 清掉上一篇的证据/反向链接，避免切换瞬间串味（新文档的 docmost:doc 会补上）。
  function openDoc(pageId: string) {
    if (pageId === activePageId) return;
    setDocTree((prev) => (prev ? { ...prev, activePageId: pageId } : prev));
    setSections([]);
    setEvidence(null);
    setBacklinksByRef({});
    setExpandedRef(null);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'docmost:openPage', pageId },
      EMBED_ORIGIN,
    );
  }

  // 折叠 / 展开某个文档的子树。
  function toggleCollapse(pageId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      return next;
    });
  }

  // 新建文档：不带 parentPageId 时挂在主文档下；带则挂在指定文档下（多级子文档）。
  // 命名后经桥让 embed 建页并切换过去；建在折叠节点下时先把它展开，新子文档才可见。
  function createDoc(parentPageId?: string) {
    const title = window.prompt(
      parentPageId ? '新建子文档标题' : '新建文档标题',
      '未命名文档',
    );
    if (title === null) return; // 取消
    if (parentPageId) {
      setCollapsed((prev) => {
        if (!prev.has(parentPageId)) return prev;
        const next = new Set(prev);
        next.delete(parentPageId);
        return next;
      });
    }
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'docmost:createDoc', title: title.trim() || '未命名文档', parentPageId },
      EMBED_ORIGIN,
    );
  }

  // 目录树扁平化（带层级 + hasChildren），再按折叠集裁掉被折叠祖先遮住的行。
  const flatDocs = useMemo(
    () => (docTree ? flattenDocTree(docTree.docs, docTree.rootPageId) : []),
    [docTree],
  );
  const visibleFlatDocs = useMemo(
    () => visibleDocs(flatDocs, collapsed),
    [flatDocs, collapsed],
  );
  const activePageId = docTree?.activePageId ?? null;
  const isRootActive = !docTree || docTree.activePageId === docTree.rootPageId;

  // 文档内去重后的 OntoCore 引用（ontocore:<rid>）+ 显示标签，喂给可解析角标。
  const ontoRefs = useMemo(() => {
    if (!evidence) return [] as { sourceRef: string; label: string | null }[];
    const seen = new Set<string>();
    const out: { sourceRef: string; label: string | null }[] = [];
    for (const hit of evidence.hits) {
      for (const ref of hit.refs) {
        if (ref.startsWith('ontocore:') && !seen.has(ref)) {
          seen.add(ref);
          out.push({ sourceRef: ref, label: hit.label });
        }
      }
    }
    return out;
  }, [evidence]);

  // C2 反向链接汇总：本页多少处引用被其他文档共享、涉及多少篇文档。
  const backlinkSummary = useMemo(() => {
    const pages = new Set<string>();
    let refCount = 0;
    for (const items of Object.values(backlinksByRef)) {
      if (items.length > 0) {
        refCount += 1;
        items.forEach((it) => pages.add(it.pageId));
      }
    }
    return { refCount, pageCount: pages.size };
  }, [backlinksByRef]);

  // BRD 立项就绪度（特有功能之一）：从桥小节用真域函数算，喂给 UI + 提交。
  const brd = useMemo(
    () =>
      isProjectChannel
        ? buildReadinessFromSections(sections, channelId, projectTitle || channelName)
        : null,
    [isProjectChannel, sections, channelId, projectTitle, channelName],
  );

  function submitInitiation() {
    if (!brd || !onSubmitInitiation) return;
    const result = onSubmitInitiation(brd.submission);
    if (result) setSubmitMsg(result.statusMessage);
  }

  // AI 主理（起草缺失固定块）：把缺失块的标题 + 官方提示作为脚手架写进 Docmost
  // 文档（经桥 insertContent）。确定性脚手架，不伪造内容——配 LLM 时可在此增强
  // （与 M7「复用 OpenAI + 确定性回退」同款）。写入后桥回报新小节，就绪度自动重算。
  function draftMissingSections() {
    if (!brd || brd.missing.length === 0) return;
    const html = brd.missing
      .map(
        (s) =>
          `<h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.prompt)}</p>`,
      )
      .join('');
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'docmost:insertContent', html, mode: 'append' },
      EMBED_ORIGIN,
    );
    setSubmitMsg(`已把 ${brd.missing.length} 个缺失固定块的脚手架写入文档，请补充具体内容。`);
  }

  return (
    <section aria-label="频道文档（Docmost）" className="docmost-doc-surface">
      <header className="docmost-doc-surface-bar">
        <span className="docmost-doc-surface-title">
          {channelName} · 文档
          <span className="docmost-doc-surface-badge">Docmost 协同编辑器</span>
        </span>
        <span className="docmost-doc-surface-actions">
          {brd && isRootActive ? (
            <button
              className={`docmost-doc-chip status-${brd.readiness.status}${openPanel === 'brd' ? ' is-open' : ''}`}
              onClick={() => setOpenPanel((p) => (p === 'brd' ? null : 'brd'))}
              type="button"
              title="立项就绪度（点击展开详情与操作）"
            >
              {brd.readiness.status === 'ready' ? '✅' : brd.readiness.status === 'needs_revision' ? '⚠️' : '⛔'}{' '}
              立项 {brd.readiness.score}%
            </button>
          ) : isProjectChannel && docTree && !isRootActive ? (
            <button
              className="docmost-doc-chip"
              onClick={() => openDoc(docTree.rootPageId)}
              type="button"
              title="立项就绪度只针对频道主文档，点此回到主文档"
            >
              立项 · 主文档 →
            </button>
          ) : null}
          {evidence && evidence.hits.length > 0 ? (
            <button
              className={`docmost-doc-chip chip-evidence${openPanel === 'evidence' ? ' is-open' : ''}`}
              onClick={() => setOpenPanel((p) => (p === 'evidence' ? null : 'evidence'))}
              type="button"
              title="证据 / OntoCore 实体 / 反向链接（点击展开）"
            >
              证据 {evidence.coverage.sourcedSections}/{evidence.coverage.totalSections}
              {backlinkSummary.refCount > 0 ? ` · 🔗${backlinkSummary.refCount}` : ''}
            </button>
          ) : null}
          {access ? (
            <span
              className="docmost-doc-access"
              title={`访问由 Docmost 空间权限治理${access.spaceName ? `（空间：${access.spaceName}）` : ''}`}
            >
              {access.canEdit ? '🔓 可编辑' : '🔒 只读'}
              {access.spaceName ? ` · ${access.spaceName}` : ''}
            </span>
          ) : null}
          <button
            className={`docmost-doc-outline-toggle${showDirectory ? ' is-on' : ''}`}
            onClick={() => setShowDirectory((v) => !v)}
            type="button"
            title="文档目录（本频道多文档树）"
          >
            目录{docTree ? ` · ${docTree.docs.length}` : ''}
          </button>
          <a className="docmost-doc-surface-open" href={src} rel="noreferrer" target="_blank">
            在新窗口打开 ↗
          </a>
        </span>
      </header>
      {migration &&
      migration.blockCount > 0 &&
      sections.length === 0 &&
      !migrated &&
      isRootActive ? (
        <div className="docmost-doc-migrate" aria-label="迁移历史内容">
          <span className="docmost-doc-migrate-text">
            检测到该频道有 {migration.blockCount} 个 SignalHub 原生文档块
            {migration.refCount > 0 ? `（含 ${migration.refCount} 处来源引用）` : ''}
            ，当前 Docmost 文档为空。
          </span>
          <button
            className="docmost-doc-migrate-btn"
            onClick={migrateLegacyCanvas}
            type="button"
            title="把标题/正文 + 来源引用（转 sourceRef mark）迁移进 Docmost 文档"
          >
            迁移历史内容 →
          </button>
        </div>
      ) : null}
      {openPanel ? (
        <div
          className="docmost-doc-panel-backdrop"
          onClick={() => setOpenPanel(null)}
          aria-hidden
        />
      ) : null}
      {openPanel === 'brd' && brd ? (
        <div
          className={`docmost-doc-panel status-${brd.readiness.status}`}
          role="dialog"
          aria-label="立项就绪度"
        >
          <div className="docmost-doc-panel-head">
            <span className="docmost-doc-brd-score">立项就绪 {brd.readiness.score}%</span>
            <span className="docmost-doc-brd-status">
              {brd.readiness.status === 'ready'
                ? '✅ 可提交立项'
                : brd.readiness.status === 'needs_revision'
                  ? '⚠️ 建议完善'
                  : `⛔ 阻塞 · ${brd.readiness.findings.length} 项待补`}
            </span>
          </div>
          {brd.readiness.findings.length > 0 ? (
            <ul className="docmost-doc-brd-findings">
              {brd.readiness.findings.slice(0, 6).map((f) => (
                <li key={f.sectionKey + f.title} className={`sev-${f.severity}`} title={f.guidance}>
                  {f.title}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="docmost-doc-panel-actions">
            {brd.missing.length > 0 ? (
              <button
                className="docmost-doc-brd-draft"
                onClick={draftMissingSections}
                type="button"
                title="AI 主理：把缺失固定块的脚手架写进 Docmost 文档"
              >
                AI 起草缺失块（{brd.missing.length}）
              </button>
            ) : null}
            <button
              className="docmost-doc-brd-submit"
              disabled={!onSubmitInitiation}
              onClick={submitInitiation}
              type="button"
              title={
                brd.readiness.readyToSubmit
                  ? '提交到项目管理频道立项池'
                  : '未就绪也可提交，评审前建议先补齐固定块'
              }
            >
              提交立项 →
            </button>
          </div>
          {submitMsg ? <p className="docmost-doc-brd-msg">{submitMsg}</p> : null}
          <p className="docmost-doc-brd-hint">
            立项固定块（{fixedProjectBrdSections.length} 项）来自 Docmost 文档的标题小节，
            用真域判定逐块核对——与原生 SignalHub 立项口径一致。
          </p>
        </div>
      ) : null}
      {openPanel === 'evidence' && evidence && evidence.hits.length > 0 ? (
        <div className="docmost-doc-panel" role="dialog" aria-label="证据与实体">
          <div className="docmost-doc-panel-head">
            <span className="docmost-doc-evidence-cov">
              证据覆盖 {evidence.coverage.sourcedSections}/{evidence.coverage.totalSections} 小节 ·
              引用 {evidence.hits.length} 处
            </span>
          </div>
          {backlinkSummary.refCount > 0 ? (
            <p className="docmost-doc-backlink-summary">
              🔗 {backlinkSummary.refCount} 处被 {backlinkSummary.pageCount} 篇文档共享
            </p>
          ) : null}
          {ontoRefs.length > 0 ? (
            <span className="docmost-doc-evidence-onto">
              OntoCore 实体：
              {ontoRefs.slice(0, 8).map((o) => {
                const links = backlinksByRef[o.sourceRef] ?? [];
                return (
                  <span className="docmost-doc-onto-item" key={o.sourceRef}>
                    <ChannelCanvasOntoCoreEntityBadge
                      sourceRef={o.sourceRef}
                      label={o.label ?? undefined}
                      onResolveOntoCoreRefs={onResolveOntoCoreRefs}
                    />
                    {links.length > 0 ? (
                      <button
                        className={`docmost-doc-backlink-chip${expandedRef === o.sourceRef ? ' is-open' : ''}`}
                        onClick={() =>
                          setExpandedRef(expandedRef === o.sourceRef ? null : o.sourceRef)
                        }
                        type="button"
                        title={`被 ${links.length} 篇其他文档引用`}
                      >
                        🔗 {links.length}
                      </button>
                    ) : null}
                  </span>
                );
              })}
            </span>
          ) : null}
          {expandedRef && (backlinksByRef[expandedRef]?.length ?? 0) > 0 ? (
            <ul className="docmost-doc-backlink-list">
              {backlinksByRef[expandedRef].map((it) => (
                <li key={it.pageId}>
                  <a
                    href={`${EMBED_ORIGIN}/p/${it.pageSlugId}`}
                    rel="noreferrer"
                    target="_blank"
                    title="在新窗口打开该文档"
                  >
                    📄 {it.pageTitle || '未命名文档'}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="docmost-doc-evidence-hint">
            来源标注为文档内 sourceRef；OntoCore 实体角标可悬停/点击直连数据面解析（CBAC）；
            🔗 为跨文档反向链接。
          </span>
        </div>
      ) : null}
      <div className="docmost-doc-body">
        {showDirectory ? (
          <aside aria-label="文档目录" className="docmost-doc-sidebar">
            {/* 文档目录：本频道的多级子文档树（根=主文档，可任意层级嵌套）。 */}
            <div className="docmost-doc-dir">
              <div className="docmost-doc-dir-head">
                <span className="docmost-doc-dir-title">
                  文档目录{docTree ? ` · ${docTree.docs.length}` : ''}
                </span>
                <button
                  className="docmost-doc-dir-new"
                  onClick={() => createDoc()}
                  type="button"
                  title="在本频道下新建文档（作为主文档的子文档）"
                >
                  ＋ 新建
                </button>
              </div>
              {docTree ? (
                visibleFlatDocs.length > 0 ? (
                  <ul className="docmost-doc-dir-list">
                    {visibleFlatDocs.map((d) => (
                      <li
                        key={d.id}
                        className={`docmost-doc-dir-item${d.id === activePageId ? ' is-active' : ''}`}
                        style={{ paddingLeft: 4 + d.depth * 14 }}
                      >
                        {d.hasChildren ? (
                          <button
                            className="docmost-doc-dir-caret"
                            onClick={() => toggleCollapse(d.id)}
                            type="button"
                            title={collapsed.has(d.id) ? '展开子文档' : '折叠子文档'}
                            aria-label={collapsed.has(d.id) ? '展开' : '折叠'}
                          >
                            {collapsed.has(d.id) ? '▸' : '▾'}
                          </button>
                        ) : (
                          <span className="docmost-doc-dir-caret is-leaf" aria-hidden />
                        )}
                        <button
                          className="docmost-doc-dir-open"
                          onClick={() => openDoc(d.id)}
                          type="button"
                          title={d.title ?? '未命名文档'}
                        >
                          <span className="docmost-doc-dir-icon">{d.icon || '📄'}</span>
                          <span className="docmost-doc-dir-label">{d.title || '未命名文档'}</span>
                          {d.id === docTree.rootPageId ? (
                            <span className="docmost-doc-dir-root" title="频道主文档">
                              主
                            </span>
                          ) : null}
                        </button>
                        <button
                          className="docmost-doc-dir-add"
                          onClick={() => createDoc(d.id)}
                          type="button"
                          title="在此文档下新建子文档"
                          aria-label="新建子文档"
                        >
                          ＋
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="docmost-doc-dir-empty">暂无文档。</p>
                )
              ) : (
                <p className="docmost-doc-dir-empty">目录加载中…</p>
              )}
            </div>
          </aside>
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
