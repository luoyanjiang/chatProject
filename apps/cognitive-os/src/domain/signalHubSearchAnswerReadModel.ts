import type { CognitiveOsSnapshot } from './mockApi';
import {
  buildSignalHubSearchAnswer,
  buildSignalHubSearchAnswerAuditEventDraft,
  buildSignalHubSearchIndex,
  buildSignalHubSearchPermissionTrace,
  searchSignalHub,
  type SignalHubSearchAnswer,
  type SignalHubSearchRecord,
} from './signalHubSearch';
import type { AuditEvent } from './types';

export interface SignalHubSearchAnswerReadModelRequest {
  actorId?: string;
  maxResults?: number;
  query: string;
  selectedChannelId?: string;
  visibleChannelIds: string[];
}

export interface SignalHubSearchAnswerReadModelResponse {
  answer: SignalHubSearchAnswer;
  auditEventDraft: AuditEvent;
  effectiveVisibleChannelIds: string[];
  query: string;
  requestedVisibleChannelIds: string[];
  results: SignalHubSearchRecord[];
  selectedChannelId?: string;
}

const uniqueStrings = (values: string[]) =>
  Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));

const clampMaxResults = (value: number | undefined) => {
  if (!Number.isFinite(value ?? NaN)) {
    return 30;
  }

  return Math.max(1, Math.min(Math.trunc(value as number), 30));
};

export function buildSignalHubSearchAnswerReadModel({
  actorId,
  effectiveVisibleChannelIds,
  maxResults,
  now,
  query,
  requestedVisibleChannelIds,
  selectedChannelId,
  snapshot,
}: Omit<SignalHubSearchAnswerReadModelRequest, 'visibleChannelIds'> & {
  effectiveVisibleChannelIds: string[];
  now: string;
  requestedVisibleChannelIds: string[];
  snapshot: CognitiveOsSnapshot;
}): SignalHubSearchAnswerReadModelResponse {
  const normalizedQuery = query.trim();
  const normalizedRequestedVisibleChannelIds = uniqueStrings(requestedVisibleChannelIds);
  const normalizedEffectiveVisibleChannelIds = uniqueStrings(effectiveVisibleChannelIds);
  const normalizedSelectedChannelId = selectedChannelId?.trim() || undefined;
  const resultLimit = clampMaxResults(maxResults);
  const results = searchSignalHub(
    buildSignalHubSearchIndex(snapshot, {
      selectedChannelId: normalizedSelectedChannelId,
      visibleChannelIds: normalizedEffectiveVisibleChannelIds,
    }),
    normalizedQuery,
  ).slice(0, resultLimit);
  const permissionTrace = buildSignalHubSearchPermissionTrace(snapshot, {
    query: normalizedQuery,
    selectedChannelId: normalizedSelectedChannelId,
    visibleChannelIds: normalizedEffectiveVisibleChannelIds,
  });
  const answer = buildSignalHubSearchAnswer({
    permissionTrace,
    query: normalizedQuery,
    results,
  });

  return {
    answer,
    auditEventDraft: buildSignalHubSearchAnswerAuditEventDraft({
      actor: actorId?.trim() || 'SignalHub Search API',
      answer,
      now,
    }),
    effectiveVisibleChannelIds: normalizedEffectiveVisibleChannelIds,
    query: normalizedQuery,
    requestedVisibleChannelIds: normalizedRequestedVisibleChannelIds,
    results,
    ...(normalizedSelectedChannelId ? { selectedChannelId: normalizedSelectedChannelId } : {}),
  };
}
