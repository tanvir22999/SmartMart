import { describe, expect, it } from 'vitest';
import type { AdminCategory } from '../admin-catalogue';
import { buildCategoryTree, flattenTree, productTargets, reorderedIds, subtreeHeight, validParents } from '../category-tree';

const cat = (id: string, parentId: string | null, over: Partial<AdminCategory> = {}): AdminCategory => ({
  id, parentId, nameEn: id, nameBn: id, slug: id, isActive: true, isRestricted: false, isPerishable: false,
  sortOrder: 0, productCount: 0, childCount: 0, sellerCount: 0, attributeCount: 0, deletable: true, ...over,
});

// a -> b -> c ; d ; e -> f
const tree = buildCategoryTree([cat('a', null), cat('b', 'a'), cat('c', 'b'), cat('d', null), cat('e', null), cat('f', 'e')]);
const node = (id: string) => flattenTree(tree).find((n) => n.id === id)!;

describe('category tree helpers (FR-ADM-010)', () => {
  it('computes depth and subtree height', () => {
    expect(node('c').depth).toBe(3);
    expect(subtreeHeight(node('a'))).toBe(3);
  });

  it('offers only parents that keep the moved subtree within 3 levels and exclude itself/descendants', () => {
    expect(validParents(tree, node('d')).map((n) => n.id).sort()).toEqual(['a', 'b', 'e', 'f']); // d under f is level 3
    expect(validParents(tree, node('e')).map((n) => n.id).sort()).toEqual(['a', 'd']); // e+f is 2 levels
    expect(validParents(tree, node('a'))).toEqual([]); // a-b-c already spans 3 levels: only top level remains
  });

  it('skips inactive and restricted parents', () => {
    const t = buildCategoryTree([cat('x', null), cat('y', null, { isActive: false }), cat('z', null, { isRestricted: true }), cat('m', null)]);
    expect(validParents(t, flattenTree(t).find((n) => n.id === 'm')!).map((n) => n.id)).toEqual(['x']);
  });

  it('computes sibling order after moving up or down', () => {
    const siblings = flattenTree(tree).filter((n) => n.parentId === null);
    expect(reorderedIds(siblings, 'd', -1)).toEqual(['d', 'a', 'e']);
    expect(reorderedIds(siblings, 'a', 1)).toEqual(['d', 'a', 'e']);
    expect(reorderedIds(siblings, 'a', -1)).toBeNull();
    expect(reorderedIds(siblings, 'e', 1)).toBeNull();
  });

  it('lists only active, unrestricted leaves as product targets', () => {
    expect(productTargets(tree, 'd').map((n) => n.id).sort()).toEqual(['c', 'f']);
  });
});
