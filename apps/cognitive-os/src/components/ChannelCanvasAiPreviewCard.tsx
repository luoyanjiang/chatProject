import { CornerDownLeft, RefreshCw, Replace, Sparkles, Trash2 } from 'lucide-react';

import { Badge } from './commonUi';
import { sanitizeChannelCanvasRichTextHtml } from './channelCanvasRichTextModel';
import {
  type ChannelCanvasAiPreviewApplyMode,
  type ChannelCanvasAiPreviewState,
} from './channelCanvasAiPreviewModel';

/**
 * AI 草案预览卡：以预览态呈现 Agent 产出（原文档不动），
 * 用户确认「替换原文/插入下方」后才真正写入文档块并记录审计。
 */
export function ChannelCanvasAiPreviewCard({
  preview,
  onApply,
  onDiscard,
  onRegenerate,
}: {
  preview: ChannelCanvasAiPreviewState;
  onApply: (mode: ChannelCanvasAiPreviewApplyMode) => void;
  onDiscard: () => void;
  onRegenerate: () => void;
}) {
  const isGenerating = preview.status === 'generating';
  const draftHtml = sanitizeChannelCanvasRichTextHtml(preview.draftBody);

  return (
    <section
      aria-label={`AI 草案预览：${preview.draftTitle}`}
      className={`slack-canvas-ai-preview-card${isGenerating ? ' generating' : ''}`}
      role="region"
    >
      <header className="slack-canvas-ai-preview-header">
        <span className="slack-canvas-ai-preview-avatar" aria-hidden="true">
          <Sparkles size={13} />
        </span>
        <strong>{preview.agentLabel}</strong>
        <Badge tone={isGenerating ? 'accent' : 'warn'}>{isGenerating ? '正在生成草案' : '草案待确认'}</Badge>
      </header>

      <h4 className="slack-canvas-ai-preview-title">{preview.draftTitle}</h4>

      {isGenerating ? (
        <div className="slack-canvas-ai-preview-generating" role="status">
          <span className="slack-canvas-ai-preview-generating-label">正在生成草案，稍候可确认写入...</span>
          {draftHtml ? (
            <div className="slack-canvas-ai-preview-body" dangerouslySetInnerHTML={{ __html: draftHtml }} />
          ) : null}
        </div>
      ) : (
        <div className="slack-canvas-ai-preview-body" dangerouslySetInnerHTML={{ __html: draftHtml }} />
      )}

      {preview.sourceRefs.length > 0 ? (
        <div aria-label="草案来源" className="slack-canvas-ai-preview-sources" role="group">
          {preview.sourceRefs.map((sourceRef) => (
            <span key={sourceRef}>{sourceRef}</span>
          ))}
        </div>
      ) : null}

      {preview.status === 'ready' ? (
        <div aria-label="草案确认操作" className="slack-canvas-ai-preview-actions" role="group">
          {preview.targetBlockId ? (
            <button className="primary-action compact-action" onClick={() => onApply('replace')} type="button">
              <Replace size={13} aria-hidden="true" />
              替换原文
            </button>
          ) : null}
          <button className="primary-action compact-action" onClick={() => onApply('insert_below')} type="button">
            <CornerDownLeft size={13} aria-hidden="true" />
            插入下方
          </button>
          <button className="secondary-action compact-action" onClick={onRegenerate} type="button">
            <RefreshCw size={13} aria-hidden="true" />
            重写
          </button>
          <button className="ghost-action compact-action" onClick={onDiscard} type="button">
            <Trash2 size={13} aria-hidden="true" />
            丢弃
          </button>
        </div>
      ) : null}

      <p className="slack-canvas-ai-preview-hint">确认前不会写入文档 · 写入将记录来源与审计</p>
    </section>
  );
}
