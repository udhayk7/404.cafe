// ============================================================================
// 404.cafe — Business Analytics & Executive KPI Types (Stage 10)
// Module: types/analytics.ts
// ============================================================================

import type { SalesMetrics } from "./sales";
import type { ExpenseCategoryStat } from "./expenses";

export interface BestSellingProduct {
  productId: string;
  productName: string;
  categoryName: string;
  quantitySold: number;
  revenue: number;
  averageUnitPrice: number;
}

export interface CategorySalesStat {
  categoryId: string;
  categoryName: string;
  itemsSold: number;
  revenue: number;
  percentage: number;
}

export interface IngredientWastageStat {
  ingredientName: string;
  unit: string;
  totalWastage: number;
  logCount: number;
}

export interface OperationalAnalytics {
  totalConsumptionMovements: number;
  totalWastageMovements: number;
  wastageByIngredient: IngredientWastageStat[];
  lowStockCount: number;
  outOfStockCount: number;
}

export interface ExpenseAnalytics {
  totalOpex: number;
  byCategory: ExpenseCategoryStat[];
  dailyExpenseTrend: { date: string; amount: number }[];
}

export interface ProfitSummary {
  grossRevenue: number; // Net sales
  cogsAvailable: boolean; // False if any items lack BOM recipe cost snapshot
  cogsStatus: "complete" | "incomplete" | "unavailable";
  missingCostItemsCount: number; // Number of items missing recipe cost
  recipeCogs: number | null; // Null if cogsAvailable is false
  grossProfit: number | null; // Null if cogsAvailable is false
  grossMarginPercent: number | null; // Null if cogsAvailable is false
  recordedOpex: number; // Logged operating expenses from expenses table
  recordedGatewayFees: number; // Actual recorded gateway fees from payments table
  estimatedGatewayFees: number; // Configurable estimate (separate from OPEX)
  isGatewayFeeEstimated: boolean; // True if using estimated rate
  paymentGatewayFees: number; // Recorded or estimated gateway fees
  operatingSurplus: number | null; // Estimated operating surplus (Null if cogs incomplete)
  surplusMarginPercent: number | null; // (operatingSurplus / grossRevenue) * 100
  disclaimer: string;
}

export interface AnalyticsDashboardData {
  period: string;
  startDate: string;
  endDate: string;
  sales: SalesMetrics;
  bestSellers: BestSellingProduct[];
  categories: CategorySalesStat[];
  operational: OperationalAnalytics;
  expenses: ExpenseAnalytics;
  profit: ProfitSummary | null; // Restricted to Owner
  isOwner: boolean;
}
