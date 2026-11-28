// ============================================================================
// 404.cafe — Menu Database & Business Logic Service (Stage 9)
// Path: lib/menu/db-service.ts
// Handles categories, products, variants, and customisation groups/options
// using cloud-compatible Supabase Admin Client (PostgREST)
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  MenuCategoryAdmin,
  CreateCategoryInput,
  UpdateCategoryInput,
  MenuProductAdmin,
  CreateProductInput,
  UpdateProductInput,
  MenuVariantAdmin,
  CreateVariantInput,
  UpdateVariantInput,
  MenuCustomisationGroupAdmin,
  CreateCustomisationGroupInput,
  UpdateCustomisationGroupInput,
  MenuCustomisationOptionAdmin,
  CreateCustomisationOptionInput,
  UpdateCustomisationOptionInput,
} from "@/types/menu";
import type { UserRole } from "@/types/database";

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/[^\w\-]+/g, "") // Remove all non-word chars
    .replace(/\-\-+/g, "-") // Replace multiple - with single -
    .replace(/^-+/, "") // Trim - from start of text
    .replace(/-+$/, ""); // Trim - from end of text
}

// ============================================================================
// 1. CATEGORY MANAGEMENT
// ============================================================================

export async function getCategoriesDb(
  outletId: string,
  options?: { includeInactive?: boolean }
): Promise<MenuCategoryAdmin[]> {
  const supabase = createAdminClient();
  let query = supabase
    .from("categories")
    .select(`
      id,
      outlet_id,
      name,
      slug,
      description,
      image_url,
      display_order,
      is_active,
      created_at,
      updated_at,
      products (id)
    `)
    .eq("outlet_id", outletId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to load categories: ${error.message}`);
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    outletId: row.outlet_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    displayOrder: row.display_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    productCount: Array.isArray(row.products) ? row.products.length : 0,
  }));
}

export async function createCategoryDb(
  outletId: string,
  input: CreateCategoryInput,
  userId?: string
): Promise<MenuCategoryAdmin> {
  const name = input.name?.trim();
  if (!name) {
    throw new Error("Category name is required.");
  }

  const slug = (input.slug?.trim() || slugify(name)).toLowerCase();
  if (!slug) {
    throw new Error("A valid URL slug is required for the category.");
  }

  const supabase = createAdminClient();

  // Duplicate slug check within outlet
  const { data: existing } = await supabase
    .from("categories")
    .select("id")
    .eq("outlet_id", outletId)
    .eq("slug", slug)
    .maybeSingle();

  if (existing) {
    throw new Error(`Another category with slug "${slug}" already exists in this outlet.`);
  }

  const { data: inserted, error } = await supabase
    .from("categories")
    .insert({
      outlet_id: outletId,
      name,
      slug,
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      display_order: input.displayOrder !== undefined ? Number(input.displayOrder) : 0,
      is_active: input.isActive !== false,
    })
    .select()
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to create category: ${error?.message || "Unknown error"}`);
  }

  const all = await getCategoriesDb(outletId, { includeInactive: true });
  const created = all.find((c) => c.id === inserted.id);
  if (!created) throw new Error("Failed to retrieve created category.");
  return created;
}

