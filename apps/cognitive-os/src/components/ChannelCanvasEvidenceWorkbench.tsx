import { useMemo, useState } from 'react';
import { AlertCircle, FileSearch, MessageSquareQuote, NotebookTabs } from 'lucide-react';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelMessage } from '../domain/types';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import { ChannelCanvasOntoCoreEntityBadge } from './ChannelCanvasOntoCoreEntityBadge';
import { isChannelCanvasOntoCoreSourceRef } from './channelCanvasOntoCoreEntityModel';
import {
  buildChannelCanvasEvidenceWorkbenchModel,
  type ChannelCanvasEvidenceExcerpt,
  type ChannelCanvasEvidenceGap,
  type ChannelCanvasEvidenceWorkbenchModel,
} from './channelCanvasEvidenceWorkbenchModel';

type EvidenceWorkbenchTab = 'gaps' | 'sources' | 'excerpts';

const tabLabels: Record<EvidenceWorkbenchTab, string> = {
  excerpts: '摘录',
  gaps: '待补',
  sources: '来源',
};

function EvidenceWorkbenchStats({ model }: { model: ChannelCanvasEvidenceWorkbenchModel }) {
  return (
    <div className="slack-canvas-evidence-stats" aria-label="证据覆盖">
      <span>
        <strong>{model.explicitSourceCount}</strong>
        来源
      </span>
      <span>
        <strong>{model.evidenceBlockCount}</strong>
        证据块
      </span>
      <span>
        <strong>{model.messageSourceCount}</strong>
        消息引用
      </span>
    </div>
  );
}

