import { useCallback, useId, useReducer, useState } from 'react';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import {
  buildOntoCoreEntityCardView,
  extractChannelCanvasOntoCoreRid,
  initialOntoCoreEntityCacheState,
  ontoCoreEntityCacheReducer,
  selectOntoCoreEntityResolution,
  selectOntoCoreRidsToRequest,
} from './channelCanvasOntoCoreEntityModel';

/**
 * 文档 `ontocore:`/`ontology:` 来源角标：悬停/聚焦时异步解析为实体卡（label/type/摘要 + 来源链接）。
 *
 * 降级策略：
 * - 无 `onResolveOntoCoreRefs`（mock 模式 / backend 未提供）→ 纯角标，零网络、不弹卡。
 * - OntoCore 未部署（`configured=false`）→ 解析一次后仍为纯角标、不弹卡。
 * - 无权限 / 实体不存在（notFound）或解析出错 → 弹出降级卡（「未解析…」）。
 * 解析结果按 rid 轻量缓存（同 rid 不重复请求）。
 */
export function ChannelCanvasOntoCoreEntityBadge({
  label,
  sourceRef,
  onResolveOntoCoreRefs,
}: {
  label?: string;
  sourceRef: string;
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
}) {
  const rid = extractChannelCanvasOntoCoreRid(sourceRef);
  const [state, dispatch] = useReducer(ontoCoreEntityCacheReducer, initialOntoCoreEntityCacheState);
  const [isOpen, setIsOpen] = useState(false);
  const cardId = useId();

  const badgeText = label ?? sourceRef;

  const handleResolve = useCallback(() => {
    if (!rid || !onResolveOntoCoreRefs) {
      return;
    }

    const toRequest = selectOntoCoreRidsToRequest(state, [rid]);
    if (toRequest.length === 0) {
      return;
    }

    dispatch({ type: 'request', rids: toRequest });
    onResolveOntoCoreRefs(toRequest)
      .then((result) => dispatch({ type: 'settle', rids: toRequest, result }))
      .catch((error: unknown) =>
        dispatch({
          type: 'fail',
          rids: toRequest,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
  }, [onResolveOntoCoreRefs, rid, state]);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    handleResolve();
  }, [handleResolve]);

  const handleClose = useCallback(() => setIsOpen(false), []);

  // 非 OntoCore 引用，或未提供解析器（mock 模式）：纯角标，零网络、不可交互。
  if (!rid || !onResolveOntoCoreRefs) {
    return <span className="ontocore-entity-badge ontocore-entity-badge-static">{badgeText}</span>;
  }

  const resolution = selectOntoCoreEntityResolution(state, rid);
  const cardView = buildOntoCoreEntityCardView(rid, resolution);
  const showCard = isOpen && cardView.showCard;

  return (
    <span className="ontocore-entity-badge">
      <button
        aria-describedby={showCard ? cardId : undefined}
        className="ontocore-entity-badge-trigger"
        onBlur={handleClose}
        onFocus={handleOpen}
        onMouseEnter={handleOpen}
        onMouseLeave={handleClose}
        type="button"
      >
        {badgeText}
      </button>
      {showCard ? (
        <span className="ontocore-entity-card" id={cardId} role="tooltip">
          {cardView.loading ? (
            <span className="ontocore-entity-card-loading">{cardView.title}</span>
          ) : cardView.degraded ? (
            <span className="ontocore-entity-card-degraded">{cardView.degradedMessage}</span>
          ) : (
            <>
              <span className="ontocore-entity-card-title">{cardView.title}</span>
              <span className="ontocore-entity-card-type">{cardView.typeLabel}</span>
              {cardView.summary ? (
                <span className="ontocore-entity-card-summary">{cardView.summary}</span>
              ) : null}
              {cardView.keyProps.length > 0 ? (
                <span className="ontocore-entity-card-props">
                  {cardView.keyProps.map((prop) => (
                    <span className="ontocore-entity-card-prop" key={prop.label}>
                      <small>{prop.label}</small>
                      <span>{prop.value}</span>
                    </span>
                  ))}
                </span>
              ) : null}
              {cardView.markings.length > 0 ? (
                <span className="ontocore-entity-card-markings">{`敏感标记：${cardView.markings.join('、')}`}</span>
              ) : null}
              {cardView.url ? (
                <a
                  className="ontocore-entity-card-link"
                  href={cardView.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  在 OntoCore 打开
                </a>
              ) : null}
            </>
          )}
        </span>
      ) : null}
    </span>
  );
}
