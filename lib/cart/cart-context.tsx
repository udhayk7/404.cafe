"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import type { CartItem, CartState } from "@/types/cart";
import {
  calculateUnitPrice,
  generateCartLineId,
  sanitizeStoredCart,
  calculateCartTotals,
} from "@/lib/cart/cart-utils";

const CART_STORAGE_KEY = "404_cafe_guest_cart";

const CartContext = createContext<CartState | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Load from localStorage on mount (hydration-safe)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const validItems = sanitizeStoredCart(parsed);
        setItems(validItems);
      }
    } catch (err) {
      console.warn("Could not load cart from localStorage:", err);
      localStorage.removeItem(CART_STORAGE_KEY);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save to localStorage whenever items change, but only after initial load
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.warn("Could not save cart to localStorage:", err);
    }
  }, [items, isLoaded]);

  // Synchronize cart across browser tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        } catch {
          // ignore corrupted cross-tab updates
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const addItem = useCallback(
    (rawItem: Omit<CartItem, "id" | "unitPrice">): { success: boolean; reason?: string } => {
      // 1. Demo Preview Protection Gate
      if (rawItem.productId.startsWith("demo-")) {
        return {
          success: false,
          reason: "Illustrative demo preview items cannot be added to the live cart.",
        };
      }

      // 2. Validate quantity
      if (rawItem.quantity < 1) {
        return { success: false, reason: "Quantity must be at least 1." };
      }

      // 3. Calculate unit price & deterministic line ID
      const unitPrice = calculateUnitPrice(
        rawItem.baseVariantPrice,
        rawItem.customisations
      );
      const lineId = generateCartLineId(
        rawItem.productId,
        rawItem.variantId,
        rawItem.customisations
      );

      setItems((prevItems) => {
        const existingIndex = prevItems.findIndex((it) => it.id === lineId);
        if (existingIndex > -1) {
          // Merge identical item line
          const updated = [...prevItems];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + rawItem.quantity,
          };
          return updated;
        }

        // Add as new cart line
        const newItem: CartItem = {
          ...rawItem,
          id: lineId,
          unitPrice,
        };
        return [...prevItems, newItem];
      });

      return { success: true };
    },
    []
  );

  const updateQuantity = useCallback((id: string, delta: number) => {
    setItems((prevItems) => {
      return prevItems
        .map((item) => {
          if (item.id === id) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[];
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const { totalItems, subtotal } = useMemo(
    () => calculateCartTotals(items),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      subtotal,
      totalItems,
      isLoaded,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, subtotal, totalItems, isLoaded, addItem, updateQuantity, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