export async function updateCategoryDb(
  outletId: string,
  categoryId: string,
  input: UpdateCategoryInput,
  userId?: string
): Promise<MenuCategoryAdmin> {
  const supabase = createAdminClient();

  // Check category exists
  const { data: existing } = await supabase
    .from("categories")
    .select("id, slug")
    .eq("id", categoryId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!existing) {
    throw new Error("Category not found.");
  }

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Category name cannot be empty.");
    updates.name = name;
  }

  if (input.slug !== undefined) {
    const slug = slugify(input.slug);
    if (!slug) throw new Error("Category slug cannot be empty.");

    // Check duplicate slug excluding self
    const { data: dupCheck } = await supabase
      .from("categories")
      .select("id")
      .eq("outlet_id", outletId)
      .eq("slug", slug)
      .neq("id", categoryId)
      .maybeSingle();

    if (dupCheck) {
      throw new Error(`Another category with slug "${slug}" already exists in this outlet.`);
    }
    updates.slug = slug;
  }

  if (input.description !== undefined) {
    updates.description = input.description ? input.description.trim() : null;
  }

  if (input.imageUrl !== undefined) {
    updates.image_url = input.imageUrl ? input.imageUrl.trim() : null;
  }

  if (input.displayOrder !== undefined) {
    updates.display_order = Number(input.displayOrder);
  }

  if (input.isActive !== undefined) {
    updates.is_active = Boolean(input.isActive);
  }

  const { error: updateError } = await supabase
    .from("categories")
    .update(updates)
    .eq("id", categoryId)
    .eq("outlet_id", outletId);

  if (updateError) {
    throw new Error(`Failed to update category: ${updateError.message}`);
  }

  const all = await getCategoriesDb(outletId, { includeInactive: true });
  const updated = all.find((c) => c.id === categoryId);
  if (!updated) throw new Error("Failed to retrieve updated category.");
  return updated;
}

export async function deleteCategoryDb(
  outletId: string,
  categoryId: string
): Promise<{ success: boolean; message: string; deleted?: boolean }> {
  const supabase = createAdminClient();

  // 1. Check if products exist in category
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);

  if (count && count > 0) {
    throw new Error(
      `Cannot delete category: ${count} product(s) are assigned to this category. Reassign or delete the products first, or deactivate the category.`
    );
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("outlet_id", outletId);

  if (error) {
    throw new Error(`Failed to delete category: ${error.message}`);
  }

  return { success: true, deleted: true, message: "Category deleted successfully." };
}

// ============================================================================
// 2. PRODUCT MANAGEMENT
// ============================================================================

export async function getProductsDb(
  outletId: string,
  options?: {
    categoryId?: string;
    search?: string;
    status?: "all" | "active" | "inactive";
  }
): Promise<MenuProductAdmin[]> {
  const supabase = createAdminClient();

  let query = supabase
    .from("products")
    .select(`
      id,
      outlet_id,
      category_id,
      name,
      slug,
      description,
      image_url,
      is_veg,
      is_active,
      is_signature,
      preparation_time_minutes,
      display_order,
      created_at,
      updated_at,
      categories:category_id (id, name, slug),
      product_variants (
        id,
        product_id,
        name,
        sku,
        price,
        is_default,
        is_active,
        display_order,
        created_at,
        updated_at
      ),
      product_customisation_groups (
        display_order,
        customisation_groups (
          id,
          outlet_id,
          name,
          description,
          min_selection,
          max_selection,
          is_required,
          customisation_options (
            id,
            group_id,
            name,
            price_delta,
            is_default,
            is_available,
            display_order,
            created_at,
            updated_at
          )
        )
      )
    `)
    .eq("outlet_id", outletId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (options?.categoryId && options.categoryId !== "all") {
    query = query.eq("category_id", options.categoryId);
  }

  if (options?.status === "active") {
    query = query.eq("is_active", true);
  } else if (options?.status === "inactive") {
    query = query.eq("is_active", false);
  }

  if (options?.search && options.search.trim()) {
    const s = options.search.trim();
    query = query.or(`name.ilike.%${s}%,slug.ilike.%${s}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to load products: ${error.message}`);
  }

  return (data || []).map((row: any) => {
    // Sort and format variants
    const rawVariants = Array.isArray(row.product_variants) ? row.product_variants : [];
    const variants: MenuVariantAdmin[] = rawVariants
      .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.price - b.price)
      .map((v: any) => ({
        id: v.id,
        productId: v.product_id,
        name: v.name,
        sku: v.sku,
        price: Number(v.price),
        isDefault: v.is_default,
        isActive: v.is_active,
        displayOrder: v.display_order ?? 0,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      }));

    // Format customisation groups
    const rawPcg = Array.isArray(row.product_customisation_groups) ? row.product_customisation_groups : [];
    const customisationGroups: MenuCustomisationGroupAdmin[] = rawPcg
      .filter((pcg: any) => pcg.customisation_groups)
      .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .map((pcg: any) => {
        const g = pcg.customisation_groups;
        const rawOptions = Array.isArray(g.customisation_options) ? g.customisation_options : [];
        const options: MenuCustomisationOptionAdmin[] = rawOptions
          .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
          .map((o: any) => ({
            id: o.id,
            groupId: o.group_id,
            name: o.name,
            priceDelta: Number(o.price_delta),
            isDefault: o.is_default,
            isAvailable: o.is_available,
            displayOrder: o.display_order ?? 0,
            createdAt: o.created_at,
            updatedAt: o.updated_at,
          }));

        return {
          id: g.id,
          outletId: g.outlet_id,
          name: g.name,
          description: g.description,
          minSelection: g.min_selection,
          maxSelection: g.max_selection,
          isRequired: g.is_required,
          displayOrder: pcg.display_order ?? 0,
          createdAt: g.created_at,
          updatedAt: g.updated_at,
          options,
        };
      });

    return {
      id: row.id,
      outletId: row.outlet_id,
      categoryId: row.category_id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      imageUrl: row.image_url,
      isVeg: row.is_veg,
      isActive: row.is_active,
      isSignature: row.is_signature,
      preparationTimeMinutes: row.preparation_time_minutes,
      displayOrder: row.display_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      category: row.categories ? { id: row.categories.id, name: row.categories.name, slug: row.categories.slug } : null,
      variants,
      customisationGroups,
    };
  });
}

