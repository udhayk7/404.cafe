// ============================================================================
// 404.cafe — Sales Database & Financial Reporting Service (Stage 10)
// Module: lib/sales/db-service.ts
// Computes authoritative sales, refunds, AOV, and payment distributions
// using cloud-compatible Supabase Admin Client and integer paise financial math
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  SalesMetrics,
  SalesFilter,
  HourlySalesStat,
  DailySalesStat,
  PaymentMethodStat,
  OrderStatusStat,
} from "@/types/sales";
import {
  getDateRangeForPeriod,
  formatHourLabel,
  formatDateLabel,
} from "./date-utils";

function getISTDateString(isoString: string): string {
  const d = new Date(isoString);
  const ist = new Date(d.getTime() + d.getTimezoneOffset() * 60000 + 5.5 * 60 * 60 * 1000);
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, "0");
  const day = String(ist.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getISTHourString(isoString: string): string {
  const d = new Date(isoString);
  const ist = new Date(d.getTime() + d.getTimezoneOffset() * 60000 + 5.5 * 60 * 60 * 1000);
  return `${String(ist.getHours()).padStart(2, "0")}:00`;
}

/**
 * Computes authoritative sales metrics for the given outlet and time period.
 */
export async function getSalesMetricsDb(
  outletId: string,
  filter: SalesFilter,
  isOwner: boolean = false
): Promise<SalesMetrics> {
  const effectivePeriod = isOwner ? filter.period : "today";
  const bounds = getDateRangeForPeriod(
    effectivePeriod,
    filter.startDate,
    filter.endDate
  );

  const startIso = bounds.startIso;
  const endIso = bounds.endIso;
  const startTime = new Date(startIso).getTime();
  const endTime = new Date(endIso).getTime();

  const supabase = createAdminClient();

  // 1. Authoritative Gross Sales on Confirmed/Paid Orders (Payments status = 'SUCCESS')
  const { data: paidOrdersData } = await supabase
    .from("orders")
    .select(`
      id,
      total_amount,
      tax_amount,
      packaging_fee,
      discount_amount,
      status,
      created_at,
      placed_at,
      payments!inner (
        id,
        amount,
        payment_method,
        payment_status,
        paid_at,
        fee_amount,
        tax_amount
      )
    `)
    .eq("outlet_id", outletId)
    .eq("payments.payment_status", "SUCCESS");

  const filteredPaidOrders = (paidOrdersData || []).filter((o: any) => {
    const payments = (o.payments || []).filter((p: any) => p.payment_status === "SUCCESS");
    if (payments.length === 0) return false;
    return payments.some((p: any) => {
      const payTime = p.paid_at
        ? new Date(p.paid_at).getTime()
        : o.placed_at
        ? new Date(o.placed_at).getTime()
        : new Date(o.created_at).getTime();
      return payTime >= startTime && payTime <= endTime;
    });
  });

  let grossSales = 0;
  let taxCollected = 0;
  let packagingFeesCollected = 0;
  let totalDiscounts = 0;
  const paidOrdersCount = filteredPaidOrders.length;

  for (const o of filteredPaidOrders) {
    const successPayments = (o.payments || []).filter((p: any) => p.payment_status === "SUCCESS");
    const paidSum = successPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);
    grossSales += paidSum > 0 ? paidSum : Number(o.total_amount || 0);
    taxCollected += Number(o.tax_amount || 0);
    packagingFeesCollected += Number(o.packaging_fee || 0);
    totalDiscounts += Number(o.discount_amount || 0);
  }

  grossSales = Math.round(grossSales * 100) / 100;
  taxCollected = Math.round(taxCollected * 100) / 100;
  packagingFeesCollected = Math.round(packagingFeesCollected * 100) / 100;
  totalDiscounts = Math.round(totalDiscounts * 100) / 100;

  // 2. Authoritative Successful Refunds & Fully Refunded Order Detection
  const { data: refundData } = await supabase
    .from("refunds")
    .select(`
      id,
      amount,
      status,
      processed_at,
      created_at,
      payment_id,
      payments!inner (
        id,
        order_id,
        orders!inner (
          id,
          outlet_id,
          total_amount
        )
      )
    `)
    .eq("status", "SUCCESS")
    .eq("payments.orders.outlet_id", outletId);

  const filteredRefunds = (refundData || []).filter((r: any) => {
    const refTime = r.processed_at
      ? new Date(r.processed_at).getTime()
      : new Date(r.created_at).getTime();
    return refTime >= startTime && refTime <= endTime;
  });

  let totalRefunds = 0;
  const refundCount = filteredRefunds.length;
  const orderRefundMap = new Map<string, { refunded: number; orderTotal: number }>();

  for (const r of filteredRefunds) {
    const amt = Number(r.amount || 0);
    totalRefunds += amt;
    const orderId = r.payments?.order_id;
    const orderTotal = Number(r.payments?.orders?.total_amount || 0);
    if (orderId) {
      const cur = orderRefundMap.get(orderId) || { refunded: 0, orderTotal };
      cur.refunded += amt;
      orderRefundMap.set(orderId, cur);
    }
  }

  totalRefunds = Math.round(totalRefunds * 100) / 100;
  const refundedOrdersCount = orderRefundMap.size;
  let fullyRefundedOrdersCount = 0;
  for (const { refunded, orderTotal } of orderRefundMap.values()) {
    if (refunded >= orderTotal) {
      fullyRefundedOrdersCount++;
    }
  }

  // Net Realized Sales: Gross Captured Sales minus Successful Refunds
  const netPaise = Math.round(grossSales * 100) - Math.round(totalRefunds * 100);
  const netSales = netPaise / 100;

  // Primary AOV: Gross ticket size across paid transactions
  const averageOrderValue =
    paidOrdersCount > 0 ? Math.round((grossSales / paidOrdersCount) * 100) / 100 : 0;

  // Net AOV: Net realized sales divided by active (non-fully refunded) paid orders
  const activePaidOrdersCount = Math.max(0, paidOrdersCount - fullyRefundedOrdersCount);
  const netAverageOrderValue =
    activePaidOrdersCount > 0 ? Math.round((netSales / activePaidOrdersCount) * 100) / 100 : 0;

  const aovMethodology =
    "Gross AOV = Gross Captured Sales / Paid Orders Count. Net AOV = Net Realized Sales / (Paid Orders - Fully Refunded Orders).";

  // 3. Order Status Breakdown
  const { data: allOrdersInRange } = await supabase
    .from("orders")
    .select("id, status, total_amount, created_at")
    .eq("outlet_id", outletId)
    .gte("created_at", startIso)
    .lte("created_at", endIso);

  const statusMap = new Map<string, { count: number; totalAmount: number }>();
  for (const o of allOrdersInRange || []) {
    const s = o.status;
    const amt = Number(o.total_amount || 0);
    const cur = statusMap.get(s) || { count: 0, totalAmount: 0 };
    cur.count++;
    cur.totalAmount += amt;
    statusMap.set(s, cur);
  }

  const orderStatusBreakdown: OrderStatusStat[] = Array.from(statusMap.entries())
    .map(([status, stats]) => ({
      status: status as any,
      count: stats.count,
      totalAmount: Math.round(stats.totalAmount * 100) / 100,
    }))
    .sort((a, b) => b.count - a.count);

  const completedOrdersCount = statusMap.get("completed")?.count || 0;
  const cancelledOrdersCount = statusMap.get("cancelled")?.count || 0;
  const pendingOrdersCount = statusMap.get("pending_payment")?.count || 0;

  // 4. Payment Gateway Fees & Payment Method Breakdown
  let recordedGatewayFees = 0;
  let unrecordedFeeVolume = 0;
  let unrecordedFeeCount = 0;
  const methodMap = new Map<string, { count: number; totalAmount: number }>();

  for (const o of filteredPaidOrders) {
    const successPayments = (o.payments || []).filter((p: any) => p.payment_status === "SUCCESS");
    for (const p of successPayments) {
      const fee = Number(p.fee_amount || 0) + Number(p.tax_amount || 0);
      const amt = Number(p.amount || 0);
      if (fee > 0) {
        recordedGatewayFees += fee;
      } else {
        unrecordedFeeVolume += amt;
        unrecordedFeeCount++;
      }
      const method = p.payment_method || "other";
      const cur = methodMap.get(method) || { count: 0, totalAmount: 0 };
      cur.count++;
      cur.totalAmount += amt;
      methodMap.set(method, cur);
    }
  }

  recordedGatewayFees = Math.round(recordedGatewayFees * 100) / 100;
  const gatewayFeeRatePercent = 2.36;
  const estimatedGatewayFees =
    unrecordedFeeVolume > 0
      ? Math.round(unrecordedFeeVolume * (gatewayFeeRatePercent / 100) * 100) / 100
      : 0;
  const isGatewayFeeEstimated = unrecordedFeeCount > 0;
  const paymentGatewayFees = Math.round((recordedGatewayFees + estimatedGatewayFees) * 100) / 100;

  const totalMethodAmount = Array.from(methodMap.values()).reduce((sum, m) => sum + m.totalAmount, 0);
  const paymentMethodBreakdown: PaymentMethodStat[] = Array.from(methodMap.entries())
    .map(([method, data]) => {
      const amt = Math.round(data.totalAmount * 100) / 100;
      return {
        method,
        count: data.count,
        totalAmount: amt,
        percentage: totalMethodAmount > 0 ? Math.round((amt / totalMethodAmount) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // 5. Hourly Sales Velocity (for single-day or today reporting)
  const isSingleDay = bounds.startDate === bounds.endDate;
  const hourlySalesVelocity: HourlySalesStat[] = [];

  if (isSingleDay) {
    const hourlyMap = new Map<string, { revenue: number; orderCount: number }>();

    for (const o of allOrdersInRange || []) {
      const validStatuses = ["placed", "accepted", "preparing", "ready", "completed", "refunded"];
      if (!validStatuses.includes(o.status)) continue;
      const ts = (o as any).placed_at || o.created_at;
      const hourStr = getISTHourString(ts);
      const cur = hourlyMap.get(hourStr) || { revenue: 0, orderCount: 0 };
      cur.revenue += Number(o.total_amount || 0);
      cur.orderCount++;
      hourlyMap.set(hourStr, cur);
    }

    for (let h = 10; h <= 23; h++) {
      const hStr = `${String(h).padStart(2, "0")}:00`;
      const data = hourlyMap.get(hStr) || { revenue: 0, orderCount: 0 };
      hourlySalesVelocity.push({
        hour: hStr,
        label: formatHourLabel(hStr),
        revenue: Math.round(data.revenue * 100) / 100,
        orderCount: data.orderCount,
      });
    }
  }

  // 6. Daily Sales Trend
  const dailySalesTrend: DailySalesStat[] = [];
  const dailyGrossMap = new Map<string, { grossSales: number; orderCount: number }>();

  for (const o of filteredPaidOrders) {
    const successPayments = (o.payments || []).filter((p: any) => p.payment_status === "SUCCESS");
    const ts = successPayments[0]?.paid_at || (o as any).placed_at || o.created_at;
    const dateStr = getISTDateString(ts);
    const paidSum = successPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);
    const amt = paidSum > 0 ? paidSum : Number(o.total_amount || 0);
    const cur = dailyGrossMap.get(dateStr) || { grossSales: 0, orderCount: 0 };
    cur.grossSales += amt;
    cur.orderCount++;
    dailyGrossMap.set(dateStr, cur);
  }

  const dailyRefundMap = new Map<string, number>();
  for (const r of filteredRefunds) {
    const ts = r.processed_at || r.created_at;
    const dateStr = getISTDateString(ts);
    const cur = dailyRefundMap.get(dateStr) || 0;
    dailyRefundMap.set(dateStr, cur + Number(r.amount || 0));
  }

  const [sYear, sMonth, sDay] = bounds.startDate.split("-").map(Number);
  const [eYear, eMonth, eDay] = bounds.endDate.split("-").map(Number);
  const curr = new Date(Date.UTC(sYear, sMonth - 1, sDay));
  const end = new Date(Date.UTC(eYear, eMonth - 1, eDay));

  while (curr <= end) {
    const y = curr.getUTCFullYear();
    const m = String(curr.getUTCMonth() + 1).padStart(2, "0");
    const d = String(curr.getUTCDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;

    const grossData = dailyGrossMap.get(dateStr) || { grossSales: 0, orderCount: 0 };
    const refundAmt = Math.round((dailyRefundMap.get(dateStr) || 0) * 100) / 100;
    const grossVal = Math.round(grossData.grossSales * 100) / 100;
    const net = Math.round((grossVal - refundAmt) * 100) / 100;

    dailySalesTrend.push({
      date: dateStr,
      label: formatDateLabel(dateStr),
      grossSales: grossVal,
      netSales: net,
      refunds: refundAmt,
      orderCount: grossData.orderCount,
    });

    curr.setUTCDate(curr.getUTCDate() + 1);
  }

  return {
    grossSales,
    netSales,
    totalRefunds,
    refundCount,
    totalDiscounts,
    paidOrdersCount,
    completedOrdersCount,
    cancelledOrdersCount,
    pendingOrdersCount,
    averageOrderValue,
    netAverageOrderValue,
    aovMethodology,
    taxCollected,
    packagingFeesCollected,
    paymentGatewayFees,
    recordedGatewayFees,
    estimatedGatewayFees,
    gatewayFeeRatePercent,
    isGatewayFeeEstimated,
    hourlySalesVelocity,
    dailySalesTrend,
    paymentMethodBreakdown,
    orderStatusBreakdown,
  };
}

/**
 * Sanitizes a string for CSV export to protect against spreadsheet formula injection.
 */
function sanitizeCsvCell(value: any): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Generates an RFC 4180 CSV export for orders, financial summary, expenses, or inventory movements.
 */
export async function generateSalesCsv(
  outletId: string,
  filter: SalesFilter,
  type: "orders" | "financial_summary" | "expenses" | "inventory_movements"
): Promise<{ filename: string; csv: string }> {
  const bounds = getDateRangeForPeriod(filter.period, filter.startDate, filter.endDate);
  const dateSuffix = `${bounds.startDate}_to_${bounds.endDate}`;
  const supabase = createAdminClient();

  switch (type) {
    case "orders": {
      const { data: orders } = await supabase
        .from("orders")
        .select(`
          order_token,
          placed_at,
          created_at,
          status,
          customer_name,
          customer_phone,
          subtotal,
          tax_amount,
          packaging_fee,
          total_amount,
          payments (
            payment_method,
            payment_status
          )
        `)
        .eq("outlet_id", outletId)
        .gte("created_at", bounds.startIso)
        .lte("created_at", bounds.endIso)
        .order("created_at", { ascending: false });

      const headers = [
        "Order Token",
        "Placed At (IST)",
        "Status",
        "Customer Name",
        "Phone",
        "Subtotal (INR)",
        "Tax (INR)",
        "Packaging Fee (INR)",
        "Total Amount (INR)",
        "Payment Method",
        "Payment Status",
      ];

      const lines = [headers.map(sanitizeCsvCell).join(",")];
      for (const r of orders || []) {
        const payments = Array.isArray(r.payments) ? r.payments : [];
        const successPayment = payments.find((p: any) => p.payment_status === "SUCCESS") || payments[0] || null;
        const placedAtIst = r.placed_at || r.created_at;
        lines.push(
          [
            r.order_token,
            placedAtIst,
            r.status,
            r.customer_name,
            r.customer_phone,
            Math.round(Number(r.subtotal || 0) * 100) / 100,
            Math.round(Number(r.tax_amount || 0) * 100) / 100,
            Math.round(Number(r.packaging_fee || 0) * 100) / 100,
            Math.round(Number(r.total_amount || 0) * 100) / 100,
            successPayment?.payment_method || "N/A",
            successPayment?.payment_status || "PENDING",
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }

      return {
        filename: `404cafe_orders_${dateSuffix}.csv`,
        csv: lines.join("\r\n"),
      };
    }

    case "expenses": {
      const { data: expenses } = await supabase
        .from("expenses")
        .select(`
          incurred_on,
          category,
          amount,
          payment_mode,
          description,
          user_profiles:logged_by (full_name)
        `)
        .eq("outlet_id", outletId)
        .gte("incurred_on", bounds.startDate)
        .lte("incurred_on", bounds.endDate)
        .order("incurred_on", { ascending: false });

      const headers = [
        "Incurred Date",
        "Category",
        "Amount (INR)",
        "Payment Mode",
        "Description",
        "Logged By",
      ];

      const lines = [headers.map(sanitizeCsvCell).join(",")];
      for (const r of expenses || []) {
        lines.push(
          [
            r.incurred_on,
            r.category,
            Math.round(Number(r.amount || 0) * 100) / 100,
            r.payment_mode,
            r.description,
            (r as any).user_profiles?.full_name || "System",
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }

      return {
        filename: `404cafe_expenses_${dateSuffix}.csv`,
        csv: lines.join("\r\n"),
      };
    }

    case "financial_summary": {
      const metrics = await getSalesMetricsDb(outletId, filter, true);
      const headers = ["Financial Metric", "Value (INR / Count)", "Period", "Notes"];
      const periodLabel = `${bounds.startDate} to ${bounds.endDate}`;

      const rows = [
        ["Gross Sales", metrics.grossSales, periodLabel, "Total settled order billings"],
        ["Processed Refunds", metrics.totalRefunds, periodLabel, "Successful payment refunds"],
        ["Discounts", metrics.totalDiscounts, periodLabel, "Order discounts granted"],
        ["Net Sales", metrics.netSales, periodLabel, "Gross Sales - Refunds"],
        ["Paid Orders Count", metrics.paidOrdersCount, periodLabel, "Total paid orders"],
        ["Completed Orders Count", metrics.completedOrdersCount, periodLabel, "Orders marked completed"],
        ["Cancelled Orders Count", metrics.cancelledOrdersCount, periodLabel, "Cancelled orders"],
        ["Average Order Value (AOV)", metrics.averageOrderValue, periodLabel, "Gross Sales / Paid Orders"],
        ["Tax Collected", metrics.taxCollected, periodLabel, "Decoupled configurable GST"],
        ["Packaging Fees", metrics.packagingFeesCollected, periodLabel, "Takeaway packaging fee"],
        ["Payment Gateway Fees", metrics.paymentGatewayFees, periodLabel, "Cashfree MDR & taxes"],
      ];

      const lines = [headers.map(sanitizeCsvCell).join(",")];
      for (const r of rows) {
        lines.push(r.map(sanitizeCsvCell).join(","));
      }

      return {
        filename: `404cafe_financial_summary_${dateSuffix}.csv`,
        csv: lines.join("\r\n"),
      };
    }

    case "inventory_movements": {
      const { data: movements } = await supabase
        .from("inventory_movements")
        .select(`
          created_at,
          movement_type,
          quantity,
          reason,
          ingredients (
            name,
            unit
          )
        `)
        .eq("outlet_id", outletId)
        .gte("created_at", bounds.startIso)
        .lte("created_at", bounds.endIso)
        .order("created_at", { ascending: false });

      const headers = [
        "Logged At (IST)",
        "Ingredient",
        "Movement Type",
        "Quantity",
        "Unit",
        "Reason",
      ];

      const lines = [headers.map(sanitizeCsvCell).join(",")];
      for (const r of movements || []) {
        lines.push(
          [
            r.created_at,
            (r as any).ingredients?.name || "Unknown",
            r.movement_type,
            Math.round(Number(r.quantity || 0) * 100) / 100,
            (r as any).ingredients?.unit || "",
            r.reason || "",
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }

      return {
        filename: `404cafe_inventory_movements_${dateSuffix}.csv`,
        csv: lines.join("\r\n"),
      };
    }
  }
}
