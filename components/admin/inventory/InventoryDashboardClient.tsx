"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import {
  Package,
  Plus,
  SlidersHorizontal,
  PackagePlus,
  Trash2,
  History,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  ArrowUpDown,
  RefreshCw,
  Edit2,
  Sparkles,
  ShieldAlert,
  Coins,
  ChevronDown,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  IngredientWithStock,
  InventorySummaryMetrics,
  StockStatus,
  IngredientUnit,
} from "@/types/inventory";

import { AddIngredientModal } from "./AddIngredientModal";
import { EditIngredientModal } from "./EditIngredientModal";
import { ReceiveStockModal } from "./ReceiveStockModal";
import { AdjustStockModal } from "./AdjustStockModal";
import { LogWastageModal } from "./LogWastageModal";
import { StockHistoryModal } from "./StockHistoryModal";
import { DailyStockEntryModal } from "./DailyStockEntryModal";

export function InventoryDashboardClient() {
  const [ingredients, setIngredients] = useState<IngredientWithStock[]>([]);
  const [metrics, setMetrics] = useState<InventorySummaryMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockStatus | "all">("all");
  const [unitFilter, setUnitFilter] = useState<IngredientUnit | "all">("all");
  const [sortBy, setSortBy] = useState<"name" | "available" | "on_hand" | "cost">("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Modals state
  const [isDailyStockOpen, setIsDailyStockOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [isWastageOpen, setIsWastageOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientWithStock | null>(null);

  const fetchInventoryData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/inventory");
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch inventory data.");
      }

      setIngredients(data.ingredients || []);
      setMetrics(data.metrics || null);
    } catch (err: any) {
      setError(err.message || "Failed to load inventory.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventoryData();
  }, [fetchInventoryData]);

  // Filtered & Sorted list
  const filteredIngredients = useMemo(() => {
    return ingredients
      .filter((item) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = item.name.toLowerCase().includes(q);
          const matchesSku = Boolean(item.sku && item.sku.toLowerCase().includes(q));
          if (!matchesName && !matchesSku) return false;
        }

        // Status filter
        if (statusFilter !== "all" && item.status !== statusFilter) {
          return false;
        }

        // Unit filter
        if (unitFilter !== "all" && item.unit !== unitFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === "name") {
          cmp = a.name.localeCompare(b.name);
        } else if (sortBy === "available") {
          cmp = a.availableStock - b.availableStock;
        } else if (sortBy === "on_hand") {
          cmp = a.onHandStock - b.onHandStock;
        } else if (sortBy === "cost") {
          cmp = a.costPerUnit - b.costPerUnit;
        }
        return sortDirection === "asc" ? cmp : -cmp;
      });
  }, [ingredients, searchQuery, statusFilter, unitFilter, sortBy, sortDirection]);

  function handleSort(column: "name" | "available" | "on_hand" | "cost") {
    if (sortBy === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDirection("asc");
    }
  }

  function getStatusBadge(status: StockStatus) {
    switch (status) {
      case "in_stock":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
            In Stock
          </span>
        );
      case "low_stock":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            Low Stock
          </span>
        );
      case "out_of_stock":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300">
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            Out of Stock
          </span>
        );
      case "inactive":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700 border border-gray-300">
            Inactive
          </span>
        );
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B1E1E]/10 border border-[#8B1E1E]/20 text-[#8B1E1E] text-xs font-black uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E5A83B]" />
            <span>Realtime Inventory & Raw Materials</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-[#2A1A17]">
            Stock & Ingredient Management
          </h1>
          <p className="text-xs md:text-sm text-[#2A1A17]/70">
            Audit-backed stock levels, automated checkout reservations, and receipt logging.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => setIsDailyStockOpen(true)}
            size="sm"
            className="bg-[#E5A83B] hover:bg-[#d4972a] text-[#2A1A17] font-black text-xs shadow-xs"
          >
            <ClipboardList className="w-3.5 h-3.5 mr-1.5 text-[#8B1E1E]" />
            <span>Daily Stock Entry</span>
          </Button>

          <Button
            onClick={() => {
              setSelectedIngredient(null);
              setIsReceiveOpen(true);
            }}
            size="sm"
            className="bg-[#2A1A17] hover:bg-[#3d2723] text-[#FDF8F0] font-bold text-xs"
          >
            <PackagePlus className="w-3.5 h-3.5 mr-1.5 text-[#E5A83B]" />
            <span>Receive Stock</span>
          </Button>

          <Button
            onClick={() => {
              setSelectedIngredient(null);
              setIsAdjustOpen(true);
            }}
            variant="outline"
            size="sm"
            className="border-[#2A1A17]/30 hover:bg-black/5 font-bold text-xs text-[#2A1A17]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-[#8B1E1E]" />
            <span>Adjust Stock</span>
          </Button>

          <Button
            onClick={() => {
              setSelectedIngredient(null);
              setIsWastageOpen(true);
            }}
            variant="outline"
            size="sm"
            className="border-[#2A1A17]/30 hover:bg-black/5 font-bold text-xs text-[#2A1A17]"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5 text-red-600" />
            <span>Log Wastage</span>
          </Button>

          <Button
            onClick={() => setIsAddOpen(true)}
            size="sm"
            className="bg-[#8B1E1E] hover:bg-[#721818] text-[#FDF8F0] font-bold text-xs shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            <span>Add Ingredient</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-[#2A1A17]/10 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#2A1A17]/60 tracking-wider">
            Active Ingredients
          </span>
          <p className="font-display font-black text-2xl text-[#2A1A17] mt-1">
            {metrics?.totalActiveIngredients ?? ingredients.length}
          </p>
          <p className="text-[11px] text-[#2A1A17]/60 mt-0.5">Tracked in recipe engine</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#2A1A17]/10 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-green-700 tracking-wider">
            In Stock
          </span>
          <p className="font-display font-black text-2xl text-green-700 mt-1">
            {metrics?.inStockCount ?? 0}
          </p>
          <p className="text-[11px] text-green-800 font-semibold mt-0.5">Healthy supply levels</p>
        </div>

        <div
          onClick={() => setStatusFilter("low_stock")}
          className={`p-4 rounded-2xl border shadow-xs cursor-pointer transition-colors ${
            (metrics?.lowStockCount ?? 0) > 0
              ? "bg-amber-50/70 border-amber-300 hover:bg-amber-100/50"
              : "bg-white border-[#2A1A17]/10 hover:bg-[#FAF4EA]"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">
            Low Stock Alerts
          </span>
          <p className="font-display font-black text-2xl text-amber-700 mt-1">
            {metrics?.lowStockCount ?? 0}
          </p>
          <p className="text-[11px] text-amber-800 font-semibold mt-0.5">
            {(metrics?.lowStockCount ?? 0) > 0 ? "Requires reordering" : "No active warnings"}
          </p>
        </div>

        <div
          onClick={() => setStatusFilter("out_of_stock")}
          className={`p-4 rounded-2xl border shadow-xs cursor-pointer transition-colors ${
            (metrics?.outOfStockCount ?? 0) > 0
              ? "bg-red-50/70 border-red-300 hover:bg-red-100/50"
              : "bg-white border-[#2A1A17]/10 hover:bg-[#FAF4EA]"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-red-700 tracking-wider">
            Out of Stock
          </span>
          <p className="font-display font-black text-2xl text-red-700 mt-1">
            {metrics?.outOfStockCount ?? 0}
          </p>
          <p className="text-[11px] text-red-800 font-semibold mt-0.5">
            {(metrics?.outOfStockCount ?? 0) > 0 ? "Recipes disabled" : "All items available"}
          </p>
        </div>

        <div className="col-span-2 md:col-span-1 p-4 rounded-2xl bg-white border border-[#2A1A17]/10 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[#8B1E1E] tracking-wider">
            Est. Stock Value
          </span>
          <p className="font-display font-black text-2xl text-[#8B1E1E] mt-1">
            ₹{(metrics?.totalEstimatedValue ?? 0).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="text-[11px] text-[#2A1A17]/60 mt-0.5">Based on cost per unit</p>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#2A1A17]/10 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#2A1A17]/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search ingredient by name or SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-[#FAF4EA]/50 border-[#2A1A17]/20 text-xs focus-visible:ring-[#8B1E1E]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Unit Filter */}
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value as any)}
              className="h-9 px-3 rounded-xl border border-[#2A1A17]/20 bg-[#FAF4EA]/50 text-xs font-semibold text-[#2A1A17] focus:outline-none focus:ring-1 focus:ring-[#8B1E1E]"
            >
              <option value="all">All Units</option>
              <option value="g">Grams (g)</option>
              <option value="kg">Kilograms (kg)</option>
              <option value="ml">Milliliters (ml)</option>
              <option value="l">Liters (l)</option>
              <option value="pcs">Pieces (pcs)</option>
              <option value="slice">Slices</option>
              <option value="portion">Portions</option>
              <option value="can">Cans</option>
              <option value="box">Boxes</option>
            </select>

            {/* Audit History Trigger */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedIngredient(null);
                setIsHistoryOpen(true);
              }}
              className="h-9 border-[#2A1A17]/20 text-xs font-bold text-[#2A1A17] hover:bg-black/5"
            >
              <History className="w-3.5 h-3.5 mr-1.5 text-[#2A1A17]/60" />
              <span>Full Audit Trail</span>
            </Button>

            {/* Refresh */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchInventoryData()}
              disabled={isLoading}
              className="h-9 px-2 text-[#8B1E1E] hover:bg-[#8B1E1E]/10"
              title="Refresh inventory"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* Status Pill Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#2A1A17]/10 text-xs font-bold">
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1 rounded-full transition-colors ${
              statusFilter === "all"
                ? "bg-[#8B1E1E] text-[#FDF8F0]"
                : "bg-[#FAF4EA] text-[#2A1A17]/70 hover:bg-[#FAF4EA]/80"
            }`}
          >
            All Items ({ingredients.length})
          </button>
          <button
            onClick={() => setStatusFilter("in_stock")}
            className={`px-3 py-1 rounded-full transition-colors ${
              statusFilter === "in_stock"
                ? "bg-green-700 text-white"
                : "bg-[#FAF4EA] text-green-800 hover:bg-green-100"
            }`}
          >
            In Stock ({metrics?.inStockCount ?? 0})
          </button>
          <button
            onClick={() => setStatusFilter("low_stock")}
            className={`px-3 py-1 rounded-full transition-colors ${
              statusFilter === "low_stock"
                ? "bg-amber-600 text-white"
                : "bg-[#FAF4EA] text-amber-800 hover:bg-amber-100"
            }`}
          >
            Low Stock ({metrics?.lowStockCount ?? 0})
          </button>
          <button
            onClick={() => setStatusFilter("out_of_stock")}
            className={`px-3 py-1 rounded-full transition-colors ${
              statusFilter === "out_of_stock"
                ? "bg-red-600 text-white"
                : "bg-[#FAF4EA] text-red-800 hover:bg-red-100"
            }`}
          >
            Out of Stock ({metrics?.outOfStockCount ?? 0})
          </button>
          <button
            onClick={() => setStatusFilter("inactive")}
            className={`px-3 py-1 rounded-full transition-colors ${
              statusFilter === "inactive"
                ? "bg-gray-700 text-white"
                : "bg-[#FAF4EA] text-gray-700 hover:bg-gray-200"
            }`}
          >
            Inactive
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchInventoryData()}
            className="text-xs font-bold"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Inventory Table (Desktop & Tablet) & Cards (Mobile) */}
      <div className="bg-white rounded-3xl border border-[#2A1A17]/10 shadow-xs overflow-hidden">
        {/* Desktop & Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#FAF4EA] border-b border-[#2A1A17]/10 text-[#2A1A17]/70 font-bold uppercase tracking-wider text-[11px]">
                <th
                  onClick={() => handleSort("name")}
                  className="px-6 py-3.5 cursor-pointer hover:text-[#8B1E1E]"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Ingredient / SKU</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="px-4 py-3.5">Status</th>
                <th
                  onClick={() => handleSort("on_hand")}
                  className="px-4 py-3.5 text-right cursor-pointer hover:text-[#8B1E1E]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>On-Hand</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="px-4 py-3.5 text-right">
                  <div className="flex items-center justify-end gap-1" title="Reserved in active customer checkouts">
                    <span>Reserved</span>
                    <ShieldAlert className="w-3 h-3 text-amber-600" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("available")}
                  className="px-4 py-3.5 text-right cursor-pointer hover:text-[#8B1E1E]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Available</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="px-4 py-3.5 text-right">Threshold</th>
                <th
                  onClick={() => handleSort("cost")}
                  className="px-4 py-3.5 text-right cursor-pointer hover:text-[#8B1E1E]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>Unit Cost</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </div>
                </th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A1A17]/10">
              {isLoading && ingredients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#2A1A17]/50 font-medium">
                    Loading ingredients...
                  </td>
                </tr>
              ) : filteredIngredients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#2A1A17]/60">
                    <Package className="w-8 h-8 mx-auto mb-2 text-[#2A1A17]/30" />
                    <p className="font-bold text-sm">No ingredients found</p>
                    <p className="text-xs text-[#2A1A17]/50 mt-0.5">
                      Try altering your search or status filter.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredIngredients.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#FAF4EA]/40 transition-colors group"
                  >
                    {/* Name & SKU */}
                    <td className="px-6 py-4">
                      <div className="font-bold text-sm text-[#2A1A17]">{item.name}</div>
                      <div className="text-[11px] font-mono text-[#2A1A17]/50">
                        SKU: {item.sku} &bull; Unit: {item.unit}
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-4">{getStatusBadge(item.status)}</td>

                    {/* On Hand */}
                    <td className="px-4 py-4 text-right font-mono font-bold text-sm text-[#2A1A17]">
                      {item.onHandStock} <span className="text-[10px] text-[#2A1A17]/60">{item.unit}</span>
                    </td>

                    {/* Reserved Stock */}
                    <td className="px-4 py-4 text-right font-mono text-sm">
                      {item.reservedStock > 0 ? (
                        <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          {item.reservedStock} {item.unit}
                        </span>
                      ) : (
                        <span className="text-[#2A1A17]/40">0</span>
                      )}
                    </td>

                    {/* Available Stock */}
                    <td className="px-4 py-4 text-right font-mono font-black text-sm">
                      <span
                        className={
                          item.availableStock <= 0
                            ? "text-red-700"
                            : item.availableStock <= item.lowStockThreshold
                            ? "text-amber-700"
                            : "text-green-700"
                        }
                      >
                        {item.availableStock}{" "}
                        <span className="text-[10px] font-normal">{item.unit}</span>
                      </span>
                    </td>

                    {/* Low Stock Threshold */}
                    <td className="px-4 py-4 text-right font-mono text-[#2A1A17]/70 text-xs">
                      {item.lowStockThreshold} {item.unit}
                    </td>

                    {/* Cost Per Unit */}
                    <td className="px-4 py-4 text-right font-mono text-[#2A1A17] text-xs">
                      ₹{item.costPerUnit.toFixed(2)}
                      <div className="text-[10px] text-[#2A1A17]/50">
                        Val: ₹{(item.availableStock * item.costPerUnit).toFixed(0)}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 opacity-90 group-hover:opacity-100">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIngredient(item);
                            setIsReceiveOpen(true);
                          }}
                          className="h-8 px-2 text-[#2A1A17] hover:bg-[#FAF4EA] text-xs font-semibold"
                          title="Receive Stock"
                        >
                          <PackagePlus className="w-3.5 h-3.5 mr-1 text-[#E5A83B]" />
                          Receive
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIngredient(item);
                            setIsAdjustOpen(true);
                          }}
                          className="h-8 px-2 text-[#2A1A17] hover:bg-[#FAF4EA] text-xs font-semibold"
                          title="Adjust Stock"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 mr-1 text-[#8B1E1E]" />
                          Adjust
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIngredient(item);
                            setIsWastageOpen(true);
                          }}
                          className="h-8 px-2 text-red-700 hover:bg-red-50 text-xs font-semibold"
                          title="Log Wastage"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIngredient(item);
                            setIsHistoryOpen(true);
                          }}
                          className="h-8 px-2 text-[#2A1A17]/70 hover:bg-black/5 text-xs font-semibold"
                          title="View History"
                        >
                          <History className="w-3.5 h-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIngredient(item);
                            setIsEditOpen(true);
                          }}
                          className="h-8 px-2 text-[#2A1A17]/70 hover:bg-black/5 text-xs font-semibold"
                          title="Edit Ingredient"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View (Cards) */}
        <div className="md:hidden divide-y divide-[#2A1A17]/10">
          {isLoading && ingredients.length === 0 ? (
            <div className="py-12 text-center text-[#2A1A17]/50 font-medium">
              Loading ingredients...
            </div>
          ) : filteredIngredients.length === 0 ? (
            <div className="py-12 text-center text-[#2A1A17]/60">
              <Package className="w-8 h-8 mx-auto mb-2 text-[#2A1A17]/30" />
              <p className="font-bold text-sm">No ingredients found</p>
            </div>
          ) : (
            filteredIngredients.map((item) => (
              <div key={item.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[#2A1A17]">{item.name}</h3>
                    <p className="text-[11px] font-mono text-[#2A1A17]/50">
                      SKU: {item.sku} &bull; Unit: {item.unit}
                    </p>
                  </div>
                  {getStatusBadge(item.status)}
                </div>

                {/* Stock Stats Grid */}
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#FAF4EA] text-center text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#2A1A17]/60 block">
                      On-Hand
                    </span>
                    <span className="font-mono font-bold text-[#2A1A17]">
                      {item.onHandStock} {item.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-700 block">
                      Reserved
                    </span>
                    <span className="font-mono font-bold text-amber-700">
                      {item.reservedStock} {item.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#2A1A17]/60 block">
                      Available
                    </span>
                    <span
                      className={`font-mono font-black ${
                        item.availableStock <= 0
                          ? "text-red-700"
                          : item.availableStock <= item.lowStockThreshold
                          ? "text-amber-700"
                          : "text-green-700"
                      }`}
                    >
                      {item.availableStock} {item.unit}
                    </span>
                  </div>
                </div>

                {/* Mobile Action Buttons */}
                <div className="flex items-center gap-1.5 pt-1 overflow-x-auto">
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedIngredient(item);
                      setIsReceiveOpen(true);
                    }}
                    className="h-8 px-2.5 text-xs bg-[#2A1A17] text-[#FDF8F0] font-bold"
                  >
                    <PackagePlus className="w-3.5 h-3.5 mr-1 text-[#E5A83B]" />
                    Receive
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedIngredient(item);
                      setIsAdjustOpen(true);
                    }}
                    className="h-8 px-2.5 text-xs border-[#2A1A17]/30 text-[#2A1A17] font-bold"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 mr-1 text-[#8B1E1E]" />
                    Adjust
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedIngredient(item);
                      setIsWastageOpen(true);
                    }}
                    className="h-8 px-2 text-xs border-red-300 text-red-700 font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedIngredient(item);
                      setIsHistoryOpen(true);
                    }}
                    className="h-8 px-2 text-xs border-[#2A1A17]/20 text-[#2A1A17]"
                  >
                    <History className="w-3.5 h-3.5" />
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedIngredient(item);
                      setIsEditOpen(true);
                    }}
                    className="h-8 px-2 text-xs border-[#2A1A17]/20 text-[#2A1A17]"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modals */}
      <AddIngredientModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={() => fetchInventoryData()}
      />

      {selectedIngredient && (
        <EditIngredientModal
          isOpen={isEditOpen}
          ingredient={selectedIngredient}
          onClose={() => {
            setIsEditOpen(false);
            setSelectedIngredient(null);
          }}
          onSuccess={() => fetchInventoryData()}
        />
      )}

      <DailyStockEntryModal
        isOpen={isDailyStockOpen}
        ingredients={ingredients}
        onClose={() => setIsDailyStockOpen(false)}
        onSuccess={() => fetchInventoryData()}
      />

      <ReceiveStockModal
        isOpen={isReceiveOpen}
        ingredients={ingredients}
        selectedIngredientId={selectedIngredient?.id}
        onClose={() => {
          setIsReceiveOpen(false);
          setSelectedIngredient(null);
        }}
        onSuccess={() => fetchInventoryData()}
      />

      <AdjustStockModal
        isOpen={isAdjustOpen}
        ingredients={ingredients}
        selectedIngredientId={selectedIngredient?.id}
        onClose={() => {
          setIsAdjustOpen(false);
          setSelectedIngredient(null);
        }}
        onSuccess={() => fetchInventoryData()}
      />

      <LogWastageModal
        isOpen={isWastageOpen}
        ingredients={ingredients}
        selectedIngredientId={selectedIngredient?.id}
        onClose={() => {
          setIsWastageOpen(false);
          setSelectedIngredient(null);
        }}
        onSuccess={() => fetchInventoryData()}
      />

      <StockHistoryModal
        isOpen={isHistoryOpen}
        ingredient={selectedIngredient}
        onClose={() => {
          setIsHistoryOpen(false);
          setSelectedIngredient(null);
        }}
      />
    </div>
  );
}
