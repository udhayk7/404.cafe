// ============================================================================
// 404.cafe — DEMONSTRATION DATA ONLY
// This file provides realistic placeholder and mock data for UI testing and layout
// verification during Stage 1. It is explicitly decoupled from future database integration.
// IMPORTANT: All products, variants, and descriptions below are PLACEHOLDERS only.
// Official menu products, recipes, and prices will be seeded during Stage 2 & Stage 9.
// ============================================================================

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  imageUrl: string;
}

export interface ProductVariant {
  name: string;
  price: number;
}

export interface Product {
  id: string;
  slug: string;
  categorySlug: string;
  name: string;
  tagline: string;
  description: string;
  isVeg: boolean;
  basePrice: number;
  imageUrl: string;
  isAvailable: boolean;
  preparationMinutes: number;
  isSignature?: boolean;
  variants: ProductVariant[];
}

export interface CustomisationOption {
  id: string;
  name: string;
  priceDelta: number;
  type: "exclusion" | "addon";
}

export interface OrderItemDemo {
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  customisations: string[];
}

export interface OrderDemo {
  id: string;
  token: string;
  customerName: string;
  customerPhone: string;
  orderType: "dine_in" | "takeaway";
  status: "new" | "preparing" | "ready" | "completed";
  paymentStatus: "PAID" | "PENDING";
  items: OrderItemDemo[];
  totalAmount: number;
  createdAtMinutesAgo: number;
  notes?: string;
}

export interface InventoryItemDemo {
  id: string;
  name: string;
  category: string;
  currentStock: number;
  unit: string;
  lowStockThreshold: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  lastReconciled: string;
}

export interface ExpenseDemo {
  id: string;
  category: "generator" | "staff" | "petrol" | "utilities" | "miscellaneous";
  amount: number;
  paymentMode: "cash" | "upi" | "bank_transfer";
  description: string;
  incurredOn: string;
}

// ----------------------------------------------------------------------------
// Categories (Consistent with PROJECT_SPEC.md & Approved Visual Reference)
// ----------------------------------------------------------------------------
export const DEMO_CATEGORIES: Category[] = [
  {
    id: "cat-1",
    slug: "classic-chicken",
    name: "Classic Chicken",
    description: "Our signature chicken burgers.",
    iconName: "Drumstick",
    imageUrl: "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "cat-2",
    slug: "chicken-smash",
    name: "Chicken Smash",
    description: "Crispy edges. Juicy chicken.",
    iconName: "Flame",
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "cat-3",
    slug: "beef-smash",
    name: "Beef Smash",
    description: "Bold beef. Smash perfection.",
    iconName: "Beef",
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "cat-4",
    slug: "loaded-burgers",
    name: "Loaded Burgers",
    description: "Bigger. Heavier. More loaded.",
    iconName: "Layers",
    imageUrl: "https://images.unsplash.com/photo-1586816001966-79b736744398?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "cat-5",
    slug: "drinks",
    name: "Drinks",
    description: "Refreshing mojitos & more.",
    iconName: "CupSoda",
    imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80",
  },
];