export async function createProductDb(
  outletId: string,
  input: CreateProductInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuProductAdmin> {
  const name = input.name?.trim();
  if (!name) throw new Error("Product name is required.");

  if (!input.categoryId) throw new Error("Category selection is required.");

  const supabase = createAdminClient();

  // Check category exists in outlet
  const { data: catCheck } = await supabase
    .from("categories")
    .select("id")
    .eq("id", input.categoryId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!catCheck) {
    throw new Error("Specified category does not exist in this outlet.");
  }

  const slug = (input.slug?.trim() || slugify(name)).toLowerCase();
  if (!slug) throw new Error("A valid product URL slug is required.");

  // Check duplicate slug within outlet
  const { data: dupCheck } = await supabase
    .from("products")
    .select("id")
    .eq("outlet_id", outletId)
    .eq("slug", slug)
    .maybeSingle();

  if (dupCheck) {
    throw new Error(`Another product with slug "${slug}" already exists in this outlet.`);
  }

  // Price validation for initial variant
  const initialPrice = input.price !== undefined ? Number(input.price) : 0;
  if (isNaN(initialPrice) || initialPrice < 0) {
    throw new Error("Product price must be a non-negative number.");
  }

  // Only owner can set initial non-zero price
  if (initialPrice > 0 && callerRole !== "owner") {
    throw new Error("Unauthorized: only the cafe owner can set or modify product prices.");
  }

  // 1. Insert product
  const { data: insertedProduct, error: prodError } = await supabase
    .from("products")
    .insert({
      outlet_id: outletId,
      category_id: input.categoryId,
      name,
      slug,
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      is_veg: Boolean(input.isVeg),
      is_active: input.isActive !== false,
      is_signature: Boolean(input.isSignature),
      preparation_time_minutes: input.preparationTimeMinutes ? Number(input.preparationTimeMinutes) : 15,
      display_order: input.displayOrder !== undefined ? Number(input.displayOrder) : 0,
    })
    .select()
    .single();

  if (prodError || !insertedProduct) {
    throw new Error(`Failed to create product: ${prodError?.message || "Unknown error"}`);
  }

  // 2. Create initial default variant
  const variantName = input.variantName?.trim() || "Regular";
  const { error: variantError } = await supabase.from("product_variants").insert({
    product_id: insertedProduct.id,
    name: variantName,
    sku: input.sku?.trim() || null,
    price: initialPrice,
    is_default: true,
    is_active: true,
  });

  if (variantError) {
    throw new Error(`Failed to create initial variant: ${variantError.message}`);
  }

  const all = await getProductsDb(outletId, { status: "all" });
  const created = all.find((p) => p.id === insertedProduct.id);
  if (!created) throw new Error("Failed to retrieve created product.");
  return created;
}

export async function updateProductDb(
  outletId: string,
  productId: string,
  input: UpdateProductInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuProductAdmin> {
  const supabase = createAdminClient();

  const { data: check } = await supabase
    .from("products")
    .select("id, slug")
    .eq("id", productId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!check) throw new Error("Product not found.");

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Product name cannot be empty.");
    updates.name = name;
  }

  if (input.slug !== undefined) {
    const slug = slugify(input.slug);
    if (!slug) throw new Error("Product slug cannot be empty.");

    const { data: dupCheck } = await supabase
      .from("products")
      .select("id")
      .eq("outlet_id", outletId)
      .eq("slug", slug)
      .neq("id", productId)
      .maybeSingle();

    if (dupCheck) {
      throw new Error(`Another product with slug "${slug}" already exists in this outlet.`);
    }
    updates.slug = slug;
  }

  if (input.categoryId !== undefined) {
    const { data: catCheck } = await supabase
      .from("categories")
      .select("id")
      .eq("id", input.categoryId)
      .eq("outlet_id", outletId)
      .maybeSingle();

    if (!catCheck) {
      throw new Error("Specified category does not exist in this outlet.");
    }
    updates.category_id = input.categoryId;
  }

  if (input.description !== undefined) {
    updates.description = input.description ? input.description.trim() : null;
  }

  if (input.imageUrl !== undefined) {
    updates.image_url = input.imageUrl ? input.imageUrl.trim() : null;
  }

  if (input.isVeg !== undefined) {
    updates.is_veg = Boolean(input.isVeg);
  }

  if (input.isActive !== undefined) {
    updates.is_active = Boolean(input.isActive);
  }

  if (input.isSignature !== undefined) {
    updates.is_signature = Boolean(input.isSignature);
  }

  if (input.preparationTimeMinutes !== undefined) {
    updates.preparation_time_minutes = Number(input.preparationTimeMinutes);
  }

  if (input.displayOrder !== undefined) {
    updates.display_order = Number(input.displayOrder);
  }

  const { error: updateError } = await supabase
    .from("products")
    .update(updates)
    .eq("id", productId)
    .eq("outlet_id", outletId);

  if (updateError) {
    throw new Error(`Failed to update product: ${updateError.message}`);
  }

  const all = await getProductsDb(outletId, { status: "all" });
  const updated = all.find((p) => p.id === productId);
  if (!updated) throw new Error("Failed to retrieve updated product.");
  return updated;
}

export async function deleteProductDb(
  outletId: string,
  productId: string
): Promise<{ success: boolean; deactivated: boolean; message: string; archived?: boolean; deleted?: boolean }> {
  const supabase = createAdminClient();

  // Check if product is referenced by historical orders
  const { count: orderCount } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);

  if (orderCount && orderCount > 0) {
    // Soft-deactivate to preserve historical order integrity
    await supabase
      .from("products")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", productId)
      .eq("outlet_id", outletId);

    return {
      success: true,
      deactivated: true,
      archived: true,
      message: `Product is referenced in ${orderCount} order item(s). It has been safely deactivated/archived to preserve historical sales records.`,
    };
  }

  // Not referenced in orders; safe to delete permanently
  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("outlet_id", outletId);

  if (error) {
    throw new Error(`Failed to delete product: ${error.message}`);
  }

  return { success: true, deactivated: false, archived: false, deleted: true, message: "Product deleted permanently." };
}

