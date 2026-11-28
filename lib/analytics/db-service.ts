// ============================================================================
// 404.cafe — Business Analytics & Executive Intelligence Service (Stage 10)
// Module: lib/analytics/db-service.ts
// Aggregates best-selling products, category performance, operational health,
// expense outlays, and Owner-only Operating Surplus estimates
// using cloud-compatible Supabase Admin Client (PostgREST)
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AnalyticsDashboardData,
  BestSellingProduct,
  CategorySalesStat,
  OperationalAnalytics,
  ExpenseAnalytics,
  ProfitSummary,
} from "@/types/analytics";
import type { SalesFilter } from "@/types/sales";
import { getSalesMetricsDb } from "@/lib/sales/db-service";
import { getDateRangeForPeriod } from "@/lib/sales/date-utils";

/**
 * Compiles the complete analytics dashboard dataset for the given outlet.
 */
export async function getAnalyticsDashboardDb(
  outletId: string,
  filter: SalesFilter,
  isOwner: boolean = false
): Promise<AnalyticsDashboardData> {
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

  // 1. Core Sales & Volume Metrics
  const sales = await getSalesMetricsDb(outletId, filter, isOwner);

  const supabase = createAdminClient();

  // 2. Best-Selling Products & Category Performance
  const validStatuses = ["placed", "accepted", "preparing", "ready", "completed", "refunded"];
  const { data: orderItemsData } = await supabase
    .from("order_items")
    .select(`
      id,
      product_id,
      product_name_snapshot,
      quantity,
      unit_price_snapshot,
      item_total_snapshot,
      estimated_ingredient_cost_snapshot,
      orders!inner (
        id,
        outlet_id,
        status,
        placed_at,
        created_at,
        payments (
          payment_status
        )
      ),
      products (
        id,
        category_id,
        categories (
          id,
          name
        )
      )
    `)
    .eq("orders.outlet_id", outletId)
    .in("orders.status", validStatuses);

  const filteredOrderItems = (orderItemsData || []).filter((oi: any) => {
    const order = oi.orders;
    if (!order) return false;
    const ts = order.placed_at || order.created_at;
    const time = new Date(ts).getTime();
    return time >= startTime && time <= endTime;
  });

  // Aggregate Best Sellers
  const productMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      categoryName: string;
      quantitySold: number;
      revenue: number;
      totalPrice: number;
    }
  >();

  // Aggregate Category Sales
  const categoryMap = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      itemsSold: number;
      revenue: number;
    }
  >();

  for (const oi of filteredOrderItems) {
    const pId = oi.product_id || "00000000-0000-0000-0000-000000000000";
    const pName = oi.product_name_snapshot || "Unknown Product";
    const catName = oi.products?.categories?.name || "Burgers";
    const catId = oi.products?.categories?.id || "00000000-0000-0000-0000-000000000000";
    const qty = Number(oi.quantity || 0);
    const rev = Number(oi.item_total_snapshot || 0);
    const unitPrice = Number(oi.unit_price_snapshot || 0);

    // Best sellers mapping
    const curP = productMap.get(pId) || {
      productId: pId,
      productName: pName,
      categoryName: catName,
      quantitySold: 0,
      revenue: 0,
      totalPrice: 0,
    };
    curP.quantitySold += qty;
    curP.revenue += rev;
    curP.totalPrice += unitPrice * qty;
    productMap.set(pId, curP);

    // Category mapping
    const curC = categoryMap.get(catId) || {
      categoryId: catId,
      categoryName: catName,
      itemsSold: 0,
      revenue: 0,
    };
    curC.itemsSold += qty;
    curC.revenue += rev;
    categoryMap.set(catId, curC);
  }

  const bestSellers: BestSellingProduct[] = Array.from(productMap.values())
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      categoryName: p.categoryName,
      quantitySold: p.quantitySold,
      revenue: Math.round(p.revenue * 100) / 100,
      averageUnitPrice:
        p.quantitySold > 0 ? Math.round((p.revenue / p.quantitySold) * 100) / 100 : 0,
    }))
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)
    .slice(0, 10);

  const totalCatRevenue = Array.from(categoryMap.values()).reduce((sum, c) => sum + c.revenue, 0);
  const categories: CategorySalesStat[] = Array.from(categoryMap.values())
    .map((c) => {
      const rev = Math.round(c.revenue * 100) / 100;
      return {
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        itemsSold: c.itemsSold,
        revenue: rev,
        percentage: totalCatRevenue > 0 ? Math.round((rev / totalCatRevenue) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // 4. Operational Health & Inventory Movements
  const { data: movementsData } = await supabase
    .from("inventory_movements")
    .select(`
      id,
      movement_type,
      quantity,
      created_at,
      ingredients (
        id,
        name,
        unit
      )
    `)
    .eq("outlet_id", outletId)
    .gte("created_at", startIso)
    .lte("created_at", endIso);

  let consumptionCount = 0;
  let wastageCount = 0;
  const wastageMap = new Map<string, { ingredientName: string; unit: string; totalWastage: number; logCount: number }>();

  for (const m of movementsData || []) {
    if (m.movement_type === "consumption") {
      consumptionCount++;
    } else if (m.movement_type === "wastage") {
      wastageCount++;
      const ingName = (m as any).ingredients?.name || "Unknown";
      const unit = (m as any).ingredients?.unit || "";
      const cur = wastageMap.get(ingName) || { ingredientName: ingName, unit, totalWastage: 0, logCount: 0 };
      cur.totalWastage += Number(m.quantity || 0);
      cur.logCount++;
      wastageMap.set(ingName, cur);
    }
  }

  const wastageByIngredient = Array.from(wastageMap.values())
    .map((w) => ({
      ...w,
      totalWastage: Math.round(w.totalWastage * 100) / 100,
    }))
    .sort((a, b) => b.totalWastage - a.totalWastage)
    .slice(0, 5);

  // Stock health (low stock and out of stock counts)
  const { data: dailyInvData } = await supabase
    .from("daily_inventory")
    .select(`
      opening_stock,
      received_stock,
      consumed_stock,
      reserved_stock,
      wasted_stock,
      adjusted_stock,
      ingredients!inner (
        id,
        low_stock_threshold,
        is_active
      )
    `)
    .eq("outlet_id", outletId)
    .eq("operating_date", bounds.endDate)
    .eq("ingredients.is_active", true);

  let outOfStockCount = 0;
  let lowStockCount = 0;

  for (const di of dailyInvData || []) {
    const opening = Number(di.opening_stock || 0);
    const received = Number(di.received_stock || 0);
    const adjusted = Number(di.adjusted_stock || 0);
    const consumed = Number(di.consumed_stock || 0);
    const wasted = Number(di.wasted_stock || 0);
    const reserved = Number(di.reserved_stock || 0);

    const onHand = opening + received + adjusted - consumed - wasted;
    const available = onHand - reserved;
    const threshold = Number((di as any).ingredients?.low_stock_threshold || 10);

    if (available <= 0) {
      outOfStockCount++;
    } else if (available <= threshold) {
      lowStockCount++;
    }
  }

  const operational: OperationalAnalytics = {
    totalConsumptionMovements: consumptionCount,
    totalWastageMovements: wastageCount,
    wastageByIngredient,
    lowStockCount,
    outOfStockCount,
  };

  // 5. Operating Expenses (OPEX)
  const { data: expensesData } = await supabase
    .from("expenses")
    .select("category, amount, incurred_on")
    .eq("outlet_id", outletId)
    .gte("incurred_on", bounds.startDate)
    .lte("incurred_on", bounds.endDate);

  const opexCatMap = new Map<string, { amount: number; count: number }>();
  const dailyExpMap = new Map<string, number>();
  let totalOpex = 0;

  for (const exp of expensesData || []) {
    const amt = Number(exp.amount || 0);
    totalOpex += amt;
    const cat = exp.category;
    const curCat = opexCatMap.get(cat) || { amount: 0, count: 0 };
    curCat.amount += amt;
    curCat.count++;
    opexCatMap.set(cat, curCat);

    const date = exp.incurred_on;
    const curDate = dailyExpMap.get(date) || 0;
    dailyExpMap.set(date, curDate + amt);
  }

  totalOpex = Math.round(totalOpex * 100) / 100;

  const opexByCategory = Array.from(opexCatMap.entries())
    .map(([category, stats]) => {
      const amt = Math.round(stats.amount * 100) / 100;
      return {
        category: category as any,
        amount: amt,
        count: stats.count,
        percentage: totalOpex > 0 ? Math.round((amt / totalOpex) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const dailyExpenseTrend = Array.from(dailyExpMap.entries())
    .map(([date, amt]) => ({
      date,
      amount: Math.round(amt * 100) / 100,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const expenses: ExpenseAnalytics = {
    totalOpex,
    byCategory: opexByCategory,
    dailyExpenseTrend,
  };

  // 6. Operating Surplus / Contribution (Strictly Restricted to Owner)
  let profit: ProfitSummary | null = null;
  if (isOwner) {
    const eligibleCogsItems = filteredOrderItems.filter((oi: any) => {
      const o = oi.orders;
      if (!o) return false;
      const validPaidStatus = ["placed", "accepted", "preparing", "ready", "completed"];
      if (!validPaidStatus.includes(o.status)) return false;
      const payments = Array.isArray(o.payments) ? o.payments : [];
      return payments.some((p: any) => p.payment_status === "SUCCESS");
    });

    const totalItems = eligibleCogsItems.length;
    let costedItems = 0;
    let knownCogs = 0;

    for (const oi of eligibleCogsItems) {
      if (oi.estimated_ingredient_cost_snapshot !== null && oi.estimated_ingredient_cost_snapshot !== undefined) {
        costedItems++;
        knownCogs += Number(oi.estimated_ingredient_cost_snapshot) * Number(oi.quantity || 1);
      }
    }

    const grossRevenue = sales.netSales;
    const recordedGatewayFees = sales.recordedGatewayFees;
    const estimatedGatewayFees = sales.estimatedGatewayFees;
    const isGatewayFeeEstimated = sales.isGatewayFeeEstimated;
    const paymentGatewayFees = sales.paymentGatewayFees;

    if (totalItems > 0 && costedItems < totalItems) {
      const missingCount = totalItems - costedItems;
      profit = {
        grossRevenue,
        cogsAvailable: false,
        cogsStatus: "incomplete",
        missingCostItemsCount: missingCount,
        recipeCogs: null,
        grossProfit: null,
        grossMarginPercent: null,
        recordedOpex: totalOpex,
        recordedGatewayFees,
        estimatedGatewayFees,
        isGatewayFeeEstimated,
        paymentGatewayFees,
        operatingSurplus: null,
        surplusMarginPercent: null,
        disclaimer: `COGS and Margin figures unavailable: ${missingCount} order item(s) lack recipe BOM cost snapshots. Numbers withheld to prevent misleading profit calculation.`,
      };
    } else {
      const recipeCogs = Math.round(knownCogs * 100) / 100;
      const grossProfit = Math.round((grossRevenue - recipeCogs) * 100) / 100;
      const grossMarginPercent =
        grossRevenue > 0 ? Math.round((grossProfit / grossRevenue) * 1000) / 10 : 0;

      const effectiveFees = paymentGatewayFees;
      const operatingSurplus =
        Math.round((grossProfit - totalOpex - effectiveFees) * 100) / 100;
      const surplusMarginPercent =
        grossRevenue > 0 ? Math.round((operatingSurplus / grossRevenue) * 1000) / 10 : 0;

      profit = {
        grossRevenue,
        cogsAvailable: true,
        cogsStatus: "complete",
        missingCostItemsCount: 0,
        recipeCogs,
        grossProfit,
        grossMarginPercent,
        recordedOpex: totalOpex,
        recordedGatewayFees,
        estimatedGatewayFees,
        isGatewayFeeEstimated,
        paymentGatewayFees,
        operatingSurplus,
        surplusMarginPercent,
        disclaimer: `Operational estimate and contribution based on item recipe snapshot costs, ${
          isGatewayFeeEstimated ? `estimated gateway fees (${sales.gatewayFeeRatePercent}%)` : "recorded gateway fees"
        }, and logged operating expenses. Excludes depreciation, income tax, and unrecorded overheads.`,
      };
    }
  }

  return {
    period: effectivePeriod,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    sales,
    bestSellers,
    categories,
    operational,
    expenses,
    profit,
    isOwner,
  };
}