// ----------------------------------------------------------------------------
// Products (Clearly Labelled Demonstration Placeholders — No Invented Cafe Data)
// ----------------------------------------------------------------------------
export const DEMO_PRODUCTS: Product[] = [
  // Beef Smash (Matching Reference Image 2)
  {
    id: "prod-beef-1",
    slug: "og-beef-smash",
    categorySlug: "beef-smash",
    name: "OG Beef Smash [Placeholder]",
    tagline: "[Placeholder: Classic smashed beef]",
    description: "Classic smashed beef, cheese, lettuce, tomato, house sauce.",
    isVeg: false,
    basePrice: 199,
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 12,
    variants: [
      { name: "Single Patty [Placeholder]", price: 199 },
      { name: "Double Patty [Placeholder]", price: 274 },
    ],
  },
  {
    id: "prod-beef-2",
    slug: "404-beef-smash",
    categorySlug: "beef-smash",
    name: "404 Beef Smash [Placeholder]",
    tagline: "[Placeholder: House special with extra cheese]",
    description: "Our house special with extra cheese and 404 sauce.",
    isVeg: false,
    basePrice: 219,
    imageUrl: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    isSignature: true,
    preparationMinutes: 14,
    variants: [
      { name: "Single Patty [Placeholder]", price: 219 },
      { name: "Double Patty [Placeholder]", price: 294 },
    ],
  },
  {
    id: "prod-beef-3",
    slug: "chimichurri-beef-smash",
    categorySlug: "beef-smash",
    name: "Chimichurri Beef Smash [Placeholder]",
    tagline: "[Placeholder: Herby chimichurri smash]",
    description: "Herby chimichurri, melted cheese and a bold beef smash.",
    isVeg: false,
    basePrice: 229,
    imageUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 14,
    variants: [
      { name: "Single Patty [Placeholder]", price: 229 },
      { name: "Double Patty [Placeholder]", price: 304 },
    ],
  },
  {
    id: "prod-beef-4",
    slug: "mushroom-beef-smash",
    categorySlug: "beef-smash",
    name: "Mushroom Beef Smash [Placeholder]",
    tagline: "[Placeholder: Sautéed mushrooms & cheese]",
    description: "Sautéed mushrooms, cheese and house sauce.",
    isVeg: false,
    basePrice: 239,
    imageUrl: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 15,
    variants: [
      { name: "Single Patty [Placeholder]", price: 239 },
      { name: "Double Patty [Placeholder]", price: 314 },
    ],
  },

  // Classic Chicken
  {
    id: "prod-chk-1",
    slug: "crispy-buttermilk-chicken",
    categorySlug: "classic-chicken",
    name: "Crispy Buttermilk Chicken [Placeholder]",
    tagline: "[Placeholder: Fried chicken burger]",
    description: "24-hour buttermilk-brined fried chicken fillet with house seasoning and pickle chips.",
    isVeg: false,
    basePrice: 229,
    imageUrl: "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 16,
    variants: [
      { name: "Regular Crunch [Placeholder]", price: 229 },
      { name: "Extra Spicy Heat [Placeholder]", price: 239 },
    ],
  },

  // Chicken Smash
  {
    id: "prod-chk-smash-1",
    slug: "classic-chicken-smash",
    categorySlug: "chicken-smash",
    name: "Classic Chicken Smash [Placeholder]",
    tagline: "[Placeholder: Smashed chicken burger]",
    description: "Smash-seared chicken patty, melted cheddar, dill pickles, grilled onions, and house sauce.",
    isVeg: false,
    basePrice: 189,
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 12,
    variants: [
      { name: "Single Patty [Placeholder]", price: 189 },
      { name: "Double Patty [Placeholder]", price: 249 },
    ],
  },

  // Loaded Burgers
  {
    id: "prod-loaded-1",
    slug: "loaded-burger-stack",
    categorySlug: "loaded-burgers",
    name: "Towering Diner Loaded [Placeholder]",
    tagline: "[Placeholder: Towering loaded burger]",
    description: "Double beef smash, fried sunny egg, crispy shallots, melted cheddar, and secret sauce.",
    isVeg: false,
    basePrice: 299,
    imageUrl: "https://images.unsplash.com/photo-1586816001966-79b736744398?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 15,
    variants: [
      { name: "Double Stack [Placeholder]", price: 299 },
      { name: "Triple Monster [Placeholder]", price: 389 },
    ],
  },

  // Drinks
  {
    id: "prod-drink-1",
    slug: "classic-mint-lime-cooler",
    categorySlug: "drinks",
    name: "Mint Lime Mojito Cooler [Placeholder]",
    tagline: "[Placeholder: Refreshing chilled drink]",
    description: "Fresh crushed mint, lime wedges, cane sugar, and sparkling soda over ice.",
    isVeg: true,
    basePrice: 99,
    imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 3,
    variants: [
      { name: "Regular 350ml [Placeholder]", price: 99 },
      { name: "Large 500ml [Placeholder]", price: 129 },
    ],
  },
  {
    id: "prod-drink-2",
    slug: "classic-fountain-soda",
    categorySlug: "drinks",
    name: "Classic Fountain Soda [Placeholder]",
    tagline: "[Placeholder: Chilled fountain soda]",
    description: "Chilled refreshing fountain soda served with crushed ice.",
    isVeg: true,
    basePrice: 60,
    imageUrl: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80",
    isAvailable: true,
    preparationMinutes: 2,
    variants: [
      { name: "Regular 350ml [Placeholder]", price: 60 },
      { name: "Large 500ml [Placeholder]", price: 90 },
    ],
  },
];

