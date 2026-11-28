// ============================================================================
// 404.cafe — Official Cashfree Payment Gateway API Wrapper (Stage 5B)
// API Version: 2023-08-01
// Module: lib/cashfree/client.ts
// ============================================================================

import type {
  CashfreeConfig,
  CashfreeEnvironment,
  CreateCashfreeOrderParams,
  CashfreeOrderResponse,
  CashfreePaymentItem,
} from "./types";

const DEFAULT_API_VERSION = "2023-08-01";
const SANDBOX_BASE_URL = "https://sandbox.cashfree.com/pg";
const PRODUCTION_BASE_URL = "https://api.cashfree.com/pg";

/**
 * Retrieves Cashfree runtime configuration from environment variables.
 * Enforces that secrets are loaded only in server-side execution contexts.
 */
export function getCashfreeConfig(
  overrides?: Partial<CashfreeConfig>
): CashfreeConfig {
  const appId = overrides?.appId || process.env.CASHFREE_APP_ID || "";
  const secretKey = overrides?.secretKey || process.env.CASHFREE_SECRET_KEY || "";
  const rawEnv = (overrides?.environment || process.env.CASHFREE_ENVIRONMENT || "SANDBOX").toUpperCase();
  const environment: CashfreeEnvironment = rawEnv === "PRODUCTION" ? "PRODUCTION" : "SANDBOX";
  const apiVersion = overrides?.apiVersion || process.env.CASHFREE_API_VERSION || DEFAULT_API_VERSION;
  const appUrl =
    overrides?.appUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  const webhookSecret = overrides?.webhookSecret || process.env.CASHFREE_WEBHOOK_SECRET || secretKey;

  return {
    appId,
    secretKey,
    environment,
    apiVersion,
    appUrl: appUrl.replace(/\/$/, ""),
    webhookSecret,
  };
}

/**
 * Returns the base Cashfree PG API URL based on active environment.
 */
export function getCashfreeBaseUrl(environment: CashfreeEnvironment): string {
  return environment === "PRODUCTION" ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL;
}

/**
 * Asserts that required Cashfree credentials are present.
 * Throws a sanitized error without exposing partial secrets.
 */
function assertCashfreeCredentials(config: CashfreeConfig): void {
  if (!config.appId || !config.secretKey) {
    throw new Error(
      "Cashfree API credentials are not configured. Please set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in .env.local."
    );
  }
}

/**
 * Creates an order in Cashfree Payment Gateway to generate a payment_session_id.
 *
 * Identifier Distinction:
 * - params.merchantOrderId: Sent in the JSON body as 'order_id' (Cashfree merchant order reference).
 * - Cashfree responds with 'cf_order_id' (Cashfree's internal system ID) and 'order_id' (merchant reference).
 *
 * @param params Order parameters including merchant order reference, amount, customer details
 * @param configOverride Optional credentials override (used in isolated unit/integration tests)
 */
