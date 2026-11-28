// ============================================================================
// 404.cafe — Cart Types & Data Contracts (Stage 4)
// ============================================================================

export interface CartCustomisation {
  id: string;
  name: string;
  priceDelta: number;
  type: "exclusion" | "addon";
}

export interface CartItem {
  id: string; // Unique deterministic line ID: `${productId}_${variantId}_${customisationsHash}`
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl: string;
  variantId: string;
  variantName: string;
  baseVariantPrice: number;
  unitPrice: number; // baseVariantPrice + sum(addon priceDelta)
  quantity: number;
  customisations: CartCustomisation[];
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  totalItems: number;
  isLoaded: boolean;
  addItem: (item: Omit<CartItem, "id" | "unitPrice">) => { success: boolean; reason?: string };
  updateQuantity: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}
