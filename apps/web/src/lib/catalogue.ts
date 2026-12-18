import { apiRequest } from './api-client';

export type Condition = 'NEW' | 'USED' | 'REFURBISHED' | 'OPEN_BOX';
export type OfferLabel = 'CHEAPEST' | 'LOWEST_TOTAL' | 'NEAREST' | 'BEST_RATED';

export interface SearchParams {
  q?: string;
  categoryId?: string;
  brandId?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: Condition;
  inStock?: boolean;
  sort?: 'relevance' | 'price' | 'distance';
  lat?: number;
  lng?: number;
  radiusKm?: number;
  page?: number;
  pageSize?: number;
}

export interface ProductSummary {
  productId: string;
  nameEn: string;
  nameBn: string | null;
  model: string | null;
  brand: string | null;
  category: { id: string; nameEn: string; nameBn: string };
  shopCount: number;
  lowestPrice: number;
  nearestDistanceKm: number | null;
  inStock: boolean;
}

export interface SearchResult {
  items: ProductSummary[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Offer {
  listingId: string;
  productId: string;
  variantId: string;
  title: string;
  productName: { id: string; nameEn: string; nameBn: string | null; model: string | null };
  variant: { key: string; attributes: Record<string, unknown> };
  shop: { id: string; name: string; slug: string };
  branch: { id: string; name: string; area: string; district: string; addressLine: string; distanceKm: number | null } | null;
  condition: Condition;
  price: number;
  regularPrice: number;
  discountPercent: number;
  inStock: boolean;
  warranty: string | null;
  returnDays: number | null;
  total: number | null;
  labels: OfferLabel[];
  rankingScore?: number | null;
}

export interface ProductDetail {
  id: string;
  nameEn: string;
  nameBn: string | null;
  model: string | null;
  description: string | null;
  attributes: Record<string, unknown>;
  category: { id: string; nameEn: string; nameBn: string };
  brand: { id: string; name: string; nameBn: string | null } | null;
  variants: { id: string; variantKey: string; attributes: Record<string, unknown> }[];
}

export interface CategoryAttribute {
  key: string;
  labelEn: string;
  labelBn: string;
  dataType: 'TEXT' | 'NUMBER' | 'BOOLEAN';
  unit: string | null;
  isRequired: boolean;
  isVariant: boolean;
}

export interface BrandOption {
  id: string;
  name: string;
  nameBn: string | null;
}

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  attributes: CategoryAttribute[];
  children: CategoryNode[];
}

/** Builds a query string, skipping empty values. */
export function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const searchProducts = (params: SearchParams) =>
  apiRequest<SearchResult>(`/search/products${toQuery({ ...params })}`);

export const getProduct = (id: string) => apiRequest<ProductDetail>(`/products/${id}`);

export const getOffers = (
  id: string,
  loc?: { lat: number; lng: number },
  sort: 'price' | 'distance' | 'balanced' = 'price',
  distanceWeightTakaPerKm = 10,
  limits: { maxPrice?: number; maxDistanceKm?: number } = {},
) => apiRequest<{ items: Offer[]; availability?: 'IN_STOCK' | 'NO_NEARBY_STOCK'; preorderAvailable?: boolean; message?: string }>(
  `/products/${id}/offers${toQuery({ ...loc, sort, distanceWeightTakaPerKm, ...limits })}`,
);

export const compareListings = (listingIds: string[], loc?: { lat: number; lng: number }) =>
  apiRequest<{ items: Offer[]; differentProducts: boolean }>('/compare', {
    method: 'POST',
    body: { listingIds, ...loc },
  });

export const getCategories = (lang: 'bn' | 'en') => apiRequest<CategoryNode[]>(`/categories?lang=${lang}`);
export const getBrands = (q?: string) => apiRequest<BrandOption[]>(`/brands${q ? `?q=${encodeURIComponent(q)}` : ''}`);

export function flattenCategories(nodes: CategoryNode[], depth = 0): { id: string; name: string; depth: number }[] {
  return nodes.flatMap((node) => [{ id: node.id, name: node.name, depth }, ...flattenCategories(node.children, depth + 1)]);
}

// ---- Seller ----

export interface MyListing {
  id: string;
  sku: string;
  title: string;
  condition: Condition;
  regularPrice: string;
  salePrice: string | null;
  effectivePrice: number;
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  variant: { id: string; product: { id: string; nameEn: string; nameBn: string | null; status: string } };
  stock: { branchId: string; onHand: number; reserved: number; available: number }[];
}

export interface CatalogCandidate {
  id: string;
  nameEn: string;
  nameBn: string | null;
  variants: { id: string; variantKey: string }[];
}

export interface CreateListingPayload {
  variantId?: string;
  newProduct?: { nameEn: string; nameBn?: string; categoryId: string };
  condition: Condition;
  regularPrice: number;
  salePrice?: number;
  purchaseCost?: number;
  warranty?: string;
  stock: { branchId: string; quantity: number }[];
  publish?: boolean;
}

export interface MyBranch {
  id: string;
  name: string;
  area: string;
  deliveryAvailable?: boolean;
  openingHours?: BranchOpeningHourInput[];
  closures?: { startsAt: string; endsAt: string; reason: string | null }[];
}

export interface BranchOpeningHourInput { dayOfWeek: number; isClosed: boolean; opensAt?: string; closesAt?: string }
export interface BranchClosureInput { startsAt: string; endsAt: string; reason?: string }
export const updateBranchSchedule = (branchId: string, payload: { openingHours: BranchOpeningHourInput[]; closures?: BranchClosureInput[]; deliveryAvailable?: boolean }) =>
  apiRequest(`/seller/business/branches/${branchId}/schedule`, { method: 'PATCH', body: payload });

export const listMyListings = (status?: string, page = 1) =>
  apiRequest<{ items: MyListing[]; page: number; pageSize: number; total: number }>(
    `/seller/listings${toQuery({ status, page })}`,
  );

export const matchCatalog = (name: string) =>
  apiRequest<{ exact: boolean; candidates: CatalogCandidate[] }>(`/seller/catalog/match${toQuery({ name })}`);

export const createListing = (payload: CreateListingPayload) =>
  apiRequest<{ listing: MyListing; published: boolean; notPublishedReason: string | null }>('/seller/listings', {
    method: 'POST',
    body: payload,
  });

export const updateListingPrice = (id: string, regularPrice: number, salePrice: number | null) =>
  apiRequest<MyListing>(`/seller/listings/${id}`, { method: 'PATCH', body: { regularPrice, salePrice } });

export const setListingActive = (id: string, active: boolean) =>
  apiRequest<MyListing>(`/seller/listings/${id}/status`, { method: 'POST', body: { active } });

export const archiveListing = (id: string) => apiRequest<void>(`/seller/listings/${id}`, { method: 'DELETE' });

export async function getMyBranches(): Promise<MyBranch[]> {
  const business = await apiRequest<{ shops: { branches: MyBranch[] }[] }>('/seller/business');
  return business.shops.flatMap((shop) => shop.branches);
}
