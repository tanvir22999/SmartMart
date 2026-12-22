/** Pure helpers for the category tree rules of SRS FR-ADM-010 (maximum depth 3, no cycles). */
export const MAX_CATEGORY_DEPTH = 3;

export interface CategoryNode {
  id: string;
  parentId: string | null;
}

export type CategoryIndex = ReadonlyMap<string, CategoryNode>;

export const indexCategories = (rows: readonly CategoryNode[]): CategoryIndex =>
  new Map(rows.map((row) => [row.id, row]));

/** Depth of a node: a root is 1. Throws on a broken or cyclic ancestor chain. */
export function depthOf(index: CategoryIndex, id: string): number {
  let depth = 1;
  const seen = new Set<string>([id]);
  let cursor = index.get(id)?.parentId ?? null;
  while (cursor) {
    if (seen.has(cursor)) throw new Error('Category hierarchy contains a cycle.');
    seen.add(cursor);
    const node = index.get(cursor);
    if (!node) throw new Error('Category hierarchy references a missing parent.');
    depth += 1;
    cursor = node.parentId;
  }
  return depth;
}

/** Number of levels in the subtree rooted at id, counting the node itself. */
export function subtreeHeight(index: CategoryIndex, id: string): number {
  const childrenOf = new Map<string, string[]>();
  index.forEach((node) => {
    if (node.parentId) childrenOf.set(node.parentId, [...(childrenOf.get(node.parentId) ?? []), node.id]);
  });
  const walk = (nodeId: string, seen: Set<string>): number => {
    if (seen.has(nodeId)) throw new Error('Category hierarchy contains a cycle.');
    const next = new Set(seen).add(nodeId);
    return 1 + Math.max(0, ...(childrenOf.get(nodeId) ?? []).map((child) => walk(child, next)));
  };
  return walk(id, new Set());
}

/** True when candidate is the node itself or sits anywhere below it. */
export function isSelfOrDescendant(index: CategoryIndex, nodeId: string, candidateId: string): boolean {
  let cursor: string | null = candidateId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    if (cursor === nodeId) return true;
    seen.add(cursor);
    cursor = index.get(cursor)?.parentId ?? null;
  }
  return false;
}

export type MoveCheck = { ok: true } | { ok: false; reason: 'SELF_OR_DESCENDANT' | 'TOO_DEEP' | 'PARENT_MISSING' };

/** Whether moving nodeId under newParentId (null = root) keeps the tree valid. */
export function checkMove(index: CategoryIndex, nodeId: string, newParentId: string | null): MoveCheck {
  if (newParentId === null) return { ok: true };
  if (!index.has(newParentId)) return { ok: false, reason: 'PARENT_MISSING' };
  if (isSelfOrDescendant(index, nodeId, newParentId)) return { ok: false, reason: 'SELF_OR_DESCENDANT' };
  const deepest = depthOf(index, newParentId) + subtreeHeight(index, nodeId);
  return deepest > MAX_CATEGORY_DEPTH ? { ok: false, reason: 'TOO_DEEP' } : { ok: true };
}
