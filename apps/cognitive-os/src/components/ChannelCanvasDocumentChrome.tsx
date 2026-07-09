import type { ClipboardEvent, ReactNode } from 'react';
import { Link2, Plus } from 'lucide-react';
import type { ChannelCanvasBacklink } from '../domain/channelCanvasBacklinks';
import {
  defaultChannelCanvasDocumentWidthKey,
  getChannelCanvasDocumentWidthClassName,
  type ChannelCanvasDocumentWidthKey,
} from '../domain/channelCanvasDocumentWidthModel';
import type {
  ChannelCanvasSourceSummary,
  ChannelCanvasSourceSummaryGroup,
} from '../domain/channelCanvasSourceSummary';
import type { ChannelCanvas } from '../domain/types';
import { Badge } from './commonUi';
import { normalizeChannelDocumentTitle } from './channelWorkArtifactModel';

const channelCanvasPurposeLabel: Record<ChannelCanvas['purpose'], string> = {
  custom: '自定义文档',
  idea_validation: 'Idea 验证',
  opportunity_discovery: '机会发现',
  post_launch_review: '复盘学习',
  project_handoff: '立项交接',
};

export function ChannelCanvasDocumentHeader({
  blockCount,
  canvas,
  creatorLabel,
  lastEditorLabel,
  pathSegments,
  showPurpose = true,
  showUpdatedAt = true,
  title,
  useCanvasStatusTone = true,
  onChangeTitle,
}: {
  blockCount: number;
  canvas: ChannelCanvas;
  creatorLabel: string;
  lastEditorLabel: string;
  pathSegments: string[];
  showPurpose?: boolean;
  showUpdatedAt?: boolean;
  title: string;
  useCanvasStatusTone?: boolean;
  onChangeTitle: (title: string) => void;
}) {
  const saveTone = useCanvasStatusTone && canvas.status !== 'active' ? 'neutral' : 'positive';

  return (
    <header className="slack-canvas-document-header">
      <span className="slack-canvas-document-icon" aria-hidden="true">文</span>
      {showPurpose ? (
        <div className="slack-canvas-document-breadcrumb" aria-label="文档路径">
          {(pathSegments.length > 0 ? pathSegments : [channelCanvasPurposeLabel[canvas.purpose]]).map((segment, index) => (
            <span key={`${segment}-${index}`}>{segment}</span>
          ))}
        </div>
      ) : null}
      <h3 aria-label={title}>
        <input
          aria-label="文档标题"
          className="slack-canvas-title-input"
          onChange={(event) => onChangeTitle(event.target.value)}
          value={normalizeChannelDocumentTitle(canvas.title)}
        />
      </h3>
      <div className="slack-canvas-meta">
        <Badge tone={saveTone}>自动保存</Badge>
        <span>{blockCount} 个内容块</span>
        <span>创建人 {creatorLabel}</span>
        <span>最后修改 {lastEditorLabel}</span>
        {showUpdatedAt ? <span>更新于 {canvas.updatedAt.slice(0, 10)}</span> : null}
      </div>
    </header>
  );
}

