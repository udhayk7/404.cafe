"use client";

import {
  Bell,
  CheckCircle2,
  ChefHat,
  Flame,
  History,
  LayoutGrid,
} from "lucide-react";
import type { KitchenSummaryCounts } from "@/types/kitchen";

interface KitchenSummaryBarProps {
  counts: KitchenSummaryCounts;
  currentView: "active" | "completed";
  onSelectView: (view: "active" | "completed") => void;
  selectedColumnFilter?: string | null;
  onSelectColumnFilter?: (status: string | null) => void;
}

export function KitchenSummaryBar({
  counts,
  currentView,
  onSelectView,
  selectedColumnFilter,
  onSelectColumnFilter,
}: KitchenSummaryBarProps) {
  const tabs = [
    {
      id: "placed",
      label: "1. Incoming",
      count: counts.placed,
      icon: Bell,
      color: "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100",
      activeColor: "border-amber-600 bg-amber-600 text-white shadow-sm",
      badgeColor: "bg-amber-700 text-white",
    },
    {
      id: "accepted",
      label: "2. Queued",
      count: counts.accepted,
      icon: Flame,
      color: "border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100",
      activeColor: "border-blue-600 bg-blue-600 text-white shadow-sm",
      badgeColor: "bg-blue-700 text-white",
    },
    {
      id: "preparing",
      label: "3. On Flat-Top",
      count: counts.preparing,
      icon: ChefHat,
      color: "border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100",
      activeColor: "border-orange-600 bg-orange-600 text-white shadow-sm",
      badgeColor: "bg-orange-700 text-white",
    },
    {
      id: "ready",
      label: "4. Ready Call",
      count: counts.ready,
      icon: CheckCircle2,
      color: "border-green-300 bg-green-50 text-green-900 hover:bg-green-100",
      activeColor: "border-green-600 bg-green-600 text-white shadow-sm",
      badgeColor: "bg-green-700 text-white",
    },
  ];

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-3xl border-2 border-diner-cream-300 shadow-diner-sm">
      {/* Active Operational Columns Summary */}
      <div className="flex flex-wrap items-center gap-2 flex-1">
        <button
          type="button"
          onClick={() => {
            onSelectView("active");
            if (onSelectColumnFilter) onSelectColumnFilter(null);
          }}
          className={`flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border ${
            currentView === "active" && !selectedColumnFilter
              ? "bg-[#2A1A17] text-diner-cream-50 border-[#2A1A17] shadow-sm"
              : "bg-diner-cream-100 text-diner-espresso-800 border-diner-cream-300 hover:bg-diner-cream-200"
          }`}
          title="View all 4 operational columns"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Active Board</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-black bg-diner-burgundy-600 text-white">
            {counts.totalActive}
          </span>
        </button>

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isFilterActive = currentView === "active" && selectedColumnFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectView("active");
                if (onSelectColumnFilter) {
                  onSelectColumnFilter(selectedColumnFilter === tab.id ? null : tab.id);
                }
              }}
              className={`flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-bold transition-all border ${
                isFilterActive ? tab.activeColor : tab.color
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                  isFilterActive ? "bg-white text-diner-espresso-950" : tab.badgeColor
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Completed Today Button */}
      <div className="flex items-center gap-2 border-t sm:border-t-0 sm:border-l border-diner-cream-200 pt-2 sm:pt-0 sm:pl-3">
        <button
          type="button"
          onClick={() => {
            onSelectView(currentView === "completed" ? "active" : "completed");
            if (onSelectColumnFilter) onSelectColumnFilter(null);
          }}
          className={`w-full sm:w-auto flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all border ${
            currentView === "completed"
              ? "bg-[#8B1E1E] text-white border-[#8B1E1E] shadow-sm"
              : "bg-diner-cream-100 text-diner-espresso-700 border-diner-cream-300 hover:bg-diner-cream-200"
          }`}
          title="View orders completed today"
        >
          <History className="w-3.5 h-3.5" />
          <span>Completed Today</span>
          <span className="w-5 h-5 rounded-full text-[11px] font-black bg-white/20 text-current flex items-center justify-center">
            {counts.completedToday}
          </span>
        </button>
      </div>
    </div>
  );
}
