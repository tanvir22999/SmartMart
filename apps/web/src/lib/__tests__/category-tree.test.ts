import { describe, it, expect } from 'vitest';
import type { AdminCategory } from '../admin-catalogue';
import { buildCategoryTree, canAddChild, flattenTree, isValidSlug, suggestSlug } from '../category-tree';

const cat = (id: string, parentId: string | null, over: Partial<AdminCategory> = {}): AdminCategory => ({
  id, parentId, nameEn: id, nameBn: id, slug: id, isActive: true, isRestricted: false, isPerishable: false,
  sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, deletable: true, ...over,
});

describe('category tree helpers', () => {
  it('nests by parent, assigns depth and keeps order; orphans become roots', () => {
    const tree = buildCategoryTree([cat('a', null), cat('b', 'a'), cat('c', 'b'), cat('d', 'a'), cat('x', 'missing')]);
    expect(tree.map((n) => n.id)).toEqual(['a', 'x']);
    expect(flattenTree(tree).map((n) => `${n.id}:${n.depth}`)).toEqual(['a:1', 'b:2', 'c:3', 'd:2', 'x:1']);
  });

  it('allows subcategories only above depth 3 and under active, unrestricted parents', () => {
    const nodes = flattenTree(buildCategoryTree([
      cat('a', null), cat('b', 'a'), cat('c', 'b'), cat('off', null, { isActive: false }), cat('res', null, { isRestricted: true }),
    ]));
    const can = Object.fromEntries(nodes.map((n) => [n.id, canAddChild(n)]));
    expect(can).toEqual({ a: true, b: true, c: false, off: false, res: false });
  });

  it('validates and suggests slugs', () => {
    expect(isValidSlug('mobile-phones')).toBe(true);
    for (const bad of ['Mobile', 'a--b', '-a', 'a-', 'a b', '', 'ফোন', 'a'.repeat(81)]) expect(isValidSlug(bad)).toBe(false);
    expect(suggestSlug('Fruits & Vegetables')).toBe('fruits-and-vegetables');
    expect(suggestSlug('  Mobile  Phones! ')).toBe('mobile-phones');
    expect(suggestSlug('ফোন')).toBe('');
    expect(isValidSlug(suggestSlug('x'.repeat(100)))).toBe(true);
  });
});
