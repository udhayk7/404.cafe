"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatCurrency } from "@/lib/utils";

interface SalesOpexComparisonChartProps {
  salesData: Array<{ date: string; label: string; netSales: number }>;
  expenseData: Array<{ date: string; amount: number }>;
}

export function SalesOpexComparisonChart({
  salesData,
  expenseData,
}: SalesOpexComparisonChartProps) {
  // Merge sales and expense dates
  const dateMap = new Map<string, { label: string; sales: number; opex: number }>();

  for (const s of salesData) {
    dateMap.set(s.date, { label: s.label, sales: s.netSales, opex: 0 });
  }

  for (const e of expenseData) {
    const existing = dateMap.get(e.date);
    if (existing) {
      existing.opex = e.amount;
    } else {
      dateMap.set(e.date, {
        label: e.date.slice(5),
        sales: 0,
        opex: e.amount,
      });
    }
  }

  const chartData = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([_, val]) => val);

  if (chartData.length === 0) {
    return (
      <div className="w-full h-64 flex flex-col items-center justify-center rounded-xl bg-diner-cream-50/50 border border-dashed border-diner-cream-300 text-diner-espresso-400 text-xs">
        <p className="font-bold">No comparison data available for this range</p>
        <p className="text-[10px] text-diner-espresso-300 mt-0.5">
          Sales and operating expenses will compare side-by-side
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE3D3" />
          <XAxis
            dataKey="label"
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
            content={({ active, payload, label }) => {
              if (active && payload && payload.length) {
                const salesVal = (payload.find((p) => p.dataKey === "sales")?.value as number) || 0;
                const opexVal = (payload.find((p) => p.dataKey === "opex")?.value as number) || 0;
                return (
                  <div className="p-3 bg-diner-espresso-900 text-diner-cream-50 rounded-xl shadow-lg border border-diner-espresso-800 text-xs">
                    <p className="font-bold">{label}</p>
                    <div className="mt-1 space-y-0.5">
                      <p className="text-emerald-400 font-semibold">
                        Sales: {formatCurrency(salesVal)}
                      </p>
                      <p className="text-diner-mustard-400 font-semibold">
                        OPEX: {formatCurrency(opexVal)}
                      </p>
                    </div>
                  </div>
                );
              }
              return null;
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ fontSize: "11px", paddingBottom: "10px" }}
          />
          <Bar name="Net Sales" dataKey="sales" fill="#8B1E1E" radius={[6, 6, 0, 0]} />
          <Bar name="Recorded OPEX" dataKey="opex" fill="#D97706" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