// ============================================================================
// 3. PRODUCT VARIANT MANAGEMENT
// ============================================================================

export async function createVariantDb(
  outletId: string,
  input: CreateVariantInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuVariantAdmin> {
  const name = input.name?.trim();
  if (!name) throw new Error("Variant name is required.");

  const supabase = createAdminClient();

  // Check product exists in outlet
  const { data: prodCheck } = await supabase
    .from("products")
    .select("id")
    .eq("id", input.productId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!prodCheck) {
    throw new Error("Specified product does not exist in this outlet.");
  }

  const price = Number(input.price);
  if (isNaN(price) || price < 0) {
    throw new Error("Variant price must be a non-negative number.");
  }

  if (price > 0 && callerRole !== "owner") {
    throw new Error("Unauthorized: only the cafe owner can set or modify product prices.");
  }

  // Check duplicate variant name for product
  const { data: dupCheck } = await supabase
    .from("product_variants")
    .select("id")
    .eq("product_id", input.productId)
    .ilike("name", name)
    .maybeSingle();

  if (dupCheck) {
    throw new Error(`A variant named "${name}" already exists for this product.`);
  }

  // If new variant is default, unset existing default
  if (input.isDefault) {
    await supabase
      .from("product_variants")
      .update({ is_default: false })
      .eq("product_id", input.productId);
  }

  const { data: inserted, error } = await supabase
    .from("product_variants")
    .insert({
      product_id: input.productId,
      name,
      sku: input.sku?.trim() || null,
      price,
      is_default: Boolean(input.isDefault),
      is_active: input.isActive !== false,
      display_order: input.displayOrder !== undefined ? Number(input.displayOrder) : 0,
    })
    .select()
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to create variant: ${error?.message || "Unknown error"}`);
  }

  return {
    id: inserted.id,
    productId: inserted.product_id,
    name: inserted.name,
    sku: inserted.sku,
    price: Number(inserted.price),
    isDefault: inserted.is_default,
    isActive: inserted.is_active,
    displayOrder: inserted.display_order ?? 0,
    createdAt: inserted.created_at,
    updatedAt: inserted.updated_at,
  };
}

export async function updateVariantDb(
  outletId: string,
  variantId: string,
  input: UpdateVariantInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuVariantAdmin> {
  const supabase = createAdminClient();

  // Find variant and verify outlet
  const { data: existing } = await supabase
    .from("product_variants")
    .select(`
      id,
      product_id,
      name,
      price,
      products!inner (
        outlet_id
      )
    `)
    .eq("id", variantId)
    .eq("products.outlet_id", outletId)
    .maybeSingle();

  if (!existing) {
    throw new Error("Variant not found in this outlet.");
  }

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Variant name cannot be empty.");

    const { data: dupCheck } = await supabase
      .from("product_variants")
      .select("id")
      .eq("product_id", existing.product_id)
      .ilike("name", name)
      .neq("id", variantId)
      .maybeSingle();

    if (dupCheck) {
      throw new Error(`A variant named "${name}" already exists for this product.`);
    }
    updates.name = name;
  }

  if (input.sku !== undefined) {
    updates.sku = input.sku ? input.sku.trim() : null;
  }

  if (input.price !== undefined) {
    const price = Number(input.price);
    if (isNaN(price) || price < 0) {
      throw new Error("Variant price must be a non-negative number.");
    }
    if (price !== Number(existing.price) && callerRole !== "owner") {
      throw new Error("Unauthorized: only the cafe owner can modify product prices.");
    }
    updates.price = price;
  }

  if (input.isDefault !== undefined) {
    if (input.isDefault) {
      await supabase
        .from("product_variants")
        .update({ is_default: false })
        .eq("product_id", existing.product_id);
    }
    updates.is_default = Boolean(input.isDefault);
  }

  if (input.isActive !== undefined) {
    updates.is_active = Boolean(input.isActive);
  }

  if (input.displayOrder !== undefined) {
    updates.display_order = Number(input.displayOrder);
  }

  const { data: updated, error } = await supabase
    .from("product_variants")
    .update(updates)
    .eq("id", variantId)
    .select()
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update variant: ${error?.message || "Unknown error"}`);
  }

  return {
    id: updated.id,
    productId: updated.product_id,
    name: updated.name,
    sku: updated.sku,
    price: Number(updated.price),
    isDefault: updated.is_default,
    isActive: updated.is_active,
    displayOrder: updated.display_order ?? 0,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
}

