import { apiRequest } from './api-client';

export type DeliveryMethod = 'HOME_DELIVERY' | 'PICKUP' | 'LOCAL_DELIVERY' | 'COURIER';

export interface DeliveryZone {
  id: string;
  method: DeliveryMethod;
  district: string;
  area: string;
  deliveryFee: string;
  freeDeliveryThreshold: string | null;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
  isActive: boolean;
}

export interface DeliveryInventoryItem {
  inventoryId: string;
  sku: string;
  title: string;
  productNameEn: string;
  productNameBn: string | null;
  blockedMethods: DeliveryMethod[];
}

export interface DeliverySettingsPayload {
  methods: DeliveryMethod[];
  defaultFreeDeliveryThreshold: string | null;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
  zones: Array<Omit<DeliveryZone, 'id'>>;
  productExceptions: Array<{
    inventoryId: string;
    blockedMethods: DeliveryMethod[];
  }>;
}

export interface DeliverySettingsResponse {
  branchId: string;
  deliveryAvailable: boolean;
  settings: {
    methods: DeliveryMethod[];
    defaultFreeDeliveryThreshold: string | null;
    estimatedMinMinutes: number | null;
    estimatedMaxMinutes: number | null;
    zones: DeliveryZone[];
  };
  inventoryItems: DeliveryInventoryItem[];
}

export const getBranchDeliverySettings = (branchId: string) =>
  apiRequest<DeliverySettingsResponse>(
    `/seller/business/branches/${encodeURIComponent(branchId)}/delivery-settings`,
  );

export const updateBranchDeliverySettings = (
  branchId: string,
  payload: DeliverySettingsPayload,
) =>
  apiRequest<DeliverySettingsResponse>(
    `/seller/business/branches/${encodeURIComponent(branchId)}/delivery-settings`,
    { method: 'PATCH', body: payload },
  );
