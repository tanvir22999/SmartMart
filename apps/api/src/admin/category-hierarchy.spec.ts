import { describe, expect, it } from 'vitest';
import { checkMove, depthOf, indexCategories, isSelfOrDescendant, subtreeHeight } from './category-hierarchy.js';

// a -> b -> c ; d (root) ; e (root) -> f
const index = indexCategories([
  { id: 'a', parentId: null }, { id: 'b', parentId: 'a' }, { id: 'c', parentId: 'b' },
  { id: 'd', parentId: null }, { id: 'e', parentId: null }, { id: 'f', parentId: 'e' },
]);

describe('category hierarchy rules', () => {
  it('computes depth and subtree height', () => {
    expect(depthOf(index, 'a')).toBe(1);
    expect(depthOf(index, 'c')).toBe(3);
    expect(subtreeHeight(index, 'a')).toBe(3);
    expect(subtreeHeight(index, 'd')).toBe(1);
  });

  it('detects self and descendants', () => {
    expect(isSelfOrDescendant(index, 'a', 'a')).toBe(true);
    expect(isSelfOrDescendant(index, 'a', 'c')).toBe(true);
    expect(isSelfOrDescendant(index, 'c', 'a')).toBe(false);
  });

  it('allows moves that keep depth at most 3', () => {
    expect(checkMove(index, 'd', 'b')).toEqual({ ok: true }); // d becomes level 3
    expect(checkMove(index, 'c', null)).toEqual({ ok: true });
    expect(checkMove(index, 'e', 'd')).toEqual({ ok: true }); // e,f become levels 2,3
  });

  it('rejects cycles, over-deep moves and missing parents', () => {
    expect(checkMove(index, 'a', 'c')).toEqual({ ok: false, reason: 'SELF_OR_DESCENDANT' });
    expect(checkMove(index, 'a', 'a')).toEqual({ ok: false, reason: 'SELF_OR_DESCENDANT' });
    expect(checkMove(index, 'e', 'c')).toEqual({ ok: false, reason: 'TOO_DEEP' });
    expect(checkMove(index, 'd', 'ghost')).toEqual({ ok: false, reason: 'PARENT_MISSING' });
  });

  it('throws on a corrupted cyclic hierarchy instead of looping', () => {
    const broken = indexCategories([{ id: 'x', parentId: 'y' }, { id: 'y', parentId: 'x' }]);
    expect(() => depthOf(broken, 'x')).toThrow(/cycle/);
    expect(() => subtreeHeight(broken, 'x')).toThrow(/cycle/);
  });
});
