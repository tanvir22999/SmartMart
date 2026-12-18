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