export async function deleteVariantDb(
  outletId: string,
  variantId: string
): Promise<{ success: boolean; deactivated: boolean; message: string; archived?: boolean; deleted?: boolean }> {
  const supabase = createAdminClient();

  // Check if variant is in historical orders or recipes
  const [{ count: orderCnt }, { count: recipeCnt }] = await Promise.all([
    supabase
      .from("order_items")
      .select("id", { count: "exact", head: true })
      .eq("product_variant_id", variantId),
    supabase
      .from("recipes")
      .select("id", { count: "exact", head: true })
      .eq("product_variant_id", variantId),
  ]);

  const orders = orderCnt || 0;
  const recipes = recipeCnt || 0;

  if (orders > 0 || recipes > 0) {
    // Soft-deactivate to protect orders and BOM
    await supabase
      .from("product_variants")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", variantId);

    return {
      success: true,
      deactivated: true,
      archived: true,
      message: `Variant is linked to ${orders} order(s) and ${recipes} recipe(s). It has been safely deactivated instead of deleted.`,
    };
  }

  const { error } = await supabase.from("product_variants").delete().eq("id", variantId);
  if (error) {
    throw new Error(`Failed to delete variant: ${error.message}`);
  }

  return { success: true, deactivated: false, archived: false, deleted: true, message: "Variant deleted permanently." };
}