export function ChannelCanvasEvidenceWorkbench({
  blocks,
  canCreateGapListItem,
  canvas,
  gapListTargetLabel,
  messages,
  onCreateAnnotation,
  onCreateGapListItem,
  onRequestGapAgentReview,
  onResolveOntoCoreRefs,
}: {
  blocks: ChannelCanvasBlock[];
  canCreateGapListItem?: boolean;
  canvas: ChannelCanvas;
  gapListTargetLabel?: string;
  messages: ChannelMessage[];
  onCreateAnnotation?: (excerpt: ChannelCanvasEvidenceExcerpt) => boolean | void;
  onCreateGapListItem?: (gap: ChannelCanvasEvidenceGap) => boolean | void;
  onRequestGapAgentReview?: (gap: ChannelCanvasEvidenceGap) => boolean | void;
  /** OntoCore 实体解析器（backend 模式注入）；缺省时 `ontocore:` 来源为纯角标不弹卡。 */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
}) {
  const [activeTab, setActiveTab] = useState<EvidenceWorkbenchTab>('sources');
  const [annotatedExcerptId, setAnnotatedExcerptId] = useState<string>();
  const [listedGapId, setListedGapId] = useState<string>();
  const [reviewedGapId, setReviewedGapId] = useState<string>();
  const model = useMemo(
    () => buildChannelCanvasEvidenceWorkbenchModel({ blocks, canvas, messages }),
    [blocks, canvas, messages],
  );
  const isGapListActionEnabled = Boolean(onCreateGapListItem && canCreateGapListItem !== false);

  const handleCreateAnnotation = (excerpt: ChannelCanvasEvidenceExcerpt) => {
    if (!onCreateAnnotation) {
      return;
    }

    const created = onCreateAnnotation(excerpt);
    if (created !== false) {
      setAnnotatedExcerptId(excerpt.id);
    }
  };

  const handleCreateGapListItem = (gap: ChannelCanvasEvidenceGap) => {
    if (!onCreateGapListItem || !isGapListActionEnabled) {
      return;
    }

    const created = onCreateGapListItem(gap);
    if (created !== false) {
      setListedGapId(gap.id);
    }
  };

  const handleRequestGapAgentReview = (gap: ChannelCanvasEvidenceGap) => {
    if (!onRequestGapAgentReview) {
      return;
    }

    const created = onRequestGapAgentReview(gap);
    if (created !== false) {
      setReviewedGapId(gap.id);
    }
  };

  return (
    <section aria-label={`${canvas.title} 证据工作台`} className="slack-canvas-evidence-workbench" role="region">
      <div className="slack-canvas-evidence-header">
        <span className="slack-canvas-evidence-icon" aria-hidden="true">
          <NotebookTabs size={15} />
        </span>
        <div>
          <strong>证据工作台</strong>
          <p>把文档、频道消息和来源引用整理成可审阅的证据视图。</p>
        </div>
      </div>

      <EvidenceWorkbenchStats model={model} />

      <div className="slack-canvas-evidence-tabs" role="tablist" aria-label="证据工作台视图">
        {(Object.keys(tabLabels) as EvidenceWorkbenchTab[]).map((tab) => (
          <button
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'active' : undefined}
            key={tab}
            onClick={() => setActiveTab(tab)}
            role="tab"
            type="button"
          >
            {tabLabels[tab]}
          </button>
        ))}
      </div>

      {activeTab === 'sources' ? (
        <div className="slack-canvas-evidence-list" role="tabpanel">
          {model.sourceItems.length > 0 ? (
            model.sourceItems.map((source) => (
              <article className="slack-canvas-evidence-source" key={source.id}>
                <FileSearch size={14} aria-hidden="true" />
                <div>
                  <strong>{source.label}</strong>
                  <span>
                    {isChannelCanvasOntoCoreSourceRef(source.ref) ? (
                      <ChannelCanvasOntoCoreEntityBadge
                        label={source.ref}
                        sourceRef={source.ref}
                        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
                      />
                    ) : (
                      source.ref
                    )}
                  </span>
                  <p>{source.summary}</p>
                </div>
              </article>
            ))
          ) : (
            <p className="slack-canvas-evidence-empty">暂无来源。先从消息、线程或搜索结果写入文档。</p>
          )}
        </div>
      ) : null}

      {activeTab === 'excerpts' ? (
        <div className="slack-canvas-evidence-list" role="tabpanel">
          {model.quotableExcerpts.length > 0 ? (
            model.quotableExcerpts.map((excerpt) => (
              <article className="slack-canvas-evidence-excerpt" key={excerpt.id}>
                <MessageSquareQuote size={14} aria-hidden="true" />
                <div>
                  <strong>{excerpt.label}</strong>
                  <p>{excerpt.text}</p>
                  <small>{excerpt.sourceRefs.slice(0, 3).join(' · ') || '待补来源'}</small>
                  {onCreateAnnotation ? (
                    <div className="slack-canvas-evidence-card-actions">
                      <button
                        className="secondary-action compact-action"
                        disabled={annotatedExcerptId === excerpt.id}
                        onClick={() => handleCreateAnnotation(excerpt)}
                        type="button"
                      >
                        {annotatedExcerptId === excerpt.id ? '已批注' : '批注'}
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <p className="slack-canvas-evidence-empty">暂无可引用摘录。添加证据块后会出现在这里。</p>
          )}
        </div>
      ) : null}

      {activeTab === 'gaps' ? (
        <div className="slack-canvas-evidence-list" role="tabpanel">
          {model.gapPrompts.length > 0 ? (
            model.gapPrompts.map((gap) => (
              <article className={`slack-canvas-evidence-gap ${gap.severity}`} key={gap.id}>
                <AlertCircle size={14} aria-hidden="true" />
                <div>
                  <span>{gap.label}</span>
                  {onCreateGapListItem || onRequestGapAgentReview ? (
                    <div className="slack-canvas-evidence-card-actions">
                      {onCreateGapListItem ? (
                        <button
                          className="secondary-action compact-action"
                          disabled={!isGapListActionEnabled || listedGapId === gap.id}
                          onClick={() => handleCreateGapListItem(gap)}
                          title={gapListTargetLabel ? `写入 ${gapListTargetLabel}` : '先创建频道 List'}
                          type="button"
                        >
                          {listedGapId === gap.id ? '已建 List 项' : isGapListActionEnabled ? '建 List 项' : '先创建频道 List'}
                        </button>
                      ) : null}
                      {onRequestGapAgentReview ? (
                        <button
                          className="secondary-action compact-action"
                          disabled={reviewedGapId === gap.id}
                          onClick={() => handleRequestGapAgentReview(gap)}
                          type="button"
                        >
                          {reviewedGapId === gap.id ? '已发起审阅' : '请 Agent 审阅'}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <p className="slack-canvas-evidence-empty">当前证据结构可用于 AI 摘要和人工复核。</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