export function ChannelCanvasDocumentArticle({
  backlinks,
  blockCount,
  canvas,
  creatorLabel,
  children,
  lastEditorLabel,
  pathSegments,
  sourceSummary,
  title,
  widthKey = defaultChannelCanvasDocumentWidthKey,
  onChangeTitle,
  onFocusSourceGroup,
  onFocusUnsourcedBlock,
  onOpenBacklink,
  onPaste,
}: {
  backlinks?: ChannelCanvasBacklink[];
  blockCount: number;
  canvas: ChannelCanvas;
  creatorLabel: string;
  children: ReactNode;
  lastEditorLabel: string;
  pathSegments: string[];
  sourceSummary?: ChannelCanvasSourceSummary;
  title: string;
  /** 内容列宽度（标准 820 / 超宽 1120）：分派 width-standard / width-wide。 */
  widthKey?: ChannelCanvasDocumentWidthKey;
  onChangeTitle: (title: string) => void;
  onFocusSourceGroup?: (group: ChannelCanvasSourceSummaryGroup) => void;
  onFocusUnsourcedBlock?: (blockId: string) => void;
  onOpenBacklink?: (backlink: ChannelCanvasBacklink) => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
}) {
  const sourceContextLabelPreview =
    sourceSummary && sourceSummary.sourceContextLabels.length > 0
      ? `${sourceSummary.sourceContextLabels.join('、')}${
          sourceSummary.sourceContextOverflowCount > 0 ? ` 等 ${sourceSummary.sourceContextOverflowCount} 类` : ''
        }`
      : null;
  const multiBlockSourceContextLabelPreview =
    sourceSummary && sourceSummary.multiBlockSourceContextLabels.length > 0
      ? `${sourceSummary.multiBlockSourceContextLabels.join('、')}${
          sourceSummary.multiBlockSourceContextOverflowCount > 0
            ? ` 等 ${sourceSummary.multiBlockSourceContextOverflowCount} 类`
            : ''
        }`
      : null;
  const reusedSourceContextLabelPreview =
    sourceSummary && sourceSummary.reusedSourceContextLabels.length > 0
      ? `${sourceSummary.reusedSourceContextLabels.join('、')}${
          sourceSummary.reusedSourceContextOverflowCount > 0 ? ` 等 ${sourceSummary.reusedSourceContextOverflowCount} 类` : ''
        }`
      : null;
  const renderSourceSummaryCard = (group: ChannelCanvasSourceSummaryGroup) => {
    const content = (
      <>
        <strong>{group.label}</strong>
        <span>{group.count} 个来源</span>
        {group.blockCount > 1 ? <small>跨 {group.blockCount} 个块</small> : null}
        <small>引用块：{group.blockTitles.join('、')}</small>
        {group.blockOverflowCount > 0 ? <small>另 {group.blockOverflowCount} 个块</small> : null}
      </>
    );

    if (onFocusSourceGroup && group.blockIds.length > 0) {
      return (
        <button
          className="slack-canvas-source-summary-card"
          key={group.kind}
          onClick={() => onFocusSourceGroup(group)}
          type="button"
        >
          {content}
        </button>
      );
    }

    return (
      <div className="slack-canvas-source-summary-card" key={group.kind}>
        {content}
      </div>
    );
  };
  const renderUnsourcedSummaryCard = () => {
    if (!sourceSummary || sourceSummary.unsourcedBlockCount <= 0) {
      return null;
    }

    const content = (
      <>
        <strong>待补来源</strong>
        <span>{sourceSummary.unsourcedBlockCount} 个块</span>
        <small>引用块：{sourceSummary.unsourcedBlockTitles.join('、')}</small>
        {sourceSummary.unsourcedBlockOverflowCount > 0 ? (
          <small>另 {sourceSummary.unsourcedBlockOverflowCount} 个块</small>
        ) : null}
      </>
    );
    const firstUnsourcedBlockId = sourceSummary.unsourcedBlockIds[0];

    if (onFocusUnsourcedBlock && firstUnsourcedBlockId) {
      return (
        <button
          className="slack-canvas-source-summary-card pending"
          onClick={() => onFocusUnsourcedBlock(firstUnsourcedBlockId)}
          type="button"
        >
          {content}
        </button>
      );
    }

    return <div className="slack-canvas-source-summary-card pending">{content}</div>;
  };

  return (
    <article
      className={`slack-canvas-document ${getChannelCanvasDocumentWidthClassName(widthKey)}`}
      aria-label={`${title} 文档`}
      onPaste={onPaste}
    >
      <ChannelCanvasDocumentHeader
        blockCount={blockCount}
        canvas={canvas}
        creatorLabel={creatorLabel}
        lastEditorLabel={lastEditorLabel}
        pathSegments={pathSegments}
        title={title}
        onChangeTitle={onChangeTitle}
      />

      {backlinks && backlinks.length > 0 ? (
        <section className="slack-canvas-backlinks" aria-label={`${title} 反向链接`}>
          <div className="slack-canvas-backlinks-heading">
            <span>
              <Link2 size={13} aria-hidden="true" />
              被引用 {backlinks.length}
            </span>
            <small>来自频道文档块</small>
          </div>
          <div className="slack-canvas-backlink-list">
            {backlinks.map((backlink) => (
              <button
                aria-label={`${backlink.canvasTitle} ${backlink.blockTitle}`}
                key={`${backlink.canvasId}:${backlink.blockId}`}
                onClick={() => onOpenBacklink?.(backlink)}
                type="button"
              >
                <strong>{backlink.canvasTitle}</strong>
                <span>{backlink.blockTitle}</span>
                <small>{backlink.bodyPreview}</small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {sourceSummary && sourceSummary.totalRefs > 0 ? (
        <details className="slack-canvas-source-summary" aria-label={`${title} 引用来源`}>
          <summary>
            <span>
              <Link2 size={13} aria-hidden="true" />
              引用来源 {sourceSummary.totalRefs}
            </span>
            <span className="slack-canvas-source-summary-meta">
              <small>上下文 {sourceSummary.sourceContextCount} 类</small>
              {sourceContextLabelPreview ? <small>{sourceContextLabelPreview}</small> : null}
              {multiBlockSourceContextLabelPreview ? <small>跨块：{multiBlockSourceContextLabelPreview}</small> : null}
              {sourceSummary.reusedSourceRefCount > 0 ? <small>复用来源 {sourceSummary.reusedSourceRefCount}</small> : null}
              {reusedSourceContextLabelPreview ? <small>复用：{reusedSourceContextLabelPreview}</small> : null}
              {sourceSummary.hasAgentSourceContext ? <small>含 Agent 输出</small> : null}
              {sourceSummary.hasExternalSourceContext ? <small>含外部来源</small> : null}
              {sourceSummary.hasKnowledgeSourceContext ? <small>含知识引用</small> : null}
              <small>{`覆盖 ${sourceSummary.sourcedBlockCount}/${sourceSummary.blockCount} 块`}</small>
              {sourceSummary.sourceCoverageStatus === 'complete' ? <small>来源完整</small> : null}
              {sourceSummary.unsourcedBlockCount > 0 ? <small>待补来源 {sourceSummary.unsourcedBlockCount}</small> : null}
              <small>按上下文折叠</small>
            </span>
          </summary>
          <div className="slack-canvas-source-summary-grid">
            {sourceSummary.groups.map((group) => renderSourceSummaryCard(group))}
            {renderUnsourcedSummaryCard()}
          </div>
        </details>
      ) : null}

      {children}
    </article>
  );
}

export function ChannelCanvasEmptyState({ onCreateDocument }: { onCreateDocument: () => void }) {
  return (
    <div className="slack-canvas-empty">
      <p className="empty-note">当前频道还没有文档。后续可从模板、讨论或决策创建。</p>
      <button className="secondary-action compact-action" onClick={onCreateDocument} type="button">
        <Plus size={14} aria-hidden="true" />
        新建文档
      </button>
    </div>
  );
}

export function ChannelCanvasMaximizedDocumentLayer({
  actions,
  children,
  sideRail,
  title,
  widthKey = defaultChannelCanvasDocumentWidthKey,
  onClose,
  onPaste,
}: {
  /** 顶栏动作区（右栏协作入口等），与文档路径的工具区共用同一组按钮。 */
  actions?: ReactNode;
  children: ReactNode;
  /** 右侧协作栏（互斥单开）：打开时文档列自适应收窄，关闭时回收全部宽度。 */
  sideRail?: ReactNode;
  title: string;
  /** 内容列宽度（标准 820 / 超宽 1120）：与文档路径共用同一偏好。 */
  widthKey?: ChannelCanvasDocumentWidthKey;
  onClose: () => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
}) {
  return (
    <div className="slack-canvas-maximized-layer" role="region" aria-label="文档最大化">
      <div className="slack-canvas-maximized-topbar">
        <button className="ghost-action compact-action" onClick={onClose} type="button">
          退出最大化
        </button>
        {actions}
        <div>
          <strong>{title}</strong>
          <span>频道文档 · 自动保存</span>
        </div>
      </div>
      <div className={`slack-canvas-maximized-body${sideRail ? ' collaboration-open' : ''}`}>
        <article
          className={`slack-canvas-document maximized ${getChannelCanvasDocumentWidthClassName(widthKey)}`}
          aria-label={`${title} 最大化编辑`}
          onPaste={onPaste}
        >
          {children}
        </article>
        {sideRail}
      </div>
    </div>
  );
}