// ============================================================================
// 4. CUSTOMISATION GROUPS & OPTIONS
// ============================================================================

export async function getCustomisationGroupsDb(
  outletId: string,
  productId?: string
): Promise<MenuCustomisationGroupAdmin[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("customisation_groups")
    .select(`
      id,
      outlet_id,
      name,
      description,
      min_selection,
      max_selection,
      is_required,
      created_at,
      updated_at,
      customisation_options (
        id,
        group_id,
        name,
        price_delta,
        is_default,
        is_available,
        display_order,
        created_at,
        updated_at
      ),
      product_customisation_groups (
        product_id,
        display_order
      )
    `)
    .eq("outlet_id", outletId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load customisation groups: ${error.message}`);
  }

  return (data || []).map((g: any) => {
    const rawOptions = Array.isArray(g.customisation_options) ? g.customisation_options : [];
    const options: MenuCustomisationOptionAdmin[] = rawOptions
      .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
      .map((o: any) => ({
        id: o.id,
        groupId: o.group_id,
        name: o.name,
        priceDelta: Number(o.price_delta),
        isDefault: o.is_default,
        isAvailable: o.is_available,
        displayOrder: o.display_order ?? 0,
        createdAt: o.created_at,
        updatedAt: o.updated_at,
      }));

    let displayOrder: number | undefined;
    if (productId && Array.isArray(g.product_customisation_groups)) {
      const link = g.product_customisation_groups.find((pcg: any) => pcg.product_id === productId);
      if (link) displayOrder = link.display_order;
    }

    return {
      id: g.id,
      outletId: g.outlet_id,
      name: g.name,
      description: g.description,
      minSelection: g.min_selection,
      maxSelection: g.max_selection,
      isRequired: g.is_required,
      displayOrder,
      createdAt: g.created_at,
      updatedAt: g.updated_at,
      options,
    };
  });
}

export async function createCustomisationGroupDb(
  outletId: string,
  input: CreateCustomisationGroupInput,
  userId?: string
): Promise<MenuCustomisationGroupAdmin> {
  const name = input.name?.trim();
  if (!name) throw new Error("Customisation group name is required.");

  const min = input.minSelection !== undefined ? Number(input.minSelection) : 0;
  const max = input.maxSelection !== undefined ? Number(input.maxSelection) : 10;

  if (isNaN(min) || min < 0) {
    throw new Error("Minimum selection cannot be negative.");
  }
  if (isNaN(max) || max < 1) {
    throw new Error("Maximum selection must be at least 1.");
  }
  if (min > max) {
    throw new Error("Minimum selection cannot exceed maximum selection.");
  }

  const supabase = createAdminClient();

  const { data: inserted, error } = await supabase
    .from("customisation_groups")
    .insert({
      outlet_id: outletId,
      name,
      description: input.description?.trim() || null,
      min_selection: min,
      max_selection: max,
      is_required: Boolean(input.isRequired),
    })
    .select()
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to create customisation group: ${error?.message || "Unknown error"}`);
  }

  // If productId provided, link group to product
  if (input.productId) {
    const order = input.displayOrder !== undefined ? Number(input.displayOrder) : 0;
    await supabase
      .from("product_customisation_groups")
      .upsert(
        { product_id: input.productId, group_id: inserted.id, display_order: order },
        { onConflict: "product_id,group_id" }
      );
  }

  const all = await getCustomisationGroupsDb(outletId);
  const created = all.find((g) => g.id === inserted.id);
  if (!created) throw new Error("Failed to retrieve created customisation group.");
  return created;
}