export async function createCashfreeOrder(
  params: CreateCashfreeOrderParams,
  configOverride?: Partial<CashfreeConfig>
): Promise<CashfreeOrderResponse> {
  const config = getCashfreeConfig(configOverride);
  assertCashfreeCredentials(config);

  const merchantOrderId = params.merchantOrderId || params.orderId;
  if (!merchantOrderId) {
    throw new Error("Missing merchant order ID for Cashfree order creation.");
  }

  const baseUrl = getCashfreeBaseUrl(config.environment);
  const endpoint = `${baseUrl}/orders`;

  // Sanitize customer ID: Cashfree requires alphanumeric characters, hyphens, and underscores (max 50 chars)
  const sanitizedCustomerId =
    params.customerDetails.customerId
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 50) || `cust_${Date.now()}`;

  // Build Return URL and Notify URL
  const defaultReturnUrl = `${config.appUrl}/order-confirmed?order_id={order_id}`;
  const defaultNotifyUrl = `${config.appUrl}/api/webhooks/cashfree`;

  const returnUrl = params.orderMeta?.returnUrl || defaultReturnUrl;
  const notifyUrl = params.orderMeta?.notifyUrl || defaultNotifyUrl;

  const payload: Record<string, any> = {
    order_id: merchantOrderId,
    order_amount: Number(params.orderAmount.toFixed(2)),
    order_currency: params.orderCurrency || "INR",
    customer_details: {
      customer_id: sanitizedCustomerId,
      customer_phone: params.customerDetails.customerPhone,
      customer_name: params.customerDetails.customerName,
      customer_email: params.customerDetails.customerEmail || undefined,
    },
    order_meta: {
      return_url: returnUrl,
      notify_url: notifyUrl,
      payment_methods: params.orderMeta?.paymentMethods || undefined,
    },
  };

  if (params.orderNote) {
    payload.order_note = params.orderNote;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": config.apiVersion,
      "x-client-id": config.appId,
      "x-client-secret": config.secretKey,
    },
    body: JSON.stringify(payload),
  });

  const responseBody = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      responseBody?.message ||
      responseBody?.error ||
      `Cashfree Create Order failed with HTTP status ${response.status}`;
    const error: any = new Error(errorMessage);
    error.statusCode = response.status;
    error.code = responseBody?.code;
    error.details = responseBody;
    throw error;
  }

  return responseBody as CashfreeOrderResponse;
}

/**
 * Fetches order details directly from Cashfree server-to-server.
 * Note: Cashfree's endpoint path is GET /orders/{order_id} where {order_id}
 * is the merchant's supplied order identifier (merchantOrderId), NOT cf_order_id.
 *
 * @param merchantOrderId The merchant order identifier (order_404_...)
 * @param configOverride Optional credentials override
 */
export async function getCashfreeOrder(
  merchantOrderId: string,
  configOverride?: Partial<CashfreeConfig>
): Promise<CashfreeOrderResponse> {
  const config = getCashfreeConfig(configOverride);
  assertCashfreeCredentials(config);

  const baseUrl = getCashfreeBaseUrl(config.environment);
  const endpoint = `${baseUrl}/orders/${encodeURIComponent(merchantOrderId)}`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": config.apiVersion,
      "x-client-id": config.appId,
      "x-client-secret": config.secretKey,
    },
  });

  const responseBody = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      responseBody?.message ||
      `Cashfree Get Order failed with HTTP status ${response.status}`;
    const error: any = new Error(errorMessage);
    error.statusCode = response.status;
    error.details = responseBody;
    throw error;
  }

  return responseBody as CashfreeOrderResponse;
}

/**
 * Fetches all transaction/payment attempts for an order session from Cashfree.
 * Note: Cashfree's endpoint path is GET /orders/{order_id}/payments where {order_id}
 * is the merchant's supplied order identifier (merchantOrderId).
 *
 * @param merchantOrderId The merchant order identifier (order_404_...)
 * @param configOverride Optional credentials override
 */
export async function getCashfreeOrderPayments(
  merchantOrderId: string,
  configOverride?: Partial<CashfreeConfig>
): Promise<CashfreePaymentItem[]> {
  const config = getCashfreeConfig(configOverride);
  assertCashfreeCredentials(config);

  const baseUrl = getCashfreeBaseUrl(config.environment);
  const endpoint = `${baseUrl}/orders/${encodeURIComponent(merchantOrderId)}/payments`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": config.apiVersion,
      "x-client-id": config.appId,
      "x-client-secret": config.secretKey,
    },
  });

  const responseBody = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      responseBody?.message ||
      `Cashfree Get Order Payments failed with HTTP status ${response.status}`;
    const error: any = new Error(errorMessage);
    error.statusCode = response.status;
    error.details = responseBody;
    throw error;
  }

  return Array.isArray(responseBody) ? (responseBody as CashfreePaymentItem[]) : [];
}
