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