// ----------------------------------------------------------------------------
// Customisations (Placeholders for UI testing)
// ----------------------------------------------------------------------------
export const DEMO_CUSTOMISATIONS: CustomisationOption[] = [
  { id: "opt-1", name: "No Pickles [Placeholder]", priceDelta: 0, type: "exclusion" },
  { id: "opt-2", name: "No Raw Onions [Placeholder]", priceDelta: 0, type: "exclusion" },
  { id: "opt-3", name: "No Mustard [Placeholder]", priceDelta: 0, type: "exclusion" },
  { id: "opt-4", name: "Sauce on the Side [Placeholder]", priceDelta: 0, type: "exclusion" },
  { id: "opt-5", name: "Extra Cheddar Slice [Placeholder]", priceDelta: 30, type: "addon" },
  { id: "opt-6", name: "Caramelized Onions [Placeholder]", priceDelta: 25, type: "addon" },
  { id: "opt-7", name: "House Mayo Dip [Placeholder]", priceDelta: 35, type: "addon" },
  { id: "opt-8", name: "Crispy Jalapeños [Placeholder]", priceDelta: 20, type: "addon" },
];

// ----------------------------------------------------------------------------
// Orders (For Kitchen & Admin Views — Placeholders)
// ----------------------------------------------------------------------------
export const DEMO_ORDERS: OrderDemo[] = [
  {
    id: "ord-101",
    token: "#A-101",
    customerName: "Rohan Sharma [Demo Guest]",
    customerPhone: "+91 98765 43210",
    orderType: "dine_in",
    status: "preparing",
    paymentStatus: "PAID",
    createdAtMinutesAgo: 8,
    notes: "Please toast bun extra crisp",
    totalAmount: 369,
    items: [
      {
        productName: "Classic Chicken Smash [Placeholder]",
        variantName: "Double Patty [Placeholder]",
        quantity: 1,
        unitPrice: 249,
        customisations: ["No Pickles [Placeholder]", "+ Extra Cheddar Slice [Placeholder]"],
      },
      {
        productName: "Classic Fountain Soda [Placeholder]",
        variantName: "Large 500ml [Placeholder]",
        quantity: 1,
        unitPrice: 90,
        customisations: [],
      },
    ],
  },
  {
    id: "ord-102",
    token: "#A-102",
    customerName: "Priya Nair [Demo Guest]",
    customerPhone: "+91 98111 22334",
    orderType: "takeaway",
    status: "new",
    paymentStatus: "PAID",
    createdAtMinutesAgo: 2,
    totalAmount: 274,
    items: [
      {
        productName: "Classic Beef Smash [Placeholder]",
        variantName: "Single Patty [Placeholder]",
        quantity: 1,
        unitPrice: 249,
        customisations: ["+ Caramelized Onions [Placeholder]", "No Mustard [Placeholder]"],
      },
    ],
  },
  {
    id: "ord-103",
    token: "#A-103",
    customerName: "Arjun Verma [Demo Guest]",
    customerPhone: "+91 97654 32198",
    orderType: "dine_in",
    status: "ready",
    paymentStatus: "PAID",
    createdAtMinutesAgo: 16,
    totalAmount: 548,
    items: [
      {
        productName: "Double Stack Beef Smash [Placeholder]",
        variantName: "Single Patty [Placeholder]",
        quantity: 1,
        unitPrice: 289,
        customisations: ["+ Extra Cheddar Slice [Placeholder]"],
      },
      {
        productName: "Crispy Buttermilk Chicken [Placeholder]",
        variantName: "Regular Crunch [Placeholder]",
        quantity: 1,
        unitPrice: 229,
        customisations: ["Sauce on the Side [Placeholder]"],
      },
    ],
  },
  {
    id: "ord-104",
    token: "#A-104",
    customerName: "Ananya Roy [Demo Guest]",
    customerPhone: "+91 99887 76655",
    orderType: "takeaway",
    status: "completed",
    paymentStatus: "PAID",
    createdAtMinutesAgo: 42,
    totalAmount: 249,
    items: [
      {
        productName: "Classic Chicken Smash [Placeholder]",
        variantName: "Single Patty [Placeholder]",
        quantity: 1,
        unitPrice: 189,
        customisations: [],
      },
      {
        productName: "Classic Fountain Soda [Placeholder]",
        variantName: "Regular 350ml [Placeholder]",
        quantity: 1,
        unitPrice: 60,
        customisations: [],
      },
    ],
  },
];

