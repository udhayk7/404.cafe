"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  Flame,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  Clock,
  Sparkles,
  RefreshCw,
  Package,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { MetricCard } from "@/components/admin/MetricCard";
import { SalesTrendChart } from "@/components/charts/SalesTrendChart";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import type { AnalyticsDashboardData } from "@/types/analytics";
import type { OrderLedgerItem } from "@/lib/orders/db-service";

export function AdminExecutiveDashboard() {
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderLedgerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const [analyticsRes, ordersRes] = await Promise.all([
        fetch("/api/admin/analytics?period=today"),
        fetch("/api/admin/orders?limit=5"),
      ]);

      if (analyticsRes.ok) {
        const aJson = await analyticsRes.json();
        setData(aJson);
      }
      if (ordersRes.ok) {
        const oJson = await ordersRes.json();
        setRecentOrders(oJson.orders || []);
      }
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const sales = data?.sales;
  const bestSellers = data?.bestSellers || [];
  const topProduct = bestSellers.length > 0 ? bestSellers[0].productName : "N/A";
  const itemsSmashed = bestSellers.reduce((sum, b) => sum + b.quantitySold, 0);

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-50 border border-diner-burgundy-200 text-diner-burgundy-700 text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Live Executive Overview</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900">
            Executive Dashboard
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Overview of today&apos;s kitchen revenue, orders, and stock consumption.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/kitchen">Open Live Kitchen KDS</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/orders">View All Orders</Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="text-xs h-8 text-diner-espresso-500"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* 4 Core KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Today's Gross Sales"
          value={formatCurrency(sales?.grossSales || 0)}
          subtitle={sales?.totalRefunds ? `Refunds: -${formatCurrency(sales.totalRefunds)}` : "All paid orders today"}
          icon={<IndianRupee className="w-4 h-4 text-diner-burgundy-600" />}
        />

        <MetricCard
          title="Today's Orders"
          value={sales?.paidOrdersCount || 0}
          subtitle={`Average: ${formatCurrency(sales?.averageOrderValue || 0)} / ticket`}
          icon={<ShoppingBag className="w-4 h-4 text-diner-mustard-500" />}
        />

        <MetricCard
          title="Items Smashed"
          value={itemsSmashed}
          subtitle={topProduct !== "N/A" ? `Top: ${topProduct}` : "Ready to cook"}
          icon={<Flame className="w-4 h-4 text-amber-600" />}
        />

        <MetricCard
          title="Net Realized Sales"
          value={formatCurrency(sales?.netSales || 0)}
          subtitle="Settled revenue"
          icon={<TrendingUp className="w-4 h-4 text-emerald-600" />}
        />
      </div>

      {/* Charts & Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hourly Sales Trendline */}
        <div className="lg:col-span-8 p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-diner-espresso-900">
                Today&apos;s Hourly Sales Velocity
              </h3>
              <p className="text-xs text-diner-espresso-500">
                Live volume distribution curve across operating hours
              </p>
            </div>
            <Link
              href="/admin/analytics"
              className="text-xs font-bold text-diner-burgundy-600 hover:text-diner-burgundy-700 flex items-center gap-1"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <SalesTrendChart data={sales?.hourlySalesVelocity || []} />
        </div>

        {/* Operational Health Snapshot */}
        <div className="lg:col-span-4 p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-diner-espresso-900">
              Kitchen Inventory Health
            </h3>
            <span className="p-1.5 rounded-lg bg-diner-cream-100 text-diner-espresso-600">
              <Package className="w-4 h-4" />
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-diner-cream-50 border border-diner-cream-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-diner-espresso-600">Low Stock Ingredients:</span>
              <span className="font-bold text-amber-700">
                {data?.operational.lowStockCount ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-diner-espresso-600">Out of Stock:</span>
              <span className="font-bold text-red-600">
                {data?.operational.outOfStockCount ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-diner-espresso-600">Today&apos;s Wastage Events:</span>
              <span className="font-bold text-diner-espresso-800">
                {data?.operational.totalWastageMovements ?? 0}
              </span>
            </div>
          </div>

          <Button asChild variant="outline" size="sm" className="w-full text-xs font-bold">
            <Link href="/admin/inventory">Manage Inventory & BOM</Link>
          </Button>
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="p-5 md:p-6 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-bold text-base text-diner-espresso-900">
              Recent Orders
            </h3>
            <p className="text-xs text-diner-espresso-500">
              Latest tickets placed through the ordering portal
            </p>
          </div>
          <Button asChild variant="ghost" size="sm" className="text-xs font-bold">
            <Link href="/admin/orders" className="flex items-center gap-1">
              <span>View All Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/60 text-diner-espresso-400 uppercase font-semibold">
                <th className="py-2.5 px-3">Token</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Summary</th>
                <th className="py-2.5 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {recentOrders.length > 0 ? (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-diner-cream-50/50">
                    <td className="py-3 px-3 font-mono font-bold text-diner-espresso-900">
                      #{order.orderToken}
                    </td>
                    <td className="py-3 px-3 font-medium text-diner-espresso-800">
                      {order.customerName}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3 px-3 text-diner-espresso-600 max-w-xs truncate">
                      {order.itemsSummary}
                    </td>
                    <td className="py-3 px-3 text-right font-display font-black text-diner-espresso-900">
                      {formatCurrency(order.totalAmount)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-diner-espresso-400">
                    No orders recorded yet today.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
