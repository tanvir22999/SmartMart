import { apiRequest } from './api-client';

export type ProductReviewStatus = 'PENDING' | 'ACTIVE' | 'REJECTED';

export interface ReviewProduct {
  id: string;
  nameEn: string;
  nameBn: string | null;
  model: string | null;
  status: ProductReviewStatus;
  attributes: Record<string, unknown> | null;
  createdAt: string;
  category: { id: string; nameEn: string } | null;
  brand: { id: string; name: string } | null;
  variants: Array<{
    id: string;
    variantKey: string;
    gtin: string | null;
    attributes: Record<string, unknown> | null;
  }>;
}

/** Existing admin endpoints: GET /admin/products and POST /admin/products/:id/decision. */
export const adminCatalogueApi = {
  listProducts: (status: ProductReviewStatus) =>
    apiRequest<ReviewProduct[]>(`/admin/products?status=${status}`),

  approveProduct: (id: string) =>
    apiRequest<{ id: string; status: ProductReviewStatus }>(`/admin/products/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: { decision: 'APPROVE' },
    }),

  rejectProduct: (id: string, reason: string) =>
    apiRequest<{ id: string; status: ProductReviewStatus }>(`/admin/products/${encodeURIComponent(id)}/decision`, {
      method: 'POST',
      body: { decision: 'REJECT', reason },
    }),
};

/** Row of GET /admin/categories (flat list; the tree is built on the client). */
export interface AdminCategory {
  id: string;
  parentId: string | null;
  nameEn: string;
  nameBn: string;
  slug: string;
  isActive: boolean;
  isRestricted: boolean;
  isPerishable: boolean;
  sortOrder: number;
  productCount: number;
  childCount: number;
  sellerCount: number;
  deletable: boolean;
}

export interface CategoryInput {
  nameEn: string;
  nameBn: string;
  slug: string;
  parentId?: string;
  isPerishable: boolean;
  isRestricted: boolean;
  sortOrder: number;
}

export type CategoryUpdate = Partial<
  Pick<CategoryInput, 'nameEn' | 'nameBn' | 'isPerishable' | 'isRestricted' | 'sortOrder'> & { isActive: boolean }
>;

export const adminCategoriesApi = {
  list: () => apiRequest<AdminCategory[]>('/admin/categories'),
  create: (input: CategoryInput) =>
    apiRequest<{ id: string }>('/admin/categories', { method: 'POST', body: input }),
  update: (id: string, patch: CategoryUpdate) =>
    apiRequest<{ id: string }>(`/admin/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  remove: (id: string) =>
    apiRequest<void>(`/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
