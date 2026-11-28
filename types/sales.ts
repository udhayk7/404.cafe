// ============================================================================
// 404.cafe — Sales Reporting & Financial Metrics Types (Stage 10)
// Module: types/sales.ts
// ============================================================================

export type SalesPeriod =
  | "today"
  | "yesterday"
  | "7days"
  | "30days"
  | "this_month"
  | "previous_month"
  | "custom";

export interface HourlySalesStat {
  hour: string; // "14:00"
  label: string; // "2 PM"
  revenue: number;
  orderCount: number;
}

export interface DailySalesStat {
  date: string; // "YYYY-MM-DD"
  label: string; // "Nov 21"
  grossSales: number;
  netSales: number;
  refunds: number;
  orderCount: number;
}

export interface PaymentMethodStat {
  method: string;
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface OrderStatusStat {
  status: string;
  count: number;
  totalAmount: number;
}

export interface SalesMetrics {
  grossSales: number;
  netSales: number;
  totalRefunds: number;
  refundCount: number;
  totalDiscounts: number;
  paidOrdersCount: number;
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  pendingOrdersCount: number;
  averageOrderValue: number; // Gross AOV: grossSales / paidOrdersCount
  netAverageOrderValue: number; // Net AOV: netSales / activePaidOrdersCount
  aovMethodology: string; // Explanatory methodology text
  taxCollected: number;
  packagingFeesCollected: number;
  paymentGatewayFees: number; // Recorded or estimated gateway fees
  recordedGatewayFees: number; // Actual recorded gateway fees from payments table
  estimatedGatewayFees: number; // Calculated estimate based on configurable rate
  gatewayFeeRatePercent: number; // Configurable rate (default 2.36%)
  isGatewayFeeEstimated: boolean; // True if using estimated rate because recorded fees are 0
  hourlySalesVelocity: HourlySalesStat[];
  dailySalesTrend: DailySalesStat[];
  paymentMethodBreakdown: PaymentMethodStat[];
  orderStatusBreakdown: OrderStatusStat[];
}

export interface SalesFilter {
  period: SalesPeriod;
  startDate?: string;
  endDate?: string;
}
