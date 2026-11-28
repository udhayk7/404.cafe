"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { formatCurrency } from "@/lib/utils";

interface CategoryPerformanceChartProps {
  data: Array<{
    category?: string;
    categoryName?: string;
    sales?: number;
    itemsSold?: number;
    revenue: number;
  }>;
}

export function CategoryPerformanceChart({
  data,
}: CategoryPerformanceChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center rounded-xl bg-diner-cream-50/50 border border-dashed border-diner-cream-300 text-diner-espresso-400 text-xs">
        <p className="font-bold">No category volume recorded</p>
        <p className="text-[10px] text-diner-espresso-300 mt-0.5">
          Burgers and beverages will break down here
        </p>
      </div>
    );
  }

  const formattedData = data.map((d) => ({
    name: d.categoryName || d.category || "Other",
    amount: d.revenue || 0,
    items: d.itemsSold !== undefined ? d.itemsSold : d.sales || 0,
  }));

  const colors = ["#8B1E1E", "#B91C1C", "#D97706", "#2A1A17", "#059669"];

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={formattedData}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE3D3" />
          <XAxis
            dataKey="name"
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
                    <p className="font-bold">{item.name}</p>
                    <p className="text-diner-mustard-400 font-extrabold mt-1">
                      {formatCurrency(item.amount)}
                    </p>
                    <p className="text-diner-espresso-300 text-[10px]">
                      {item.items} items sold
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
            {formattedData.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={colors[index % colors.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
