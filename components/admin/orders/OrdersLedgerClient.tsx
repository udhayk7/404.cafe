"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Filter,
  Eye,
  Calendar,
  X,
  Receipt,
  Sparkles,
  Download,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { OrderLedgerItem, OrderFullDetail } from "@/lib/orders/db-service";
import { OrderDetailModal } from "./OrderDetailModal";

interface OrdersLedgerClientProps {
  isOwner?: boolean;
}

export function OrdersLedgerClient({ isOwner = true }: OrdersLedgerClientProps) {
  const [orders, setOrders] = useState<OrderLedgerItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState(isOwner ? "all" : "today");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<OrderFullDetail | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      if (searchTerm.trim()) params.append("search", searchTerm.trim());

      const today = new Date();
      const yyyyMmDd = (d: Date) => d.toISOString().split("T")[0];

      if (dateFilter === "today") {
        params.append("startDate", `${yyyyMmDd(today)}T00:00:00+05:30`);
        params.append("endDate", `${yyyyMmDd(today)}T23:59:59+05:30`);
      } else if (dateFilter === "yesterday") {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        params.append("startDate", `${yyyyMmDd(y)}T00:00:00+05:30`);
        params.append("endDate", `${yyyyMmDd(y)}T23:59:59+05:30`);
      } else if (dateFilter === "7days") {
        const d = new Date(today);
        d.setDate(d.getDate() - 6);
        params.append("startDate", `${yyyyMmDd(d)}T00:00:00+05:30`);
        params.append("endDate", `${yyyyMmDd(today)}T23:59:59+05:30`);
      }

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to load orders.");
      }

      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch orders.");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, searchTerm, dateFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleOpenDetail = async (orderId: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`);
      if (res.ok) {
        const full = await res.json();
        setSelectedOrder(full);
        setIsDetailOpen(true);
      }
    } catch {
      // Fallback
    }
  };

  const handleExportCsv = () => {
    window.open(`/api/admin/sales/export?type=orders&period=30days`, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-50 border border-diner-burgundy-200 text-diner-burgundy-700 text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Database-Backed Ledger</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900">
            Orders Management
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Filter, inspect snapshots, and track historical and live tickets across all dining channels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="font-bold text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              <span>Export Orders CSV</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={fetchOrders}
            disabled={isLoading}
            className="text-xs h-8 text-diner-espresso-500"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Role Notice for Managers */}
      {!isOwner && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
          <span>
            <strong>Manager Daily Access: </strong>
            You have access to inspect and manage today&apos;s customer tickets. Historical order archives and bulk CSV exports are reserved for the Cafe Owner.
          </span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-3 text-diner-espresso-400" />
            <Input
              placeholder="Search by token, customer, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-10 text-xs"
            />
          </div>

          {/* Date Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(isOwner
              ? [
                  { id: "all", label: "All Time" },
                  { id: "today", label: "Today" },
                  { id: "yesterday", label: "Yesterday" },
                  { id: "7days", label: "Last 7 Days" },
                ]
              : [{ id: "today", label: "Today (Daily Orders)" }]
            ).map((df) => (
              <button
                key={df.id}
                onClick={() => setDateFilter(df.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border ${
                  dateFilter === df.id
                    ? "bg-diner-burgundy-600 text-white border-diner-burgundy-700 shadow-sm"
                    : "bg-white text-diner-espresso-700 border-diner-cream-300 hover:bg-diner-cream-50"
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-diner-cream-100">
          {[
            { id: "all", label: "All Statuses" },
            { id: "placed", label: "Placed / Paid" },
            { id: "accepted", label: "Accepted" },
            { id: "preparing", label: "Preparing" },
            { id: "ready", label: "Ready" },
            { id: "completed", label: "Completed" },
            { id: "cancelled", label: "Cancelled" },
            { id: "refunded", label: "Refunded" },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all shrink-0 border ${
                statusFilter === st.id
                  ? "bg-diner-espresso-900 text-white border-diner-espresso-950 shadow-sm"
                  : "bg-white text-diner-espresso-600 border-diner-cream-300 hover:bg-diner-cream-50"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {error}
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/60 text-diner-espresso-400 uppercase font-semibold">
                <th className="py-3 px-4">Token</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Items Summary</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-diner-espresso-400">
                    <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2" />
                    <span>Loading order records...</span>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <ShoppingBag className="w-8 h-8 text-diner-espresso-300 mx-auto mb-2" />
                    <p className="font-display font-bold text-sm text-diner-espresso-800">
                      No orders found
                    </p>
                    <p className="text-xs text-diner-espresso-400 mt-1">
                      No order tickets match your search or filter criteria.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-diner-cream-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-diner-espresso-900 whitespace-nowrap">
                      #{order.orderToken}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-diner-espresso-900">{order.customerName}</div>
                      <div className="text-[10px] text-diner-espresso-400">{order.customerPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 capitalize font-medium text-diner-espresso-600 whitespace-nowrap">
                      {order.orderType}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-diner-cream-100 text-diner-espresso-700">
                        {order.paymentMethod || "Online"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-diner-espresso-700 max-w-xs truncate">
                      {order.itemsSummary}
                    </td>
                    <td className="py-3.5 px-4 text-right font-display font-black text-sm text-diner-espresso-900 whitespace-nowrap">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleOpenDetail(order.id)}
                        className="p-1.5 rounded-lg text-diner-espresso-400 hover:text-diner-espresso-700 hover:bg-diner-cream-100 transition-colors"
                        title="View Order Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      <OrderDetailModal
        isOpen={isDetailOpen}
        order={selectedOrder}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedOrder(null);
        }}
      />
    </div>
  );
}
