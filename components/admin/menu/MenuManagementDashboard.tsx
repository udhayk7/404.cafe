"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  UtensilsCrossed,
  Plus,
  FolderTree,
  Layers,
  Sliders,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  PackageX,
  Store,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  MenuCategoryAdmin,
  MenuProductAdmin,
  MenuVariantAdmin,
  MenuCustomisationGroupAdmin,
  MenuCustomisationOptionAdmin,
} from "@/types/menu";

import { CategoryManagementTab } from "./CategoryManagementTab";
import { ProductManagementTab } from "./ProductManagementTab";
import { CustomisationManagementTab } from "./CustomisationManagementTab";

import { CategoryModal } from "./CategoryModal";
import { ProductModal } from "./ProductModal";
import { VariantModal } from "./VariantModal";
import { CustomisationGroupModal } from "./CustomisationGroupModal";
import { CustomisationOptionModal } from "./CustomisationOptionModal";
import { DeleteConfirmationModal } from "./DeleteConfirmationModal";

interface MenuManagementDashboardProps {
  initialRole?: "owner" | "manager";
  isProduction?: boolean;
}

export function MenuManagementDashboard({
  initialRole = "owner",
  isProduction = false,
}: MenuManagementDashboardProps) {
  const [activeTab, setActiveTab] = useState<"products" | "categories" | "customisations">("products");
  const [currentRole, setCurrentRole] = useState<"owner" | "manager">(initialRole);

  // Sync role if initialRole changes
  useEffect(() => {
    if (initialRole) {
      setCurrentRole(initialRole);
    }
  }, [initialRole]);

  // Data states
  const [categories, setCategories] = useState<MenuCategoryAdmin[]>([]);
  const [products, setProducts] = useState<MenuProductAdmin[]>([]);
  const [customisationGroups, setCustomisationGroups] = useState<MenuCustomisationGroupAdmin[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Modals state
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<MenuCategoryAdmin | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<MenuProductAdmin | null>(null);

  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<MenuVariantAdmin | null>(null);
  const [variantTargetProduct, setVariantTargetProduct] = useState<MenuProductAdmin | null>(null);

  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<MenuCustomisationGroupAdmin | null>(null);

  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<MenuCustomisationOptionAdmin | null>(null);
  const [optionTargetGroup, setOptionTargetGroup] = useState<MenuCustomisationGroupAdmin | null>(null);

  // Delete modal state
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    title: string;
    itemName: string;
    itemType: "category" | "product" | "variant" | "customisation_group" | "customisation_option";
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: "",
    itemName: "",
    itemType: "category",
    onConfirm: async () => {},
  });

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const headers = { "x-staff-role": currentRole };

      const [catRes, prodRes, custRes] = await Promise.all([
        fetch("/api/admin/menu/categories", { headers }),
        fetch("/api/admin/menu/products", { headers }),
        fetch("/api/admin/menu/customisations", { headers }),
      ]);

      const [catData, prodData, custData] = await Promise.all([
        catRes.json(),
        prodRes.json(),
        custRes.json(),
      ]);

      if (!catRes.ok) throw new Error(catData.error || "Failed to load categories.");
      if (!prodRes.ok) throw new Error(prodData.error || "Failed to load products.");
      if (!custRes.ok) throw new Error(custData.error || "Failed to load customisations.");

      setCategories(catData.categories || []);
      setProducts(prodData.products || []);
      setCustomisationGroups(custData.groups || []);
    } catch (err: any) {
      setError(err.message || "Failed to load menu data.");
    } finally {
      setIsLoading(false);
    }
  }, [currentRole]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Derived Metrics
  const metrics = useMemo(() => {
    const activeProducts = products.filter((p) => p.isActive).length;
    const activeCategories = categories.filter((c) => c.isActive).length;
    const totalGroups = customisationGroups.length;
    const inactiveOrSoldOut =
      products.filter((p) => !p.isActive).length +
      products.flatMap((p) => p.variants || []).filter((v) => !v.isActive).length;

    return {
      activeProducts,
      totalProducts: products.length,
      activeCategories,
      totalCategories: categories.length,
      totalGroups,
      inactiveOrSoldOut,
    };
  }, [products, categories, customisationGroups]);

  // Category Handlers
  async function handleToggleCategoryActive(category: MenuCategoryAdmin) {
    try {
      const res = await fetch(`/api/admin/menu/categories/${category.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": currentRole,
        },
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle category.");
      showToast(`Category "${category.name}" ${!category.isActive ? "activated" : "hidden"}.`);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  }

  function handleDeleteCategoryClick(category: MenuCategoryAdmin) {
    setDeleteModalState({
      isOpen: true,
      title: "Delete Category",
      itemName: category.name,
      itemType: "category",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/menu/categories/${category.id}`, {
          method: "DELETE",
          headers: { "x-staff-role": currentRole },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete category.");
        showToast(`Category "${category.name}" removed successfully.`);
        fetchData();
      },
    });
  }

  // Product Handlers
  async function handleToggleProductActive(product: MenuProductAdmin) {
    try {
      const res = await fetch(`/api/admin/menu/products/${product.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": currentRole,
        },
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle product.");
      showToast(`Product "${product.name}" ${!product.isActive ? "activated" : "hidden"}.`);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  }

  function handleDeleteProductClick(product: MenuProductAdmin) {
    setDeleteModalState({
      isOpen: true,
      title: "Archive / Delete Product",
      itemName: product.name,
      itemType: "product",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/menu/products/${product.id}`, {
          method: "DELETE",
          headers: { "x-staff-role": currentRole },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete product.");
        showToast(
          data.archived
            ? `Product "${product.name}" safely archived (historical order data preserved).`
            : `Product "${product.name}" deleted successfully.`
        );
        fetchData();
      },
    });
  }

  // Variant Handlers
  async function handleToggleVariantActive(variant: MenuVariantAdmin) {
    try {
      const res = await fetch(`/api/admin/menu/variants/${variant.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": currentRole,
        },
        body: JSON.stringify({ isActive: !variant.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle variant.");
      showToast(`Variant "${variant.name}" ${!variant.isActive ? "activated" : "deactivated"}.`);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  }

  function handleDeleteVariantClick(product: MenuProductAdmin, variant: MenuVariantAdmin) {
    setDeleteModalState({
      isOpen: true,
      title: "Archive / Delete Variant",
      itemName: `${product.name} — ${variant.name}`,
      itemType: "variant",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/menu/variants/${variant.id}`, {
          method: "DELETE",
          headers: { "x-staff-role": currentRole },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete variant.");
        showToast(
          data.archived
            ? `Variant safely archived (historical references preserved).`
            : `Variant deleted successfully.`
        );
        fetchData();
      },
    });
  }

  // Customisation Handlers
  function handleDeleteGroupClick(group: MenuCustomisationGroupAdmin) {
    setDeleteModalState({
      isOpen: true,
      title: "Delete Customisation Group",
      itemName: group.name,
      itemType: "customisation_group",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/menu/customisations/groups/${group.id}`, {
          method: "DELETE",
          headers: { "x-staff-role": currentRole },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete group.");
        showToast(`Group "${group.name}" deleted successfully.`);
        fetchData();
      },
    });
  }

  async function handleToggleOptionAvailable(option: MenuCustomisationOptionAdmin) {
    try {
      const res = await fetch(`/api/admin/menu/customisations/options/${option.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": currentRole,
        },
        body: JSON.stringify({ isAvailable: !option.isAvailable }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to toggle option availability.");
      showToast(`Option "${option.name}" marked as ${!option.isAvailable ? "in stock" : "sold out"}.`);
      fetchData();
    } catch (err: any) {
      showToast(err.message, "error");
    }
  }

  function handleDeleteOptionClick(
    group: MenuCustomisationGroupAdmin,
    option: MenuCustomisationOptionAdmin
  ) {
    setDeleteModalState({
      isOpen: true,
      title: "Delete Option",
      itemName: `${group.name} — ${option.name}`,
      itemType: "customisation_option",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/menu/customisations/options/${option.id}`, {
          method: "DELETE",
          headers: { "x-staff-role": currentRole },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete option.");
        showToast(`Option "${option.name}" deleted successfully.`);
        fetchData();
      },
    });
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl shadow-diner-lg border text-xs font-bold animate-in fade-in slide-in-from-bottom-3 duration-300 ${
            toastMessage.type === "success"
              ? "bg-green-50 text-green-900 border-green-300"
              : "bg-red-50 text-red-900 border-red-300"
          }`}
        >
          {toastMessage.text}
        </div>
      )}

      {/* Top Header & Role Matrix Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-diner-burgundy-50 border border-diner-burgundy-200 text-diner-burgundy-700 text-xs font-bold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>404 Menu Operations & Catalog</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900">
            Menu Management
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Manage diner offerings, pricing governance, operational availability, and choice groups.
          </p>
        </div>

        {/* Role & Refresh controls */}
        <div className="flex items-center gap-2.5">
          {/* Role Indicator / Switcher */}
          {isProduction ? (
            /* Production: Clean, Read-only Role Badge from Authenticated Server Session */
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-diner-cream-300 bg-white shadow-diner-sm text-xs font-bold text-diner-espresso-800">
              {currentRole === "owner" ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-diner-burgundy-600" />
                  <span>Cafe Owner (Full Control)</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>Manager (Prices Protected)</span>
                </>
              )}
            </div>
          ) : (
            /* Development / Test Harness: Explicit Dev Role Switcher */
            <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 shadow-diner-sm">
              <span className="text-[10px] font-bold text-amber-800 px-1.5 uppercase tracking-wider hidden sm:inline">
                Dev Preview:
              </span>
              <button
                type="button"
                onClick={() => setCurrentRole("owner")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                  currentRole === "owner"
                    ? "bg-diner-burgundy-600 text-white shadow-sm"
                    : "text-diner-espresso-600 hover:text-diner-espresso-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Owner
              </button>
              <button
                type="button"
                onClick={() => setCurrentRole("manager")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                  currentRole === "manager"
                    ? "bg-diner-espresso-900 text-white shadow-sm"
                    : "text-diner-espresso-600 hover:text-diner-espresso-900"
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Manager
              </button>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
            className="text-xs font-bold"
            title="Refresh Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Role Notice Banner when Manager */}
      {currentRole === "manager" && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <p>
            <span className="font-bold">Manager Mode Active:</span> You can edit products, categories, and toggle operational availability. Financial pricing and variant prices are strictly restricted to the Cafe Owner.
          </p>
        </div>
      )}

      {/* Metric KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
          <p className="text-[11px] font-bold text-diner-espresso-500 uppercase tracking-wider mb-1">
            Active Products
          </p>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-black text-2xl text-diner-espresso-900">
              {metrics.activeProducts}
            </span>
            <span className="text-xs text-diner-espresso-400 font-semibold">
              of {metrics.totalProducts} total
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
          <p className="text-[11px] font-bold text-diner-espresso-500 uppercase tracking-wider mb-1">
            Active Categories
          </p>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-black text-2xl text-diner-espresso-900">
              {metrics.activeCategories}
            </span>
            <span className="text-xs text-diner-espresso-400 font-semibold">
              of {metrics.totalCategories} total
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
          <p className="text-[11px] font-bold text-diner-espresso-500 uppercase tracking-wider mb-1">
            Customisation Groups
          </p>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-black text-2xl text-diner-espresso-900">
              {metrics.totalGroups}
            </span>
            <span className="text-xs text-diner-espresso-400 font-semibold">
              groups
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
          <p className="text-[11px] font-bold text-diner-espresso-500 uppercase tracking-wider mb-1">
            Hidden / Sold Out Items
          </p>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-black text-2xl text-amber-700">
              {metrics.inactiveOrSoldOut}
            </span>
            <span className="text-xs text-diner-espresso-400 font-semibold">
              unavailable
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-diner-cream-300 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "products"
              ? "bg-diner-burgundy-600 text-white shadow-sm"
              : "bg-white text-diner-espresso-700 border border-diner-cream-300 hover:bg-diner-cream-50"
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          <span>Products & Variants ({products.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("categories")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "categories"
              ? "bg-diner-burgundy-600 text-white shadow-sm"
              : "bg-white text-diner-espresso-700 border border-diner-cream-300 hover:bg-diner-cream-50"
          }`}
        >
          <FolderTree className="w-3.5 h-3.5" />
          <span>Categories ({categories.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("customisations")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "customisations"
              ? "bg-diner-burgundy-600 text-white shadow-sm"
              : "bg-white text-diner-espresso-700 border border-diner-cream-300 hover:bg-diner-cream-50"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Customisations ({customisationGroups.length})</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "products" && (
        <ProductManagementTab
          products={products}
          categories={categories}
          isLoading={isLoading}
          onRefresh={fetchData}
          onAddProduct={() => {
            setSelectedProduct(null);
            setIsProductModalOpen(true);
          }}
          onEditProduct={(p) => {
            setSelectedProduct(p);
            setIsProductModalOpen(true);
          }}
          onDeleteProduct={handleDeleteProductClick}
          onToggleProductActive={handleToggleProductActive}
          onAddVariant={(p) => {
            setVariantTargetProduct(p);
            setSelectedVariant(null);
            setIsVariantModalOpen(true);
          }}
          onEditVariant={(p, v) => {
            setVariantTargetProduct(p);
            setSelectedVariant(v);
            setIsVariantModalOpen(true);
          }}
          onDeleteVariant={handleDeleteVariantClick}
          onToggleVariantActive={handleToggleVariantActive}
          currentRole={currentRole}
        />
      )}

      {activeTab === "categories" && (
        <CategoryManagementTab
          categories={categories}
          isLoading={isLoading}
          onRefresh={fetchData}
          onAddCategory={() => {
            setSelectedCategory(null);
            setIsCategoryModalOpen(true);
          }}
          onEditCategory={(c) => {
            setSelectedCategory(c);
            setIsCategoryModalOpen(true);
          }}
          onDeleteCategory={handleDeleteCategoryClick}
          onToggleActive={handleToggleCategoryActive}
          currentRole={currentRole}
        />
      )}

      {activeTab === "customisations" && (
        <CustomisationManagementTab
          groups={customisationGroups}
          isLoading={isLoading}
          onRefresh={fetchData}
          onAddGroup={() => {
            setSelectedGroup(null);
            setIsGroupModalOpen(true);
          }}
          onEditGroup={(g) => {
            setSelectedGroup(g);
            setIsGroupModalOpen(true);
          }}
          onDeleteGroup={handleDeleteGroupClick}
          onAddOption={(g) => {
            setOptionTargetGroup(g);
            setSelectedOption(null);
            setIsOptionModalOpen(true);
          }}
          onEditOption={(g, opt) => {
            setOptionTargetGroup(g);
            setSelectedOption(opt);
            setIsOptionModalOpen(true);
          }}
          onDeleteOption={handleDeleteOptionClick}
          onToggleOptionAvailable={handleToggleOptionAvailable}
          currentRole={currentRole}
        />
      )}

      {/* Modals */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onSuccess={() => {
          showToast(selectedCategory ? "Category updated." : "Category created.");
          fetchData();
        }}
        category={selectedCategory}
        currentRole={currentRole}
      />

      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSuccess={() => {
          showToast(selectedProduct ? "Product updated." : "Product created.");
          fetchData();
        }}
        product={selectedProduct}
        categories={categories}
        currentRole={currentRole}
      />

      <VariantModal
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        onSuccess={() => {
          showToast(selectedVariant ? "Variant updated." : "Variant created.");
          fetchData();
        }}
        productId={variantTargetProduct?.id || ""}
        productName={variantTargetProduct?.name || ""}
        variant={selectedVariant}
        currentRole={currentRole}
      />

      <CustomisationGroupModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onSuccess={() => {
          showToast(selectedGroup ? "Group updated." : "Group created.");
          fetchData();
        }}
        group={selectedGroup}
        currentRole={currentRole}
      />

      <CustomisationOptionModal
        isOpen={isOptionModalOpen}
        onClose={() => setIsOptionModalOpen(false)}
        onSuccess={() => {
          showToast(selectedOption ? "Option updated." : "Option created.");
          fetchData();
        }}
        groupId={optionTargetGroup?.id || ""}
        groupName={optionTargetGroup?.name || ""}
        option={selectedOption}
        currentRole={currentRole}
      />

      <DeleteConfirmationModal
        isOpen={deleteModalState.isOpen}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={deleteModalState.onConfirm}
        title={deleteModalState.title}
        itemName={deleteModalState.itemName}
        itemType={deleteModalState.itemType}
      />
    </div>
  );
}
