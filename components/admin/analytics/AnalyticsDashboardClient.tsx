"use client";

import { useState, useEffect, useCallback } from "react";
import {
  TrendingUp,
  ShoppingBag,
  IndianRupee,
  PieChart,
  Calendar,
  Sparkles,
  Download,
  AlertTriangle,
  RefreshCw,
  Flame,
  Package,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { MetricCard } from "@/components/admin/MetricCard";
import { SalesTrendChart } from "@/components/charts/SalesTrendChart";
import { CategoryPerformanceChart } from "@/components/charts/CategoryPerformanceChart";
import { SalesOpexComparisonChart } from "./SalesOpexComparisonChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AnalyticsDashboardData } from "@/types/analytics";
import type { SalesPeriod } from "@/types/sales";

interface AnalyticsDashboardClientProps {
  initialIsOwner?: boolean;
}

export function AnalyticsDashboardClient({
  initialIsOwner = true,
}: AnalyticsDashboardClientProps) {
  const [period, setPeriod] = useState<SalesPeriod>("today");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");

  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ period });
      if (period === "custom") {
        if (customStart) params.append("startDate", customStart);
        if (customEnd) params.append("endDate", customEnd);
      }

      const res = await fetch(`/api/admin/analytics?${params.toString()}`);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to load analytics data.");
      }

      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || "Failed to load analytics.");
    } finally {
      setIsLoading(false);
    }
  }, [period, customStart, customEnd]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportCsv = (type: "orders" | "financial_summary" | "expenses" | "inventory_movements") => {
    const params = new URLSearchParams({
      type,
      period,
    });
    if (period === "custom") {
      if (customStart) params.append("startDate", customStart);
      if (customEnd) params.append("endDate", customEnd);
    }
    window.open(`/api/admin/sales/export?${params.toString()}`, "_blank");
  };

  const isOwner = data?.isOwner ?? initialIsOwner;
  const sales = data?.sales;
  const profit = data?.profit;

  const isSingleDay = period === "today" || period === "yesterday";

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-50 border border-diner-burgundy-200 text-diner-burgundy-700 text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isOwner ? "Executive Analytics & Financial Intelligence" : "Daily Operational Sales Metrics"}
            </span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900">
            Sales & Business Analytics
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Authoritative reporting across settled orders, basket velocity, category shares, and operational outlays.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isOwner && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExportCsv("financial_summary")}
                className="font-bold text-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1" />
                <span>Financial CSV</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExportCsv("orders")}
                className="font-bold text-xs"
              >
                <Download className="w-3.5 h-3.5 mr-1" />
                <span>Orders CSV</span>
              </Button>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={fetchAnalytics}
            disabled={isLoading}
            className="text-xs h-8 text-diner-espresso-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Role Restriction Banner for Managers */}
      {!isOwner && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            <span className="font-bold">Manager Mode: </span>
            You have access to daily operational sales volume and product performance. Gross margins, historical periods, and financial CSV exports are reserved for the Cafe Owner.
          </div>
        </div>
      )}

      {/* Period Selector Tabs */}
      <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(isOwner
            ? [
                { id: "today", label: "Today" },
                { id: "yesterday", label: "Yesterday" },
                { id: "7days", label: "Last 7 Days" },
                { id: "30days", label: "Last 30 Days" },
                { id: "this_month", label: "This Month" },
                { id: "previous_month", label: "Previous Month" },
                { id: "custom", label: "Custom Range" },
              ]
            : [{ id: "today", label: "Today (Daily Only)" }]
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id as SalesPeriod)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shrink-0 ${
                period === p.id
                  ? "bg-diner-burgundy-600 text-white border-diner-burgundy-700 shadow-sm"
                  : "bg-white text-diner-espresso-700 border-diner-cream-300 hover:bg-diner-cream-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {period === "custom" && isOwner && (
          <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-diner-espresso-700">From Date:</span>
            <Input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 w-36 text-xs bg-white"
            />
            <span className="font-bold text-diner-espresso-700">To Date:</span>
            <Input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 w-36 text-xs bg-white"
            />
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {error}
        </div>
      )}

      {/* 4 Core Executive Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Gross Billings"
          value={formatCurrency(sales?.grossSales || 0)}
          subtitle={
            sales?.totalRefunds && sales.totalRefunds > 0
              ? `Refunds: -${formatCurrency(sales.totalRefunds)}`
              : "All settled orders"
          }
          icon={<IndianRupee className="w-4 h-4 text-diner-burgundy-600" />}
        />

        <MetricCard
          title="Net Realized Sales"
          value={formatCurrency(sales?.netSales || 0)}
          subtitle={`After refunds & discounts`}
          icon={<PieChart className="w-4 h-4 text-emerald-600" />}
        />

        <MetricCard
          title="Completed Orders"
          value={sales?.completedOrdersCount ?? 0}
          subtitle={`Total Paid: ${sales?.paidOrdersCount ?? 0} orders`}
          icon={<ShoppingBag className="w-4 h-4 text-diner-mustard-500" />}
        />

        <MetricCard
          title="Average Order Value"
          value={formatCurrency(sales?.averageOrderValue || 0)}
          subtitle={sales?.netAverageOrderValue ? `Net AOV: ${formatCurrency(sales.netAverageOrderValue)}` : "Gross sales / paid orders"}
          icon={<TrendingUp className="w-4 h-4 text-diner-espresso-700" />}
        />
      </div>

      {/* Visualizations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sales Curve */}
        <div className="lg:col-span-7 p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-diner-espresso-900">
                {isSingleDay ? "Hourly Sales Velocity" : "Daily Revenue Trend"}
              </h3>
              <p className="text-xs text-diner-espresso-500">
                {isSingleDay
                  ? "Hourly sales curve across operating hours (Asia/Kolkata)"
                  : "Daily sales performance across the selected date range"}
              </p>
            </div>
          </div>
          <SalesTrendChart
            data={
              isSingleDay
                ? sales?.hourlySalesVelocity || []
                : sales?.dailySalesTrend || []
            }
          />
        </div>

        {/* Category Performance Bar Chart */}
        <div className="lg:col-span-5 p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-diner-espresso-900">
                Category Contribution
              </h3>
              <p className="text-xs text-diner-espresso-500">
                Revenue share across burgers, sides, and beverages
              </p>
            </div>
          </div>
          <CategoryPerformanceChart data={data?.categories || []} />
        </div>
      </div>

      {/* Sales vs OPEX Comparison Chart (Multi-day only) */}
      {!isSingleDay && isOwner && (
        <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <h3 className="font-display font-bold text-base text-diner-espresso-900 mb-1">
            Sales vs. Operating Expenses
          </h3>
          <p className="text-xs text-diner-espresso-500 mb-4">
            Side-by-side comparison of net sales against logged operating outlays (diesel, wages, utilities).
          </p>
          <SalesOpexComparisonChart
            salesData={sales?.dailySalesTrend || []}
            expenseData={data?.expenses.dailyExpenseTrend || []}
          />
        </div>
      )}

      {/* Top-Selling Products Ranking Table */}
      <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-bold text-base text-diner-espresso-900">
              Top-Selling Menu Items
            </h3>
            <p className="text-xs text-diner-espresso-500">
              Ranked by quantity smashed and total revenue contribution from order snapshots
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-diner-espresso-500">
            <Flame className="w-4 h-4 text-diner-burgundy-600" />
            <span className="font-bold">Top Movers</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/60 text-diner-espresso-400 uppercase font-semibold">
                <th className="py-2.5 px-3">Rank</th>
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-center">Units Smashed</th>
                <th className="py-2.5 px-3 text-right">Avg Price</th>
                <th className="py-2.5 px-3 text-right">Gross Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {data?.bestSellers && data.bestSellers.length > 0 ? (
                data.bestSellers.map((item, idx) => (
                  <tr key={item.productId || idx} className="hover:bg-diner-cream-50/50">
                    <td className="py-3 px-3 font-mono font-bold text-diner-espresso-500">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-3 font-bold text-diner-espresso-900">
                      {item.productName}
                    </td>
                    <td className="py-3 px-3 text-diner-espresso-600">
                      {item.categoryName}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-diner-burgundy-700">
                      {item.quantitySold}
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-diner-espresso-700">
                      {formatCurrency(item.averageUnitPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-display font-black text-diner-espresso-900">
                      {formatCurrency(item.revenue)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-diner-espresso-400">
                    No product sales recorded in this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Operational & Payment Breakdowns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Payment Methods */}
        <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <h3 className="font-display font-bold text-base text-diner-espresso-900 mb-1">
            Payment Method Distribution
          </h3>
          <p className="text-xs text-diner-espresso-500 mb-4">
            Settled orders via UPI, Card, Netbanking, or Cash
          </p>

          <div className="space-y-3">
            {sales?.paymentMethodBreakdown && sales.paymentMethodBreakdown.length > 0 ? (
              sales.paymentMethodBreakdown.map((pm) => (
                <div key={pm.method} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-diner-espresso-800">
                    <span className="capitalize">{pm.method.replace(/_/g, " ")}</span>
                    <span>
                      {formatCurrency(pm.totalAmount)} ({pm.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-diner-cream-100 overflow-hidden">
                    <div
                      className="h-full bg-diner-burgundy-600 rounded-full"
                      style={{ width: `${pm.percentage}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-diner-espresso-400 py-4 text-center">
                No payment methods recorded.
              </p>
            )}
          </div>
        </div>

        {/* Operational Health & Wastage */}
        <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <h3 className="font-display font-bold text-base text-diner-espresso-900 mb-1">
            Operational Inventory Health
          </h3>
          <p className="text-xs text-diner-espresso-500 mb-4">
            Realtime consumption movements and kitchen waste logs
          </p>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                Stock Deductions
              </span>
              <p className="font-display font-black text-xl text-diner-espresso-900 mt-0.5">
                {data?.operational.totalConsumptionMovements ?? 0}
              </p>
              <span className="text-[10px] text-diner-espresso-500">Order consumptions</span>
            </div>
            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                Wastage Events
              </span>
              <p className="font-display font-black text-xl text-amber-700 mt-0.5">
                {data?.operational.totalWastageMovements ?? 0}
              </p>
              <span className="text-[10px] text-diner-espresso-500">Burnt / dropped items</span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-diner-espresso-700">
              Top Kitchen Wastage Logs:
            </span>
            {data?.operational.wastageByIngredient && data.operational.wastageByIngredient.length > 0 ? (
              data.operational.wastageByIngredient.map((w, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-diner-cream-100 last:border-0"
                >
                  <span className="font-medium text-diner-espresso-800">{w.ingredientName}</span>
                  <span className="font-bold text-red-600">
                    {w.totalWastage} {w.unit}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-diner-espresso-400 py-1">
                Zero kitchen wastage recorded for this period.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Owner-Only Operating Contribution & Surplus Estimate */}
      {isOwner && profit && (
        <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-burgundy-200 shadow-diner-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-100 text-diner-burgundy-800 text-[10px] font-extrabold uppercase mb-1">
                <span>Owner Executive View</span>
              </div>
              <h3 className="font-display font-black text-lg text-diner-espresso-900">
                Operating Contribution & Surplus Estimate
              </h3>
            </div>
            <div className="text-right">
              <span className="text-xs text-diner-espresso-400 font-semibold">Estimated Surplus</span>
              {profit.operatingSurplus !== null ? (
                <>
                  <p className="font-display font-black text-2xl text-emerald-700">
                    {formatCurrency(profit.operatingSurplus)}
                  </p>
                  <span className="text-[10px] text-emerald-800 font-bold">
                    {profit.surplusMarginPercent}% Margin
                  </span>
                </>
              ) : (
                <p className="font-display font-bold text-sm text-amber-700 mt-1">
                  Unavailable (Incomplete COGS)
                </p>
              )}
            </div>
          </div>

          {/* Breakdown Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                Net Revenue
              </span>
              <p className="font-display font-bold text-base text-diner-espresso-900 mt-0.5">
                {formatCurrency(profit.grossRevenue)}
              </p>
              <span className="text-[10px] text-diner-espresso-400">100% Base</span>
            </div>

            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                Recipe COGS
              </span>
              <p className="font-display font-bold text-base text-red-700 mt-0.5">
                {profit.recipeCogs !== null ? `-${formatCurrency(profit.recipeCogs)}` : "Unavailable"}
              </p>
              <span className="text-[10px] text-diner-espresso-400">
                {profit.cogsAvailable ? "Ingredient snapshots" : `${profit.missingCostItemsCount} item(s) uncosted`}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                Recorded OPEX
              </span>
              <p className="font-display font-bold text-base text-amber-700 mt-0.5">
                -{formatCurrency(profit.recordedOpex)}
              </p>
              <span className="text-[10px] text-diner-espresso-400">Wages, fuel, utils</span>
            </div>

            <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200">
              <span className="text-[10px] font-bold text-diner-espresso-400 uppercase">
                {profit.isGatewayFeeEstimated ? "Est. Gateway Fees" : "Recorded PG Fees"}
              </span>
              <p className="font-display font-bold text-base text-orange-700 mt-0.5">
                -{formatCurrency(profit.paymentGatewayFees)}
              </p>
              <span className="text-[10px] text-diner-espresso-400">
                {profit.isGatewayFeeEstimated ? "Est. 2.36% MDR" : "Recorded in settlements"}
              </span>
            </div>
          </div>

          {/* Explicit Accounting Disclaimer Callout */}
          <div className="p-3.5 rounded-xl bg-diner-cream-100/70 border border-diner-cream-300 text-xs text-diner-espresso-700 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-diner-burgundy-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-diner-espresso-900">Accounting Notice: </span>
              {profit.disclaimer}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
