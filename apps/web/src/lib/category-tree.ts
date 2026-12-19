import type { AdminCategory } from './admin-catalogue';

/** SRS FR-ADM-010: categories may be at most three levels deep. */
export const MAX_CATEGORY_DEPTH = 3;

export interface CategoryTreeNode extends AdminCategory {
  depth: number;
  children: CategoryTreeNode[];
}

/** Builds the tree (sorted as given); orphans whose parent is missing become roots. */
export function buildCategoryTree(flat: AdminCategory[]): CategoryTreeNode[] {
  const byId = new Map<string, CategoryTreeNode>();
  flat.forEach((c) => byId.set(c.id, { ...c, depth: 1, children: [] }));
  const roots: CategoryTreeNode[] = [];
  flat.forEach((c) => {
    const node = byId.get(c.id)!;
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    (parent ? parent.children : roots).push(node);
  });
  const setDepth = (nodes: CategoryTreeNode[], depth: number) =>
    nodes.forEach((n) => {
      n.depth = depth;
      setDepth(n.children, depth + 1);
    });
  setDepth(roots, 1);
  return roots;
}

export function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)]);
}

/** A subcategory can be added under an active, unrestricted category above the depth limit. */
export function canAddChild(node: CategoryTreeNode) {
  return node.depth < MAX_CATEGORY_DEPTH && node.isActive && !node.isRestricted;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const isValidSlug = (slug: string) => slug.length <= 80 && SLUG.test(slug);

/** Suggests a slug from an English name; Bangla-only names need a manual slug. */
export function suggestSlug(nameEn: string) {
  return nameEn
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Number of levels in the subtree under a node, counting the node itself. */
export function subtreeHeight(node: CategoryTreeNode): number {
  return 1 + Math.max(0, ...node.children.map(subtreeHeight));
}

/**
 * Categories a node may be moved under (top level is added by the caller): active, unrestricted,
 * not the node or its descendants, and shallow enough that the moved subtree stays within 3 levels.
 */
export function validParents(tree: CategoryTreeNode[], node: CategoryTreeNode): CategoryTreeNode[] {
  const own = new Set(flattenTree([node]).map((n) => n.id));
  const height = subtreeHeight(node);
  return flattenTree(tree).filter(
    (c) => !own.has(c.id) && c.isActive && !c.isRestricted && c.depth + height <= MAX_CATEGORY_DEPTH,
  );
}

/** Sibling ids in display order after moving one entry up or down; null when it cannot move. */
export function reorderedIds(siblings: CategoryTreeNode[], id: string, direction: -1 | 1): string[] | null {
  const ids = siblings.map((s) => s.id);
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

/** Leaf categories that can receive moved products. */
export function productTargets(tree: CategoryTreeNode[], excludeId: string): CategoryTreeNode[] {
  return flattenTree(tree).filter((c) => c.id !== excludeId && c.isActive && !c.isRestricted && c.children.length === 0);
}