export async function updateCustomisationGroupDb(
  outletId: string,
  groupId: string,
  input: UpdateCustomisationGroupInput,
  userId?: string
): Promise<MenuCustomisationGroupAdmin> {
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("customisation_groups")
    .select("id, min_selection, max_selection")
    .eq("id", groupId)
    .eq("outlet_id", outletId)
    .maybeSingle();

  if (!existing) throw new Error("Customisation group not found.");

  const newMin = input.minSelection !== undefined ? Number(input.minSelection) : existing.min_selection;
  const newMax = input.maxSelection !== undefined ? Number(input.maxSelection) : existing.max_selection;

  if (newMin < 0) throw new Error("Minimum selection cannot be negative.");
  if (newMax < 1) throw new Error("Maximum selection must be at least 1.");
  if (newMin > newMax) {
    throw new Error("Minimum selection cannot exceed maximum selection.");
  }

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Group name cannot be empty.");
    updates.name = name;
  }

  if (input.description !== undefined) {
    updates.description = input.description ? input.description.trim() : null;
  }

  if (input.minSelection !== undefined) {
    updates.min_selection = newMin;
  }

  if (input.maxSelection !== undefined) {
    updates.max_selection = newMax;
  }

  if (input.isRequired !== undefined) {
    updates.is_required = Boolean(input.isRequired);
  }

  const { error } = await supabase
    .from("customisation_groups")
    .update(updates)
    .eq("id", groupId)
    .eq("outlet_id", outletId);

  if (error) {
    throw new Error(`Failed to update customisation group: ${error.message}`);
  }

  const all = await getCustomisationGroupsDb(outletId);
  const updated = all.find((g) => g.id === groupId);
  if (!updated) throw new Error("Failed to retrieve updated customisation group.");
  return updated;
}

export async function deleteCustomisationGroupDb(
  outletId: string,
  groupId: string
): Promise<{ success: boolean; message: string }> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("customisation_groups")
    .delete()
    .eq("id", groupId)
    .eq("outlet_id", outletId);

  if (error) {
    throw new Error(`Failed to delete customisation group: ${error.message}`);
  }

  return { success: true, message: "Customisation group deleted successfully." };
}

export async function linkProductCustomisationGroupDb(
  productId: string,
  groupId: string,
  displayOrder: number = 0
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("product_customisation_groups")
    .upsert(
      { product_id: productId, group_id: groupId, display_order: displayOrder },
      { onConflict: "product_id,group_id" }
    );

  if (error) {
    throw new Error(`Failed to link customisation group: ${error.message}`);
  }
}

export async function unlinkProductCustomisationGroupDb(
  productId: string,
  groupId: string
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("product_customisation_groups")
    .delete()
    .eq("product_id", productId)
    .eq("group_id", groupId);

  if (error) {
    throw new Error(`Failed to unlink customisation group: ${error.message}`);
  }
}

