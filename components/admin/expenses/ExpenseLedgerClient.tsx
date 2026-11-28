"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  Wallet,
  Zap,
  Users,
  Edit2,
  Trash2,
  Sparkles,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ExpenseRecord, ExpenseCategory, ExpenseSummary } from "@/types/expenses";
import { RecordExpenseModal } from "./RecordExpenseModal";
import { EditExpenseModal } from "./EditExpenseModal";
import { DeleteExpenseModal } from "./DeleteExpenseModal";

interface ExpenseLedgerClientProps {
  isOwner?: boolean;
}

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  staff: "bg-emerald-50 text-emerald-700 border-emerald-200",
  generator: "bg-amber-50 text-amber-700 border-amber-200",
  petrol: "bg-orange-50 text-orange-700 border-orange-200",
  maintenance: "bg-blue-50 text-blue-700 border-blue-200",
  utilities: "bg-purple-50 text-purple-700 border-purple-200",
  packaging_supplies: "bg-pink-50 text-pink-700 border-pink-200",
  miscellaneous: "bg-diner-cream-100 text-diner-espresso-700 border-diner-cream-300",
};

export function ExpenseLedgerClient({ isOwner = true }: ExpenseLedgerClientProps) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary>({
    totalExpenses: 0,
    expenseCount: 0,
    byCategory: [],
  });

  const [dateFilter, setDateFilter] = useState<string>(isOwner ? "this_month" : "today");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<ExpenseRecord | null>(null);

  const fetchExpenses = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const today = new Date();
      let startStr = "";
      let endStr = "";

      const yyyyMmDd = (d: Date) => d.toISOString().split("T")[0];

      if (dateFilter === "today") {
        startStr = yyyyMmDd(today);
        endStr = startStr;
      } else if (dateFilter === "yesterday") {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        startStr = yyyyMmDd(y);
        endStr = startStr;
      } else if (dateFilter === "7days") {
        const d = new Date(today);
        d.setDate(d.getDate() - 6);
        startStr = yyyyMmDd(d);
        endStr = yyyyMmDd(today);
      } else if (dateFilter === "30days") {
        const d = new Date(today);
        d.setDate(d.getDate() - 29);
        startStr = yyyyMmDd(d);
        endStr = yyyyMmDd(today);
      } else if (dateFilter === "this_month") {
        startStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
        endStr = yyyyMmDd(today);
      } else if (dateFilter === "custom") {
        startStr = customStart;
        endStr = customEnd;
      }

      const params = new URLSearchParams();
      if (startStr) params.append("startDate", startStr);
      if (endStr) params.append("endDate", endStr);
      if (categoryFilter !== "all") params.append("category", categoryFilter);
      if (searchTerm.trim()) params.append("search", searchTerm.trim());

      const res = await fetch(`/api/admin/expenses?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to load expenses.");
      }

      const data = await res.json();
      setExpenses(data.expenses || []);
      setSummary(
        data.summary || { totalExpenses: 0, expenseCount: 0, byCategory: [] }
      );
    } catch (err: any) {
      setError(err.message || "Failed to fetch expense records.");
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, customStart, customEnd, categoryFilter, searchTerm]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleExportCsv = () => {
    const params = new URLSearchParams({
      type: "expenses",
      period: dateFilter,
    });
    if (dateFilter === "custom") {
      if (customStart) params.append("startDate", customStart);
      if (customEnd) params.append("endDate", customEnd);
    }
    window.open(`/api/admin/sales/export?${params.toString()}`, "_blank");
  };

  const topCategory =
    summary.byCategory.length > 0 ? summary.byCategory[0] : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-50 border border-diner-burgundy-200 text-diner-burgundy-700 text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Operational Outlays (OPEX Ledger)</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900">
            Operating Expenses
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Log and reconcile daily generator fuel, staff wages, logistics, and supplies.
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
              <span>Export CSV</span>
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => setIsRecordModalOpen(true)}
            className="font-bold text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            <span>Record New Expense</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between text-xs text-diner-espresso-500 font-semibold mb-1">
            <span>Period Total Expenses</span>
            <Wallet className="w-4 h-4 text-diner-burgundy-600" />
          </div>
          <p className="font-display font-black text-2xl text-diner-espresso-900">
            {formatCurrency(summary.totalExpenses)}
          </p>
          <p className="text-[10px] text-diner-espresso-400 mt-1">
            {summary.expenseCount} entries recorded
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between text-xs text-diner-espresso-500 font-semibold mb-1">
            <span>Top Outlay Category</span>
            <Zap className="w-4 h-4 text-diner-mustard-500" />
          </div>
          <p className="font-display font-black text-xl text-diner-espresso-900 capitalize">
            {topCategory ? topCategory.category.replace(/_/g, " ") : "None"}
          </p>
          <p className="text-[10px] text-diner-espresso-400 mt-1">
            {topCategory
              ? `${formatCurrency(topCategory.amount)} (${topCategory.percentage}%)`
              : "No expense data"}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between text-xs text-diner-espresso-500 font-semibold mb-1">
            <span>Active Categories</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-display font-black text-2xl text-diner-espresso-900">
            {summary.byCategory.length}
          </p>
          <p className="text-[10px] text-diner-espresso-400 mt-1">
            Categories with logged spend
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
          <div className="flex items-center justify-between text-xs text-diner-espresso-500 font-semibold mb-1">
            <span>Audit & Verification</span>
            <Receipt className="w-4 h-4 text-diner-espresso-600" />
          </div>
          <p className="font-display font-bold text-sm text-diner-espresso-800 mt-1">
            100% Audit Logged
          </p>
          <p className="text-[10px] text-diner-espresso-400 mt-1">
            Database triggers record all edits & voids
          </p>
        </div>
      </div>

      {/* Role Notice for Managers */}
      {!isOwner && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
          <span>
            <strong>Manager Daily Access: </strong>
            You can log and update daily store expenses. Historical expense ledgers and record voiding are reserved for the Cafe Owner.
          </span>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="p-4 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm space-y-3">
        {/* Date Filter Buttons */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(isOwner
              ? [
                  { id: "today", label: "Today" },
                  { id: "yesterday", label: "Yesterday" },
                  { id: "7days", label: "Last 7 Days" },
                  { id: "30days", label: "Last 30 Days" },
                  { id: "this_month", label: "This Month" },
                  { id: "custom", label: "Custom" },
                ]
              : [{ id: "today", label: "Today (Daily View)" }]
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setDateFilter(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                  dateFilter === p.id
                    ? "bg-diner-burgundy-600 text-white border-diner-burgundy-700 shadow-sm"
                    : "bg-white text-diner-espresso-700 border-diner-cream-300 hover:bg-diner-cream-50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={fetchExpenses}
            disabled={isLoading}
            className="text-xs h-8 text-diner-espresso-500"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>

        {/* Custom Date Range Picker */}
        {dateFilter === "custom" && (
          <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-200 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-diner-espresso-700">From:</span>
            <Input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 w-36 text-xs bg-white"
            />
            <span className="font-bold text-diner-espresso-700">To:</span>
            <Input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 w-36 text-xs bg-white"
            />
          </div>
        )}

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-diner-cream-100">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-diner-espresso-400" />
            <Input
              placeholder="Search descriptions (e.g. diesel, ice)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-diner-espresso-500">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-diner-cream-300 bg-white text-xs text-diner-espresso-800 font-medium focus:outline-none focus:ring-2 focus:ring-diner-burgundy-600"
            >
              <option value="all">All Categories</option>
              <option value="staff">Staff Wages</option>
              <option value="generator">Generator Fuel</option>
              <option value="petrol">Petrol & Logistics</option>
              <option value="maintenance">Maintenance</option>
              <option value="utilities">Utilities</option>
              <option value="packaging_supplies">Packaging Supplies</option>
              <option value="miscellaneous">Miscellaneous</option>
            </select>
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-diner-cream-300 bg-diner-cream-50/60 text-diner-espresso-400 uppercase font-semibold">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Logged By</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-diner-cream-200">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-diner-espresso-400">
                    <RefreshCw className="w-5 h-5 mx-auto animate-spin mb-2" />
                    <span>Loading expense entries...</span>
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Receipt className="w-8 h-8 text-diner-espresso-300 mx-auto mb-2" />
                    <p className="font-display font-bold text-sm text-diner-espresso-800">
                      No expenses found
                    </p>
                    <p className="text-xs text-diner-espresso-400 mt-1">
                      No operating expenses were recorded for the selected filter.
                    </p>
                  </td>
                </tr>
              ) : (
                expenses.map((expense) => {
                  const colorClass =
                    CATEGORY_COLORS[expense.category] ||
                    CATEGORY_COLORS.miscellaneous;

                  return (
                    <tr
                      key={expense.id}
                      className="hover:bg-diner-cream-50/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-diner-espresso-700 whitespace-nowrap">
                        {expense.incurredOn}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${colorClass}`}
                        >
                          {expense.category.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-diner-espresso-900 max-w-xs">
                        <div className="truncate">{expense.description}</div>
                        {expense.receiptUrl && (
                          <a
                            href={expense.receiptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-diner-burgundy-600 hover:underline mt-0.5 font-bold"
                          >
                            <span>View Bill</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="py-3 px-4 text-diner-espresso-600 uppercase text-[10px] font-bold whitespace-nowrap">
                        {expense.paymentMode.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-diner-espresso-600 whitespace-nowrap">
                        {expense.loggedByName || "Staff"}
                      </td>
                      <td className="py-3 px-4 text-right font-display font-black text-sm text-diner-espresso-900 whitespace-nowrap">
                        {formatCurrency(expense.amount)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setEditingExpense(expense)}
                            className="p-1.5 rounded-lg text-diner-espresso-500 hover:text-diner-espresso-900 hover:bg-diner-cream-100 transition-colors"
                            title="Edit expense notes"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeletingExpense(expense)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isOwner
                                ? "text-red-500 hover:text-red-700 hover:bg-red-50"
                                : "text-gray-300 cursor-not-allowed"
                            }`}
                            title={
                              isOwner
                                ? "Delete / Void expense"
                                : "Only Cafe Owner can delete expenses"
                            }
                            disabled={!isOwner}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <RecordExpenseModal
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        onSuccess={fetchExpenses}
      />

      <EditExpenseModal
        isOpen={!!editingExpense}
        expense={editingExpense}
        onClose={() => setEditingExpense(null)}
        onSuccess={fetchExpenses}
      />

      <DeleteExpenseModal
        isOpen={!!deletingExpense}
        expense={deletingExpense}
        onClose={() => setDeletingExpense(null)}
        onSuccess={fetchExpenses}
        isOwner={isOwner}
      />
    </div>
  );
}
