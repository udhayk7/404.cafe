// ============================================================================
// 404.cafe — Stage 9: Admin Panel & Menu Management Types
// Module: types/menu.ts
// ============================================================================

export interface MenuCategoryAdmin {
  id: string;
  outletId: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface MenuVariantAdmin {
  id: string;
  productId: string;
  name: string;
  sku: string | null;
  price: number;
  isDefault: boolean;
  isActive: boolean;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateVariantInput {
  productId: string;
  name: string;
  sku?: string | null;
  price: number;
  isDefault?: boolean;
  isActive?: boolean;
  displayOrder?: number;
}

export interface UpdateVariantInput {
  name?: string;
  sku?: string | null;
  price?: number;
  isDefault?: boolean;
  isActive?: boolean;
  displayOrder?: number;
}

export interface MenuCustomisationOptionAdmin {
  id: string;
  groupId: string;
  name: string;
  priceDelta: number;
  isDefault: boolean;
  isAvailable: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomisationOptionInput {
  groupId: string;
  name: string;
  priceDelta?: number;
  isDefault?: boolean;
  isAvailable?: boolean;
  displayOrder?: number;
}

export interface UpdateCustomisationOptionInput {
  name?: string;
  priceDelta?: number;
  isDefault?: boolean;
  isAvailable?: boolean;
  displayOrder?: number;
}

export interface MenuCustomisationGroupAdmin {
  id: string;
  outletId: string;
  name: string;
  description: string | null;
  minSelection: number;
  maxSelection: number;
  isRequired: boolean;
  displayOrder?: number;
  options: MenuCustomisationOptionAdmin[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCustomisationGroupInput {
  productId?: string;
  name: string;
  description?: string | null;
  minSelection?: number;
  maxSelection?: number;
  isRequired?: boolean;
  displayOrder?: number;
}

export interface UpdateCustomisationGroupInput {
  name?: string;
  description?: string | null;
  minSelection?: number;
  maxSelection?: number;
  isRequired?: boolean;
  displayOrder?: number;
}

export interface MenuProductAdmin {
  id: string;
  outletId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isVeg: boolean;
  isActive: boolean;
  isSignature: boolean;
  preparationTimeMinutes: number;
  displayOrder: number;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  variants: MenuVariantAdmin[];
  customisationGroups: MenuCustomisationGroupAdmin[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  categoryId: string;
  name: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean;
  isActive?: boolean;
  isSignature?: boolean;
  preparationTimeMinutes?: number;
  displayOrder?: number;
  // Initial default variant
  variantName?: string;
  price?: number;
  sku?: string | null;
}

export interface UpdateProductInput {
  categoryId?: string;
  name?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean;
  isActive?: boolean;
  isSignature?: boolean;
  preparationTimeMinutes?: number;
  displayOrder?: number;
}
