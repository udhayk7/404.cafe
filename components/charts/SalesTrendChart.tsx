"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatCurrency } from "@/lib/utils";

interface SalesTrendChartProps {
  data: Array<{
    hour?: string;
    date?: string;
    label?: string;
    revenue?: number;
    grossSales?: number;
    orders?: number;
    orderCount?: number;
  }>;
}

export function SalesTrendChart({ data }: SalesTrendChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center rounded-xl bg-diner-cream-50/50 border border-dashed border-diner-cream-300 text-diner-espresso-400 text-xs">
        <p className="font-bold">No sales velocity recorded for this period</p>
        <p className="text-[10px] text-diner-espresso-300 mt-0.5">
          Confirmed orders will plot here automatically
        </p>
      </div>
    );
  }

  // Normalize data keys
  const formattedData = data.map((d) => ({
    displayLabel: d.label || d.hour || d.date || "",
    amount: d.revenue !== undefined ? d.revenue : d.grossSales || 0,
    count: d.orderCount !== undefined ? d.orderCount : d.orders || 0,
  }));

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={formattedData}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <defs>
            <linearGradient id="dinerBurgundyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8B1E1E" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#8B1E1E" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE3D3" />
          <XAxis
            dataKey="displayLabel"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#7A6A65", fontSize: 10 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#7A6A65", fontSize: 11 }}
            tickFormatter={(val) => `₹${val}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const item = payload[0].payload;
                return (
                  <div className="p-3 bg-diner-espresso-900 text-diner-cream-50 rounded-xl shadow-lg border border-diner-espresso-800 text-xs">
                    <p className="font-bold">{item.displayLabel}</p>
                    <p className="text-diner-mustard-400 font-extrabold mt-1">
                      {formatCurrency(item.amount)}
                    </p>
                    <p className="text-diner-espresso-300 text-[10px]">
                      {item.count} orders
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Area
            type="monotone"
            dataKey="amount"
            stroke="#8B1E1E"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#dinerBurgundyGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
