import type { OrderFulfillmentType, OrderStatus, Json } from "@/types/database";

export interface KitchenCustomisation {
  name: string;
  isExclusion: boolean;
  isAddon: boolean;
  priceDelta?: number;
}

export interface KitchenOrderItem {
  id: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
  customisations: KitchenCustomisation[];
  rawCustomisations: Json;
}

export interface KitchenOrder {
  id: string;
  trackingToken: string;
  orderToken: string;
  orderType: OrderFulfillmentType;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  notes: string | null;
  subtotal: number;
  totalAmount: number;
  estimatedPrepTimeMinutes: number;
  estimatedReadyAt: string | null;
  createdAt: string;
  placedAt: string | null;
  acceptedAt: string | null;
  prepStartedAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  updatedAt: string;
  items: KitchenOrderItem[];
}

export interface KitchenSummaryCounts {
  totalActive: number;
  placed: number;
  accepted: number;
  preparing: number;
  ready: number;
  completedToday: number;
}

export interface KitchenSettings {
  outletId: string;
  storeName: string;
  isOrderingPaused: boolean;
  pauseReason: string | null;
  autoResumeAt: string | null;
  defaultEstimatedWaitTimeMinutes: number;
  currentWaitTimeOverrideMinutes: number | null;
}
