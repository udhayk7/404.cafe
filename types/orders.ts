import type { OrderFulfillmentType, OrderStatus, PaymentGatewayStatus, Json } from '@/types/database';

export interface OrderTrackingCustomisation {
  group_name: string;
  option_name: string;
  price_delta: number;
}

export interface OrderTrackingItem {
  id: string;
  product_name: string;
  variant_name: string;
  unit_price: number;
  quantity: number;
  customisations: OrderTrackingCustomisation[] | Json;
  item_total: number;
}

export interface OrderTrackingDetails {
  id: string;
  tracking_token: string;
  order_token: string;
  order_type: OrderFulfillmentType;
  status: OrderStatus;
  customer_name: string;
  subtotal: number;
  is_tax_applied: boolean;
  tax_rate_applied_snapshot: number;
  tax_amount: number;
  is_packaging_fee_applied: boolean;
  packaging_fee: number;
  delivery_fee: number;
  discount_amount: number;
  total_amount: number;
  notes: string | null;
  estimated_prep_time_minutes: number;
  estimated_ready_at: string | null;
  created_at: string;
  placed_at: string | null;
  accepted_at: string | null;
  prep_started_at: string | null;
  ready_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  updated_at: string;
  payment_status: PaymentGatewayStatus | 'PAID' | 'FAILED' | 'PENDING' | 'USER_DROPPED' | null;
  payment_method: string | null;
  items: OrderTrackingItem[];
}

export interface OrderLookupRequest {
  orderToken: string;
  phone: string;
}

export interface OrderLookupResponse {
  success: boolean;
  tracking_token?: string;
  message?: string;
}

export interface RecentOrderStorageItem {
  orderToken: string;
  trackingToken: string;
  createdAt: string;
  totalAmount: number;
  itemCount: number;
  status?: OrderStatus;
}
