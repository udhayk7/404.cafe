// ============================================================================
// 404.cafe — Inventory & Stock Management Type Definitions (Stage 8)
// ============================================================================

export type IngredientUnit =
  | "g"
  | "kg"
  | "ml"
  | "l"
  | "pcs"
  | "slice"
  | "piece"
  | "box"
  | "can"
  | "bottle"
  | "portion";

export const SUPPORTED_INGREDIENT_UNITS: { value: IngredientUnit; label: string }[] = [
  { value: "g", label: "Grams (g)" },
  { value: "kg", label: "Kilograms (kg)" },
  { value: "ml", label: "Millilitres (ml)" },
  { value: "l", label: "Litres (l)" },
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "piece", label: "Piece" },
  { value: "slice", label: "Slice" },
  { value: "box", label: "Box" },
  { value: "can", label: "Can" },
  { value: "bottle", label: "Bottle" },
  { value: "portion", label: "Portion" },
];

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "inactive";

export type InventoryMovementType =
  | "opening"
  | "receipt"
  | "reservation_hold"
  | "reservation_release"
  | "consumption"
  | "wastage"
  | "adjustment"
  | "reconciliation";

export interface Ingredient {
  id: string;
  outletId: string;
  name: string;
  sku: string | null;
  unit: IngredientUnit;
  costPerUnit: number;
  lowStockThreshold: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IngredientWithStock extends Ingredient {
  openingStock: number;
  receivedStock: number;
  adjustedStock: number;
  consumedStock: number;
  wastedStock: number;
  onHandStock: number; // opening + received + adjusted - consumed - wasted
  reservedStock: number;
  availableStock: number; // onHandStock - reservedStock
  status: StockStatus;
  lastUpdatedAt: string;
}

export interface InventorySummaryMetrics {
  totalActiveIngredients: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  recentMovementsCount: number;
  totalEstimatedValue: number;
}

export interface InventoryMovementRecord {
  id: string;
  outletId: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientUnit?: string;
  movementType: InventoryMovementType;
  quantity: number;
  referenceId: string | null;
  reason: string | null;
  loggedBy: string | null;
  staffName?: string | null;
  createdAt: string;
}

export interface CreateIngredientInput {
  name: string;
  sku?: string | null;
  unit: IngredientUnit;
  costPerUnit?: number;
  lowStockThreshold?: number;
  initialStock?: number;
  isActive?: boolean;
}

export interface UpdateIngredientInput {
  name?: string;
  sku?: string | null;
  unit?: IngredientUnit;
  costPerUnit?: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}

export interface StockReceiptInput {
  ingredientId: string;
  quantity: number;
  unit?: string;
  unitCost?: number;
  purchaseDate?: string;
  supplierReference?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface StockAdjustmentInput {
  ingredientId: string;
  adjustmentMode: "physical_count" | "delta";
  value: number; // target physical count OR delta
  unit?: string;
  reason: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface StockWastageInput {
  ingredientId: string;
  quantity: number;
  unit?: string;
  reason: string;
  notes?: string;
  idempotencyKey?: string;
}
