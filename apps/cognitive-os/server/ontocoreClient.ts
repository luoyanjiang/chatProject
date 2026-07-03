/**
 * OntoCore outbound client (triad v0.3, data plane).
 *
 * SignalHub reads ontology entity references DIRECTLY from OntoCore (not via AgentHub): resolving an
 * `ontocore:<rid>` document ref / context signal into display info is a data-plane read, and routing
 * it through the agent runtime would only add latency and turn AgentHub into a content proxy. The
 * agent plane (invoking agents) still goes through AgentHub — see
 * docs/triad-ontology-integration-v0.3-design.md.
 *
 * Fail-safe: unconfigured or failing calls degrade to empty results with the requested refs reported
 * as notFound — a document with a mix of resolvable/unresolvable refs still renders the rest.
 * Identity: forwards the end user's identity headers so OntoCore enforces per-user CBAC (marking
 * dominance) — never SignalHub's service identity alone.
 */

export interface OntoCoreResolvedEntity {
  rid: string;
  objectTypeRid: string;
  ontologyRid: string;
  primaryKey: string;
  displayName: string;
  summary: string;
  keyProps: Array<{ label: string; value: string }>;
  url: string;
  asOf: string;
  markings: string[];
}

export interface OntoCoreResolveResult {
  items: OntoCoreResolvedEntity[];
  notFound: string[];
  configured: boolean;
  error?: string;
}

/** End-user identity to forward for OntoCore CBAC (marking/org filtering). */
export interface OntoCoreCallerIdentity {
  userId?: string;
  markingRids?: string[];
  organizationRids?: string[];
  roles?: string[];
}

export interface OntoCoreClientConfig {
  baseUrl?: string;
  /** Service credential for transport (bearer). Per-user identity is forwarded via headers. */
  serviceToken?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export interface OntoCoreClient {
  isConfigured(): boolean;
  resolveRefs(rids: string[], identity?: OntoCoreCallerIdentity): Promise<OntoCoreResolveResult>;
}

const DEFAULT_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 64 * 1024;

/** Extracts object RIDs from `ontocore:<rid>` / `ontology:<rid>` source-ref prefixes. */
export function extractOntoCoreRids(sourceRefs: readonly string[]): string[] {
  const out: string[] = [];
  for (const ref of sourceRefs) {
    const m = /^(?:ontocore|ontology):(.+)$/.exec(ref.trim());
    if (m && m[1]) out.push(m[1].trim());
  }
  return Array.from(new Set(out));
}

function coerceResolved(value: unknown): OntoCoreResolvedEntity | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  if (typeof o.rid !== 'string' || !o.rid) return null;
  const keyProps = Array.isArray(o.keyProps)
    ? o.keyProps
        .map((p) => {
          const q = (p ?? {}) as Record<string, unknown>;
          return { label: String(q.label ?? ''), value: String(q.value ?? '') };
        })
        .filter((p) => p.label)
    : [];
  return {
    rid: o.rid,
    objectTypeRid: String(o.objectTypeRid ?? ''),
    ontologyRid: String(o.ontologyRid ?? ''),
    primaryKey: String(o.primaryKey ?? ''),
    displayName: String(o.displayName ?? o.rid),
    summary: String(o.summary ?? ''),
    keyProps,
    url: typeof o.url === 'string' ? o.url : '',
    asOf: typeof o.asOf === 'string' ? o.asOf : '',
    markings: Array.isArray(o.markings) ? o.markings.map((m) => String(m)) : [],
  };
}

function identityHeaders(identity?: OntoCoreCallerIdentity): Record<string, string> {
  const h: Record<string, string> = {};
  if (identity?.userId) h['x-user-id'] = identity.userId;
  if (identity?.markingRids?.length) h['x-marking-rids'] = identity.markingRids.join(',');
  if (identity?.organizationRids?.length) h['x-organization-rids'] = identity.organizationRids.join(',');
  if (identity?.roles?.length) h['x-user-roles'] = identity.roles.join(',');
  return h;
}

export function createOntoCoreClient(config: OntoCoreClientConfig = {}): OntoCoreClient {
  const baseUrl = (config.baseUrl ?? process.env.ONTOCORE_URL ?? '').replace(/\/$/, '');
  const serviceToken = config.serviceToken ?? process.env.ONTOCORE_SERVICE_JWT ?? '';
  const fetchFn = config.fetchFn ?? fetch;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const isConfigured = () => baseUrl.length > 0;

  const resolveRefs = async (
    rids: string[],
    identity?: OntoCoreCallerIdentity,
  ): Promise<OntoCoreResolveResult> => {
    const wanted = Array.from(new Set(rids.map((r) => String(r ?? '').trim()).filter(Boolean)));
    if (!isConfigured()) return { items: [], notFound: wanted, configured: false };
    if (wanted.length === 0) return { items: [], notFound: [], configured: true };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(`${baseUrl}/api/v2/context/resolve`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(serviceToken ? { authorization: `Bearer ${serviceToken}` } : {}),
          ...identityHeaders(identity),
        },
        body: JSON.stringify({ rids: wanted }),
        signal: controller.signal,
      });
      if (!response.ok) {
        return { items: [], notFound: wanted, configured: true, error: `OntoCore resolve ${response.status}` };
      }
      const text = (await response.text()).slice(0, MAX_RESPONSE_BYTES);
      const data = JSON.parse(text) as { items?: unknown[]; notFound?: unknown[] };
      const items = (Array.isArray(data?.items) ? data.items : [])
        .map(coerceResolved)
        .filter((x): x is OntoCoreResolvedEntity => x !== null);
      const foundRids = new Set(items.map((i) => i.rid));
      const notFound = Array.isArray(data?.notFound)
        ? data.notFound.map((r) => String(r)).filter(Boolean)
        : wanted.filter((r) => !foundRids.has(r));
      return { items, notFound, configured: true };
    } catch (error) {
      return {
        items: [],
        notFound: wanted,
        configured: true,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  return { isConfigured, resolveRefs };
}
