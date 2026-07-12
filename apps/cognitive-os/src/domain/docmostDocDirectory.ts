// SignalHub × Docmost 融合 · 文档目录。
//
// 一个频道拥有一棵以「频道主文档」为根的 Docmost 页面树（根=主文档，其余为其子文档）。
// embed 侧把这棵树经桥上报，这里把扁平的页面列表按 parentPageId 还原成带层级的顺序，
// 供左栏「文档目录」渲染。纯函数，便于单测。

/** 目录里的一篇文档（根或后代页面）。 */
export interface DocDirEntry {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  parentPageId: string | null;
  position: string | null;
}

/** 扁平化后的一行：文档 + 相对根的层级深度。 */
export interface FlatDoc extends DocDirEntry {
  depth: number;
}

/**
 * 把 parentPageId 图以 root 为根、按 position 稳定排序，深度优先扁平成带 depth 的列表。
 * - 根节点固定排在最前（depth 0）。
 * - 父不在本树内的「孤儿」按根级（depth 0）追加，绝不丢项。
 */
export function flattenDocTree(docs: DocDirEntry[], rootPageId: string): FlatDoc[] {
  const ids = new Set(docs.map((d) => d.id));
  const byParent = new Map<string | null, DocDirEntry[]>();
  for (const d of docs) {
    const key =
      d.id === rootPageId
        ? null
        : d.parentPageId && ids.has(d.parentPageId)
          ? d.parentPageId
          : null;
    const bucket = byParent.get(key) ?? [];
    bucket.push(d);
    byParent.set(key, bucket);
  }

  const sortKey = (d: DocDirEntry) => d.position ?? '';
  // 根级里让 root 永远排第一，其余（孤儿）按 position。
  const rootLevelSort = (a: DocDirEntry, b: DocDirEntry) => {
    if (a.id === rootPageId) return -1;
    if (b.id === rootPageId) return 1;
    return sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0;
  };
  const childSort = (a: DocDirEntry, b: DocDirEntry) =>
    sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0;

  const out: FlatDoc[] = [];
  const seen = new Set<string>();
  const walk = (parentKey: string | null, depth: number) => {
    const children = (byParent.get(parentKey) ?? [])
      .slice()
      .sort(parentKey === null ? rootLevelSort : childSort);
    for (const c of children) {
      if (seen.has(c.id)) continue; // 防御自引用/环
      seen.add(c.id);
      out.push({ ...c, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}
