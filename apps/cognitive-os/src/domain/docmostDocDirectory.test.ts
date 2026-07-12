import { describe, expect, it } from 'vitest';

import { flattenDocTree, type DocDirEntry } from './docmostDocDirectory';

const doc = (
  id: string,
  parentPageId: string | null,
  position: string,
  title = id,
): DocDirEntry => ({
  id,
  slugId: `slug-${id}`,
  title,
  icon: null,
  parentPageId,
  position,
});

describe('flattenDocTree', () => {
  it('单篇文档时只返回根', () => {
    const flat = flattenDocTree([doc('root', null, 'a')], 'root');
    expect(flat.map((d) => [d.id, d.depth])).toEqual([['root', 0]]);
  });

  it('根固定在最前，子文档在其下按 position 排序（depth=1）', () => {
    const docs = [
      doc('c2', 'root', 'b'),
      doc('root', null, 'a'),
      doc('c1', 'root', 'a'),
    ];
    const flat = flattenDocTree(docs, 'root');
    expect(flat.map((d) => [d.id, d.depth])).toEqual([
      ['root', 0],
      ['c1', 1],
      ['c2', 1],
    ]);
  });

  it('多层嵌套按深度优先展开', () => {
    const docs = [
      doc('root', null, 'a'),
      doc('c1', 'root', 'a'),
      doc('g1', 'c1', 'a'),
      doc('c2', 'root', 'b'),
    ];
    const flat = flattenDocTree(docs, 'root');
    expect(flat.map((d) => [d.id, d.depth])).toEqual([
      ['root', 0],
      ['c1', 1],
      ['g1', 2],
      ['c2', 1],
    ]);
  });

  it('父不在树内的孤儿按根级追加，绝不丢项', () => {
    const docs = [
      doc('root', null, 'a'),
      doc('orphan', 'missing-parent', 'z'),
    ];
    const flat = flattenDocTree(docs, 'root');
    expect(flat.map((d) => d.id).sort()).toEqual(['orphan', 'root']);
    expect(flat.find((d) => d.id === 'root')!.depth).toBe(0);
    expect(flat.find((d) => d.id === 'orphan')!.depth).toBe(0);
  });

  it('自引用/环不会导致无限递归', () => {
    const docs = [
      doc('root', null, 'a'),
      doc('c1', 'root', 'a'),
      // c1 的父指回自身以外，制造潜在环：c2 -> c3 -> c2
      doc('c2', 'c3', 'b'),
      doc('c3', 'c2', 'c'),
    ];
    const flat = flattenDocTree(docs, 'root');
    // 至少包含 root 与 c1；环里的节点每个最多出现一次
    const ids = flat.map((d) => d.id);
    expect(ids).toContain('root');
    expect(ids).toContain('c1');
    expect(new Set(ids).size).toBe(ids.length);
  });
});
