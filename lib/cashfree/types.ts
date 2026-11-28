// ============================================================================
// 404.cafe — Cashfree Payment Gateway Type Definitions (Stage 5B)
// API Version: 2023-08-01
// Module: lib/cashfree/types.ts
// ============================================================================

export type CashfreeEnvironment = "SANDBOX" | "PRODUCTION";

export interface CashfreeConfig {
  appId: string;
  secretKey: string;
  environment: CashfreeEnvironment;
  apiVersion: string;
  appUrl: string;
  webhookSecret?: string;
}

/**
 * Parameters for creating an order in Cashfree PG (POST /orders).
 *
 * Identifier Mapping:
 * - merchantOrderId: 404.cafe internal reference sent in the payload as 'order_id' (e.g. order_404_...).
 * - customerDetails: Customer identification for the payment session.
 */
export interface CreateCashfreeOrderParams {
  merchantOrderId: string; // Sent as 'order_id' to Cashfree PG
  orderId?: string; // Alias for backward compatibility
  orderAmount: number; // In standard Rupees (e.g. 199.00)
  orderCurrency?: string; // Default: 'INR'
  customerDetails: {
    customerId: string;
    customerPhone: string;
    customerName: string;
    customerEmail?: string;
  };
  orderMeta?: {
    returnUrl?: string;
    notifyUrl?: string;
    paymentMethods?: string;
  };
  orderNote?: string;
}

/**
 * Response received from Cashfree PG Create Order / Get Order (API Version 2023-08-01).
 *
 * Identifier Distinction:
 * - cf_order_id: Cashfree gateway's internal unique system order ID.
 * - order_id: Merchant's unique order reference supplied during creation.
 */
export interface CashfreeOrderResponse {
  cf_order_id: string | number;
  order_id: string;
  entity: string;
  order_currency: string;
  order_amount: number;
  order_status: "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED";
  payment_session_id: string;
  order_expiry_time?: string;
  customer_details?: {
    customer_id: string;
    customer_name: string | null;
    customer_email: string | null;
    customer_phone: string;
  };
  order_meta?: {
    return_url: string | null;
    notify_url: string | null;
    payment_methods: string | null;
  };
}

/**
 * Individual payment transaction attempt returned by Cashfree PG (GET /orders/{order_id}/payments).
 * An order can have multiple payment attempts if earlier attempts failed or were dropped.
 */
export interface CashfreePaymentItem {
  cf_payment_id: string | number;
  order_id: string;
  entity: string;
  payment_currency: string;
  payment_amount: number;
  payment_time: string;
  payment_status: "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED" | "CANCELLED";
  payment_message?: string;
  bank_reference?: string;
  auth_id?: string | null;
  payment_method?: Record<string, any>;
  payment_group?: string;
}

/**
 * Structured record of an individual payment attempt stored in payments.payment_attempts JSONB.
 */
export interface PaymentAttemptRecord {
  cf_payment_id: string;
  payment_status: "SUCCESS" | "FAILED" | "USER_DROPPED" | "PENDING" | "CANCELLED";
  payment_amount: number;
  payment_currency?: string;
  payment_method?: string | null;
  payment_message?: string | null;
  created_at: string;
}

/**
 * Verified Cashfree Webhook Payload structure.
 */
export interface CashfreeWebhookPayload {
  data: {
    order: {
      order_id: string; // The merchant_order_id
      order_amount: number;
      order_currency: string;
      order_tags?: Record<string, any> | null;
    };
    payment: {
      cf_payment_id: string | number;
      payment_status: "SUCCESS" | "FAILED" | "USER_DROPPED" | "PENDING" | "CANCELLED";
      payment_amount: number;
      payment_currency: string;
      payment_message?: string;
      payment_time: string;
      bank_reference?: string | null;
      auth_id?: string | null;
      payment_method?: Record<string, any>;
      payment_group?: string;
    };
    customer_details?: {
      customer_id?: string;
      customer_name?: string | null;
      customer_email?: string | null;
      customer_phone?: string;
    };
    error_details?: {
      error_code?: string;
      error_description?: string;
      error_reason?: string;
      error_source?: string;
    };
    payment_gateway_details?: {
      gateway_name?: string;
      gateway_order_id?: string;
      gateway_payment_id?: string;
      gateway_order_reference_id?: string;
      gateway_settlement?: string;
    };
  };
  event_time: string;
  type:
    | "PAYMENT_SUCCESS_WEBHOOK"
    | "PAYMENT_FAILED_WEBHOOK"
    | "PAYMENT_USER_DROPPED_WEBHOOK"
    | "ORDER_EXPIRED_WEBHOOK"
    | "ORDER_TERMINATED_WEBHOOK"
    | string;
}

export interface CreateOrderApiRequest {
  orderType: "dine_in" | "takeaway";
  customer: {
    name: string;
    phone: string;
    email?: string;
    notes?: string;
  };
  items: Array<{
    productId: string;
    variantId: string;
    quantity: number;
    customisationOptionIds?: string[];
  }>;
  idempotencyKey?: string;
}

export interface CreateOrderApiResponse {
  success: boolean;
  orderId?: string; // 404.cafe internal order UUID
  orderToken?: string; // #A-01
  trackingToken?: string; // Guest order tracking token
  merchantOrderId?: string; // Merchant order ID sent to Cashfree (order_404_...)
  cfOrderId?: string; // Cashfree's internal order ID
  paymentSessionId?: string; // Cashfree payment session token
  amount?: number;
  currency?: string;
  environment?: CashfreeEnvironment;
  alreadyPaid?: boolean;
  reusedSession?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface VerifyPaymentApiResponse {
  success: boolean;
  orderId?: string;
  orderToken?: string;
  trackingToken?: string;
  merchantOrderId?: string;
  cfOrderId?: string;
  status?: "PAID" | "PENDING" | "ATTEMPT_FAILED" | "FAILED" | "USER_DROPPED" | "CANCELLED" | "EXPIRED" | "REVIEW_REQUIRED";
  canRetry?: boolean;
  amount?: number;
  currency?: string;
  customerName?: string;
  alreadyConfirmed?: boolean;
  message?: string;
  error?: string;
}
