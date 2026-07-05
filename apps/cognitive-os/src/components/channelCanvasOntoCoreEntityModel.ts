import type {
  CognitiveOsOntoCoreResolvedEntity,
  CognitiveOsOntoCoreResolveResult,
} from '../domain/backendApi';

/**
 * 文档 `ontocore:`/`ontology:` 引用悬停解析的纯 model：rid 提取、解析缓存 reducer、卡片视图数据。
 *
 * 契约与 server/ontocoreClient.ts 保持一致（前端不改出站契约，仅消费其结果）。未接入 / 无权限一律
 * 优雅降级：`unconfigured`（OntoCore 未部署）纯角标不弹卡；`unresolved`（无权限或实体不存在）弹降级卡。
 */

const ONTOCORE_SOURCE_REF_PATTERN = /^(?:ontocore|ontology):(.+)$/;

/** 从 `ontocore:<rid>` / `ontology:<rid>` 引用抽出 rid；非 OntoCore 引用返回 null。 */
export function extractChannelCanvasOntoCoreRid(sourceRef: string): string | null {
  const match = ONTOCORE_SOURCE_REF_PATTERN.exec(sourceRef.trim());
  const rid = match?.[1]?.trim();
  return rid ? rid : null;
}

export function isChannelCanvasOntoCoreSourceRef(sourceRef: string): boolean {
  return extractChannelCanvasOntoCoreRid(sourceRef) !== null;
}

export type OntoCoreEntityResolutionStatus =
  | 'loading'
  | 'resolved'
  | 'unresolved'
  | 'unconfigured'
  | 'error';

export interface OntoCoreEntityResolution {
  status: OntoCoreEntityResolutionStatus;
  entity?: CognitiveOsOntoCoreResolvedEntity;
  error?: string;
}

export interface OntoCoreEntityCacheState {
  byRid: Record<string, OntoCoreEntityResolution>;
}

export const initialOntoCoreEntityCacheState: OntoCoreEntityCacheState = {
  byRid: {},
};

export type OntoCoreEntityCacheAction =
  | { type: 'request'; rids: string[] }
  | { type: 'settle'; rids: string[]; result: CognitiveOsOntoCoreResolveResult }
  | { type: 'fail'; rids: string[]; error: string };

const normalizeRids = (rids: string[]) =>
  Array.from(new Set(rids.map((rid) => rid.trim()).filter((rid) => rid.length > 0)));

export function ontoCoreEntityCacheReducer(
  state: OntoCoreEntityCacheState,
  action: OntoCoreEntityCacheAction,
): OntoCoreEntityCacheState {
  switch (action.type) {
    case 'request': {
      const rids = normalizeRids(action.rids);
      if (rids.length === 0) {
        return state;
      }

      const byRid = { ...state.byRid };
      for (const rid of rids) {
        byRid[rid] = { status: 'loading' };
      }
      return { byRid };
    }
    case 'settle': {
      const rids = normalizeRids(action.rids);
      if (rids.length === 0) {
        return state;
      }

      const entityByRid = new Map(action.result.items.map((entity) => [entity.rid, entity] as const));
      const byRid = { ...state.byRid };
      for (const rid of rids) {
        const entity = entityByRid.get(rid);
        if (entity) {
          byRid[rid] = { status: 'resolved', entity };
        } else if (!action.result.configured) {
          byRid[rid] = { status: 'unconfigured' };
        } else {
          byRid[rid] = { status: 'unresolved' };
        }
      }
      return { byRid };
    }
    case 'fail': {
      const rids = normalizeRids(action.rids);
      if (rids.length === 0) {
        return state;
      }

      const byRid = { ...state.byRid };
      for (const rid of rids) {
        byRid[rid] = { status: 'error', error: action.error };
      }
      return { byRid };
    }
    default:
      return state;
  }
}

export function selectOntoCoreEntityResolution(
  state: OntoCoreEntityCacheState,
  rid: string,
): OntoCoreEntityResolution | undefined {
  return state.byRid[rid];
}

/**
 * 轻量缓存：跳过已在解析中 / 已解析 / 已判定的 rid，仅对未请求或曾出错（可重试）的 rid 发起请求。
 */
export function selectOntoCoreRidsToRequest(state: OntoCoreEntityCacheState, rids: string[]): string[] {
  return normalizeRids(rids).filter((rid) => {
    const resolution = state.byRid[rid];
    return !resolution || resolution.status === 'error';
  });
}

export interface OntoCoreEntityCardView {
  rid: string;
  status: OntoCoreEntityResolutionStatus | 'idle';
  /** 是否弹出卡片（unconfigured / idle 时纯角标不弹卡）。 */
  showCard: boolean;
  loading: boolean;
  degraded: boolean;
  degradedMessage?: string;
  title: string;
  typeLabel: string;
  summary: string;
  keyProps: Array<{ label: string; value: string }>;
  url: string;
  markings: string[];
}

const DEGRADED_UNRESOLVED = '未解析（OntoCore 无权限或实体不存在）';
const DEGRADED_ERROR = '解析失败，请稍后重试';

export function buildOntoCoreEntityCardView(
  rid: string,
  resolution: OntoCoreEntityResolution | undefined,
): OntoCoreEntityCardView {
  const base: OntoCoreEntityCardView = {
    rid,
    status: resolution?.status ?? 'idle',
    showCard: false,
    loading: false,
    degraded: false,
    title: rid,
    typeLabel: '知识实体',
    summary: '',
    keyProps: [],
    url: '',
    markings: [],
  };

  if (!resolution) {
    return base;
  }

  switch (resolution.status) {
    case 'loading':
      return { ...base, showCard: true, loading: true, title: '正在解析实体…' };
    case 'resolved': {
      const entity = resolution.entity;
      if (!entity) {
        return { ...base, showCard: true, degraded: true, degradedMessage: DEGRADED_UNRESOLVED };
      }
      return {
        ...base,
        showCard: true,
        title: entity.displayName || rid,
        typeLabel: entity.objectTypeRid || '知识实体',
        summary: entity.summary,
        keyProps: entity.keyProps,
        url: entity.url,
        markings: entity.markings,
      };
    }
    case 'unresolved':
      return { ...base, showCard: true, degraded: true, degradedMessage: DEGRADED_UNRESOLVED };
    case 'error':
      return { ...base, showCard: true, degraded: true, degradedMessage: DEGRADED_ERROR };
    case 'unconfigured':
      // OntoCore 未部署：纯角标不弹卡（degraded 但 showCard=false）。
      return { ...base, degraded: true };
    default:
      return base;
  }
}
