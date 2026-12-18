import { apiRequest } from './api-client';

export type StockAdjustmentKind = 'PURCHASE' | 'COUNT_CORRECTION' | 'RETURN';
export type StockMovementType = 'OPENING' | 'ADJUSTMENT' | 'WRITE_OFF' | 'SALE' | 'SALE_OFFLINE' | 'RETURN' | 'RESERVE' | 'RELEASE';

export interface SellerInventoryItem {
  id: string;
  listingId: string;
  branchId: string;
  onHand: number;
  reserved: number;
  available: number;
  lowStockThreshold: number;
  lowStockAlertActive: boolean;
  stockStatus: 'AVAILABLE' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  updatedAt: string;
  branch: { id: string; name: string; area: string; district: string };
  listing: {
    id: string;
    sku: string;
    title: string;
    status: string;
    regularPrice: number;
    salePrice: number | null;
    variant: { product: { nameEn: string; nameBn: string | null } };
  };
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  onHandDelta: number;
  reservedDelta: number;
  onHandBefore: number;
  onHandAfter: number;
  reason: string | null;
  source: string;
  actorId: string | null;
  createdAt: string;
}


export interface OfflineSaleInput {
  branchId: string;
  reference: string;
  items: Array<{ inventoryId: string; quantity: number; unitPrice?: number }>;
}

export interface OfflineSaleResult {
  sale: {
    id: string;
    totalAmount: string | number;
    soldAt: string;
    lines: Array<{ inventoryId: string; productName: string; sku: string; quantity: string | number; unitPrice: string | number; lineTotal: string | number }>;
  };
  replayed: boolean;
  items: Array<{ inventoryId: string; onHandAfter: number; reserved: number; availableAfter: number }>;
}


export interface SellerOfflineSale {
  id: string;
  status: 'COMPLETED' | 'VOIDED';
  totalAmount: string | number;
  soldAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  branch: { name: string };
  lines: Array<{ id: string; productName: string; sku: string; quantity: string | number; unitPrice: string | number; lineTotal: string | number }>;
}

export interface OfflineSalesFilters {
  from?: string;
  to?: string;
  product?: string;
  branchId?: string;
  page?: number;
  pageSize?: number;
}

export interface OfflineSalesResponse {
  items: SellerOfflineSale[];
  total: number;
  page: number;
  pageSize: number;
  totals: {
    recordCount: number;
    completedCount: number;
    voidedCount: number;
    completedAmount: number;
    voidedAmount: number;
  };
}

export const listSellerOfflineSales = (filters: OfflineSalesFilters = {}) => {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.product) params.set('product', filters.product);
  if (filters.branchId) params.set('branchId', filters.branchId);
  params.set('page', String(filters.page ?? 1));
  params.set('pageSize', String(filters.pageSize ?? 20));
  return apiRequest<OfflineSalesResponse>(
    '/seller/inventory/offline-sales?' + params.toString(),
  );
};

export const voidSellerOfflineSale = (saleId: string, reason: string) =>
  apiRequest<{ sale: SellerOfflineSale; replayed: boolean }>(
    '/seller/inventory/offline-sales/' + encodeURIComponent(saleId) + '/void',
    { method: 'PATCH', body: { reason } },
  );

export const recordOfflineSale = (input: OfflineSaleInput) =>
  apiRequest<OfflineSaleResult>('/seller/inventory/offline-sales', {
    method: 'POST',
    body: input,
  });

export const listSellerInventory = (branchId?: string) =>
  apiRequest<{ items: SellerInventoryItem[]; lowStockThreshold: number; page: number; pageSize: number; total: number }>(
    `/seller/inventory${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`,
  );

export const adjustSellerStock = (input: {
  listingId: string;
  branchId: string;
  movement: StockAdjustmentKind;
  quantityDelta: number;
  reason: string;
}) =>
  apiRequest<{ inventory: SellerInventoryItem; movementId: string; replayed: boolean }>('/seller/inventory/adjust', {
    method: 'POST',
    body: { ...input, operationId: crypto.randomUUID() },
  });

export const writeOffSellerStock = (input: {
  listingId: string;
  branchId: string;
  quantity: number;
  reason: string;
}) =>
  apiRequest<{ inventory: SellerInventoryItem; movementId: string; replayed: boolean }>('/seller/inventory/write-off', {
    method: 'POST',
    body: { ...input, operationId: crypto.randomUUID() },
  });

export const getSellerStockMovements = (inventoryId: string, filters: StockMovementFilters = {}) =>
  apiRequest<{ inventoryId: string; items: StockMovement[]; page: number; pageSize: number; total: number }>(
    '/seller/inventory/' + encodeURIComponent(inventoryId) + '/movements' + stockMovementQuery(filters),
  );

export const updateSellerLowStockThreshold = (inventoryId: string, threshold: number) =>
  apiRequest<{ inventoryId: string; lowStockThreshold: number; lowStockAlertActive: boolean }>(
    `/seller/inventory/${encodeURIComponent(inventoryId)}/threshold`,
    { method: 'PATCH', body: { threshold } },
  );

export interface StockMovementFilters { type?: StockMovementType; from?: string; to?: string }

function stockMovementQuery(filters: StockMovementFilters = {}) {
  const params = new URLSearchParams();
  if (filters.type) params.set('type', filters.type);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  const query = params.toString();
  return query ? '?' + query : '';
}

export const exportSellerStockMovements = (inventoryId: string, filters: StockMovementFilters = {}) =>
  apiRequest<{ filename: string; count: number; csv: string }>(
    '/seller/inventory/' + encodeURIComponent(inventoryId) + '/movements/export' + stockMovementQuery(filters),
  );