// ============================================================================
// 5. CUSTOMISATION OPTIONS
// ============================================================================

export async function createCustomisationOptionDb(
  groupId: string,
  input: CreateCustomisationOptionInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuCustomisationOptionAdmin> {
  const name = input.name?.trim();
  if (!name) throw new Error("Customisation option name is required.");

  const supabase = createAdminClient();

  // Check group exists
  const { data: grpCheck } = await supabase
    .from("customisation_groups")
    .select("id, outlet_id")
    .eq("id", groupId)
    .maybeSingle();

  if (!grpCheck) {
    throw new Error("Specified customisation group does not exist.");
  }

  const priceDelta = input.priceDelta !== undefined ? Number(input.priceDelta) : 0;
  if (isNaN(priceDelta) || priceDelta < 0) {
    throw new Error("Customisation additional price (price delta) must be a non-negative number.");
  }

  // Only owner can set additional prices > 0
  if (priceDelta > 0 && callerRole !== "owner") {
    throw new Error("Unauthorized: only the cafe owner can set or modify customisation option prices.");
  }

  const { data: inserted, error } = await supabase
    .from("customisation_options")
    .insert({
      group_id: groupId,
      name,
      price_delta: priceDelta,
      is_default: Boolean(input.isDefault),
      is_available: input.isAvailable !== false,
      display_order: input.displayOrder !== undefined ? Number(input.displayOrder) : 0,
    })
    .select()
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to create customisation option: ${error?.message || "Unknown error"}`);
  }

  return {
    id: inserted.id,
    groupId: inserted.group_id,
    name: inserted.name,
    priceDelta: Number(inserted.price_delta),
    isDefault: inserted.is_default,
    isAvailable: inserted.is_available,
    displayOrder: inserted.display_order ?? 0,
    createdAt: inserted.created_at,
    updatedAt: inserted.updated_at,
  };
}

export async function updateCustomisationOptionDb(
  optionId: string,
  input: UpdateCustomisationOptionInput,
  userId?: string,
  callerRole: UserRole = "owner"
): Promise<MenuCustomisationOptionAdmin> {
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("customisation_options")
    .select("id, group_id, price_delta, name")
    .eq("id", optionId)
    .maybeSingle();

  if (!existing) throw new Error("Customisation option not found.");

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw new Error("Option name cannot be empty.");
    updates.name = name;
  }

  if (input.priceDelta !== undefined) {
    const delta = Number(input.priceDelta);
    if (isNaN(delta) || delta < 0) {
      throw new Error("Price delta cannot be negative.");
    }
    if (delta !== Number(existing.price_delta) && callerRole !== "owner") {
      throw new Error("Unauthorized: only the cafe owner can modify customisation option prices.");
    }
    updates.price_delta = delta;
  }

  if (input.isDefault !== undefined) {
    updates.is_default = Boolean(input.isDefault);
  }

  if (input.isAvailable !== undefined) {
    updates.is_available = Boolean(input.isAvailable);
  }

  if (input.displayOrder !== undefined) {
    updates.display_order = Number(input.displayOrder);
  }

  const { data: updated, error } = await supabase
    .from("customisation_options")
    .update(updates)
    .eq("id", optionId)
    .select()
    .single();

  if (error || !updated) {
    throw new Error(`Failed to update customisation option: ${error?.message || "Unknown error"}`);
  }

  return {
    id: updated.id,
    groupId: updated.group_id,
    name: updated.name,
    priceDelta: Number(updated.price_delta),
    isDefault: updated.is_default,
    isAvailable: updated.is_available,
    displayOrder: updated.display_order ?? 0,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
}

export async function deleteCustomisationOptionDb(
  optionId: string
): Promise<{ success: boolean; message: string }> {
  const supabase = createAdminClient();
  const { error } = await supabase.from("customisation_options").delete().eq("id", optionId);
  if (error) {
    throw new Error(`Failed to delete customisation option: ${error.message}`);
  }
  return { success: true, message: "Customisation option deleted successfully." };
}
