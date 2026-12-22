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
  attributeCount: number;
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
  Pick<CategoryInput, 'nameEn' | 'nameBn' | 'isPerishable' | 'isRestricted' | 'sortOrder'> & {
    isActive: boolean;
    /** A category id moves it there; null makes it a top-level category. */
    parentId: string | null;
  }
>;

const enc = encodeURIComponent;

export const adminCategoriesApi = {
  list: () => apiRequest<AdminCategory[]>('/admin/categories'),
  create: (input: CategoryInput) => apiRequest<{ id: string }>('/admin/categories', { method: 'POST', body: input }),
  update: (id: string, patch: CategoryUpdate) =>
    apiRequest<{ id: string }>(`/admin/categories/${enc(id)}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => apiRequest<void>(`/admin/categories/${enc(id)}`, { method: 'DELETE' }),
  reorder: (parentId: string | null, orderedIds: string[]) =>
    apiRequest<{ orderedIds: string[] }>('/admin/categories/reorder', { method: 'POST', body: { parentId, orderedIds } }),
  moveProducts: (id: string, targetCategoryId: string) =>
    apiRequest<{ moved: number }>(`/admin/categories/${enc(id)}/move-products`, { method: 'POST', body: { targetCategoryId } }),
};

export interface AdminBrand {
  id: string;
  name: string;
  nameBn: string | null;
  isActive: boolean;
  productCount: number;
}

export const adminBrandsApi = {
  list: (q?: string) => apiRequest<AdminBrand[]>(`/admin/brands${q ? `?q=${enc(q)}` : ''}`),
  create: (input: { name: string; nameBn?: string }) => apiRequest<AdminBrand>('/admin/brands', { method: 'POST', body: input }),
  update: (id: string, patch: { name?: string; nameBn?: string; isActive?: boolean }) =>
    apiRequest<AdminBrand>(`/admin/brands/${enc(id)}`, { method: 'PATCH', body: patch }),
  merge: (id: string, targetId: string) =>
    apiRequest<{ movedProducts: number }>(`/admin/brands/${enc(id)}/merge`, { method: 'POST', body: { targetId } }),
};

export type AttributeDataType = 'TEXT' | 'NUMBER' | 'BOOLEAN';

export interface AdminAttribute {
  id: string;
  categoryId: string;
  key: string;
  labelEn: string;
  labelBn: string;
  dataType: AttributeDataType;
  unit: string | null;
  isRequired: boolean;
  isVariant: boolean;
}

export interface AttributeInput {
  key: string;
  labelEn: string;
  labelBn: string;
  dataType: AttributeDataType;
  unit?: string;
  isRequired: boolean;
  isVariant: boolean;
}

export type AttributeUpdate = Partial<Omit<AttributeInput, 'key'>>;

export const adminAttributesApi = {
  list: (categoryId: string) => apiRequest<AdminAttribute[]>(`/admin/categories/${enc(categoryId)}/attributes`),
  create: (categoryId: string, input: AttributeInput) =>
    apiRequest<AdminAttribute>(`/admin/categories/${enc(categoryId)}/attributes`, { method: 'POST', body: input }),
  update: (id: string, patch: AttributeUpdate) =>
    apiRequest<AdminAttribute>(`/admin/attributes/${enc(id)}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => apiRequest<void>(`/admin/attributes/${enc(id)}`, { method: 'DELETE' }),
};