// ----------------------------------------------------------------------------
// Inventory Items (Placeholders)
// ----------------------------------------------------------------------------
export const DEMO_INVENTORY: InventoryItemDemo[] = [
  {
    id: "inv-1",
    name: "Brioche Buns [Placeholder]",
    category: "Bakery",
    currentStock: 42,
    unit: "pcs",
    lowStockThreshold: 50,
    status: "low_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-2",
    name: "Chicken Patties [Placeholder]",
    category: "Meat & Poultry",
    currentStock: 118,
    unit: "pcs",
    lowStockThreshold: 40,
    status: "in_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-3",
    name: "Beef Patties [Placeholder]",
    category: "Meat & Poultry",
    currentStock: 86,
    unit: "pcs",
    lowStockThreshold: 35,
    status: "in_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-4",
    name: "Cheddar Cheese Slices [Placeholder]",
    category: "Dairy",
    currentStock: 94,
    unit: "slices",
    lowStockThreshold: 50,
    status: "in_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-5",
    name: "Dill Pickle Chips [Placeholder]",
    category: "Toppings",
    currentStock: 350,
    unit: "grams",
    lowStockThreshold: 500,
    status: "low_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-6",
    name: "Diner Secret Sauce [Placeholder]",
    category: "Sauces & Condiments",
    currentStock: 1600,
    unit: "ml",
    lowStockThreshold: 600,
    status: "in_stock",
    lastReconciled: "Today, 10:30 AM",
  },
  {
    id: "inv-7",
    name: "Kraft Boxes & Wraps [Placeholder]",
    category: "Packaging",
    currentStock: 180,
    unit: "pcs",
    lowStockThreshold: 75,
    status: "in_stock",
    lastReconciled: "Today, 10:30 AM",
  },
];

// ----------------------------------------------------------------------------
// Expenses (Placeholders)
// ----------------------------------------------------------------------------
export const DEMO_EXPENSES: ExpenseDemo[] = [
  {
    id: "exp-1",
    category: "generator",
    amount: 1800,
    paymentMode: "cash",
    description: "Diesel top-up for backup generator (20 Litres) [Demo]",
    incurredOn: "Today",
  },
  {
    id: "exp-2",
    category: "staff",
    amount: 3200,
    paymentMode: "bank_transfer",
    description: "Daily support crew shifts & kitchen helper wages [Demo]",
    incurredOn: "Today",
  },
  {
    id: "exp-3",
    category: "petrol",
    amount: 450,
    paymentMode: "upi",
    description: "Emergency replenishment logistics run [Demo]",
    incurredOn: "Yesterday",
  },
  {
    id: "exp-4",
    category: "utilities",
    amount: 650,
    paymentMode: "upi",
    description: "Commercial drinking water refills (5 Cans) [Demo]",
    incurredOn: "Yesterday",
  },
];

// ----------------------------------------------------------------------------
// Dashboard & Analytics Demonstration Metrics
// ----------------------------------------------------------------------------
export const DEMO_METRICS = {
  todayRevenue: 18450,
  yesterdayRevenue: 16200,
  todayOrders: 46,
  yesterdayOrders: 41,
  itemsSold: 94,
  averageOrderValue: 401,
  estimatedGrossProfit: 11840,
  estimatedOperatingProfit: 6390,
  hourlySales: [
    { hour: "11 AM", orders: 2, revenue: 820 },
    { hour: "12 PM", orders: 6, revenue: 2450 },
    { hour: "1 PM", orders: 11, revenue: 4620 },
    { hour: "2 PM", orders: 8, revenue: 3200 },
    { hour: "3 PM", orders: 3, revenue: 1150 },
    { hour: "4 PM", orders: 2, revenue: 780 },
    { hour: "5 PM", orders: 4, revenue: 1540 },
    { hour: "6 PM", orders: 5, revenue: 1980 },
    { hour: "7 PM", orders: 9, revenue: 3820 },
    { hour: "8 PM", orders: 12, revenue: 5120 },
    { hour: "9 PM", orders: 7, revenue: 2890 },
  ],
  categoryPerformance: [
    { category: "Chicken Smash", sales: 38, revenue: 8420 },
    { category: "Beef Smash", sales: 29, revenue: 7850 },
    { category: "Classic Chicken", sales: 14, revenue: 3280 },
    { category: "Drinks", sales: 32, revenue: 2960 },
  ],
};
