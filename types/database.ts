// ============================================================================
// 404.cafe — Supabase Database TypeScript Definitions
// Auto-generated & typed contract matching migrations 20260218000001 - 20260218000004
// ============================================================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "owner" | "manager" | "kitchen_staff" | "customer";

export type InventoryMovementType =
  | "opening"
  | "receipt"
  | "reservation_hold"
  | "reservation_release"
  | "consumption"
  | "wastage"
  | "adjustment"
  | "reconciliation";

export type OrderStatus =
  | "pending_payment"
  | "placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled"
  | "refunded"
  | "payment_received_review_required";

export type OrderFulfillmentType = "dine_in" | "takeaway" | "delivery";

export type PaymentGatewayStatus =
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "USER_DROPPED"
  | "CANCELLED";

export type ExpenseCategory =
  | "staff"
  | "generator"
  | "petrol"
  | "maintenance"
  | "utilities"
  | "packaging_supplies"
  | "miscellaneous";

export interface Database {
  public: {
    Tables: {
      outlets: {
        Row: {
          id: string;
          name: string;
          slug: string;
          address: string;
          phone_number: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          address: string;
          phone_number: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          address?: string;
          phone_number?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      user_profiles: {
        Row: {
          id: string;
          outlet_id: string | null;
          role: UserRole;
          full_name: string;
          phone_number: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          outlet_id?: string | null;
          role?: UserRole;
          full_name: string;
          phone_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string | null;
          role?: UserRole;
          full_name?: string;
          phone_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      categories: {
        Row: {
          id: string;
          outlet_id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_url?: string | null;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      products: {
        Row: {
          id: string;
          outlet_id: string;
          category_id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          is_veg: boolean;
          is_active: boolean;
          is_signature: boolean;
          preparation_time_minutes: number;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          category_id: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          is_veg?: boolean;
          is_active?: boolean;
          is_signature?: boolean;
          preparation_time_minutes?: number;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          category_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_url?: string | null;
          is_veg?: boolean;
          is_active?: boolean;
          is_signature?: boolean;
          preparation_time_minutes?: number;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          name: string;
          sku: string | null;
          price: number;
          is_default: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          name: string;
          sku?: string | null;
          price: number;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          name?: string;
          sku?: string | null;
          price?: number;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      customisation_groups: {
        Row: {
          id: string;
          outlet_id: string;
          name: string;
          description: string | null;
          min_selection: number;
          max_selection: number;
          is_required: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          name: string;
          description?: string | null;
          min_selection?: number;
          max_selection?: number;
          is_required?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          name?: string;
          description?: string | null;
          min_selection?: number;
          max_selection?: number;
          is_required?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      customisation_options: {
        Row: {
          id: string;
          group_id: string;
          name: string;
          price_delta: number;
          is_default: boolean;
          is_available: boolean;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          name: string;
          price_delta?: number;
          is_default?: boolean;
          is_available?: boolean;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          name?: string;
          price_delta?: number;
          is_default?: boolean;
          is_available?: boolean;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      product_customisation_groups: {
        Row: {
          product_id: string;
          group_id: string;
          display_order: number;
        };
        Insert: {
          product_id: string;
          group_id: string;
          display_order?: number;
        };
        Update: {
          product_id?: string;
          group_id?: string;
          display_order?: number;
        };
      };
      ingredients: {
        Row: {
          id: string;
          outlet_id: string;
          name: string;
          sku: string | null;
          unit: string;
          cost_per_unit: number;
          low_stock_threshold: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          name: string;
          sku?: string | null;
          unit: string;
          cost_per_unit?: number;
          low_stock_threshold?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          name?: string;
          sku?: string | null;
          unit?: string;
          cost_per_unit?: number;
          low_stock_threshold?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      recipes: {
        Row: {
          id: string;
          product_variant_id: string;
          ingredient_id: string;
          quantity: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_variant_id: string;
          ingredient_id: string;
          quantity: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_variant_id?: string;
          ingredient_id?: string;
          quantity?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      daily_inventory: {
        Row: {
          id: string;
          outlet_id: string;
          ingredient_id: string;
          operating_date: string;
          opening_stock: number;
          received_stock: number;
          reserved_stock: number;
          consumed_stock: number;
          wasted_stock: number;
          adjusted_stock: number;
          closing_stock: number | null;
          is_reconciled: boolean;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          ingredient_id: string;
          operating_date: string;
          opening_stock?: number;
          received_stock?: number;
          reserved_stock?: number;
          consumed_stock?: number;
          wasted_stock?: number;
          adjusted_stock?: number;
          closing_stock?: number | null;
          is_reconciled?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          ingredient_id?: string;
          operating_date?: string;
          opening_stock?: number;
          received_stock?: number;
          reserved_stock?: number;
          consumed_stock?: number;
          wasted_stock?: number;
          adjusted_stock?: number;
          closing_stock?: number | null;
          is_reconciled?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      inventory_movements: {
        Row: {
          id: string;
          outlet_id: string;
          ingredient_id: string;
          movement_type: InventoryMovementType;
          quantity: number;
          reference_id: string | null;
          reason: string | null;
          logged_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          ingredient_id: string;
          movement_type: InventoryMovementType;
          quantity: number;
          reference_id?: string | null;
          reason?: string | null;
          logged_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          ingredient_id?: string;
          movement_type?: InventoryMovementType;
          quantity?: number;
          reference_id?: string | null;
          reason?: string | null;
          logged_by?: string | null;
          created_at?: string;
        };
      };
      order_token_sequences: {
        Row: {
          outlet_id: string;
          operating_date: string;
          current_number: number;
          updated_at: string;
        };
        Insert: {
          outlet_id: string;
          operating_date?: string;
          current_number?: number;
          updated_at?: string;
        };
        Update: {
          outlet_id?: string;
          operating_date?: string;
          current_number?: number;
          updated_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          outlet_id: string;
          customer_id: string | null;
          tracking_token: string;
          operating_date: string;
          order_token: string;
          order_type: OrderFulfillmentType;
          status: OrderStatus;
          customer_name: string;
          customer_phone: string;
          customer_email: string | null;
          delivery_address: string | null;
          subtotal: number;
          is_tax_applied: boolean;
          tax_rate_applied_snapshot: number;
          tax_amount: number;
          is_packaging_fee_applied: boolean;
          packaging_fee: number;
          delivery_fee: number;
          discount_amount: number;
          total_amount: number;
          estimated_prep_time_minutes: number;
          estimated_ready_at: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          placed_at: string | null;
          accepted_at: string | null;
          prep_started_at: string | null;
          ready_at: string | null;
          cancelled_at: string | null;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          customer_id?: string | null;
          tracking_token?: string;
          operating_date?: string;
          order_token: string;
          order_type?: OrderFulfillmentType;
          status?: OrderStatus;
          customer_name: string;
          customer_phone: string;
          customer_email?: string | null;
          delivery_address?: string | null;
          subtotal: number;
          is_tax_applied?: boolean;
          tax_rate_applied_snapshot?: number;
          tax_amount?: number;
          is_packaging_fee_applied?: boolean;
          packaging_fee?: number;
          delivery_fee?: number;
          discount_amount?: number;
          total_amount: number;
          estimated_prep_time_minutes?: number;
          estimated_ready_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          placed_at?: string | null;
          accepted_at?: string | null;
          prep_started_at?: string | null;
          ready_at?: string | null;
          cancelled_at?: string | null;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          customer_id?: string | null;
          tracking_token?: string;
          operating_date?: string;
          order_token?: string;
          order_type?: OrderFulfillmentType;
          status?: OrderStatus;
          customer_name?: string;
          customer_phone?: string;
          customer_email?: string | null;
          delivery_address?: string | null;
          subtotal?: number;
          is_tax_applied?: boolean;
          tax_rate_applied_snapshot?: number;
          tax_amount?: number;
          is_packaging_fee_applied?: boolean;
          packaging_fee?: number;
          delivery_fee?: number;
          discount_amount?: number;
          total_amount?: number;
          estimated_prep_time_minutes?: number;
          estimated_ready_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          placed_at?: string | null;
          accepted_at?: string | null;
          prep_started_at?: string | null;
          ready_at?: string | null;
          cancelled_at?: string | null;
          completed_at?: string | null;
        };
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          product_variant_id: string | null;
          product_name_snapshot: string;
          variant_name_snapshot: string;
          unit_price_snapshot: number;
          quantity: number;
          customisations_snapshot: Json;
          item_total_snapshot: number;
          estimated_ingredient_cost_snapshot: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id?: string | null;
          product_variant_id?: string | null;
          product_name_snapshot: string;
          variant_name_snapshot: string;
          unit_price_snapshot: number;
          quantity: number;
          customisations_snapshot?: Json;
          item_total_snapshot: number;
          estimated_ingredient_cost_snapshot?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string | null;
          product_variant_id?: string | null;
          product_name_snapshot?: string;
          variant_name_snapshot?: string;
          unit_price_snapshot?: number;
          quantity?: number;
          customisations_snapshot?: Json;
          item_total_snapshot?: number;
          estimated_ingredient_cost_snapshot?: number;
          created_at?: string;
        };
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          merchant_order_id: string;
          cf_order_id: string | null;
          cf_payment_id: string | null;
          payment_session_id: string;
          payment_method: string | null;
          payment_status: PaymentGatewayStatus;
          amount: number;
          currency: string;
          fee_amount: number;
          tax_amount: number;
          webhook_payload: Json | null;
          payment_attempts: Json;
          idempotency_key: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          merchant_order_id: string;
          cf_order_id?: string | null;
          cf_payment_id?: string | null;
          payment_session_id: string;
          payment_method?: string | null;
          payment_status?: PaymentGatewayStatus;
          amount: number;
          currency?: string;
          fee_amount?: number;
          tax_amount?: number;
          webhook_payload?: Json | null;
          payment_attempts?: Json;
          idempotency_key?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          merchant_order_id?: string;
          cf_order_id?: string | null;
          cf_payment_id?: string | null;
          payment_session_id?: string;
          payment_method?: string | null;
          payment_status?: PaymentGatewayStatus;
          amount?: number;
          currency?: string;
          fee_amount?: number;
          tax_amount?: number;
          webhook_payload?: Json | null;
          payment_attempts?: Json;
          idempotency_key?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      payment_attempts: {
        Row: {
          id: string;
          payment_id: string;
          cf_payment_id: string;
          payment_status: PaymentGatewayStatus;
          amount: number;
          currency: string;
          payment_method: string | null;
          payment_message: string | null;
          raw_payload: Json | null;
          is_processed: boolean;
          processed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          payment_id: string;
          cf_payment_id: string;
          payment_status: PaymentGatewayStatus;
          amount: number;
          currency?: string;
          payment_method?: string | null;
          payment_message?: string | null;
          raw_payload?: Json | null;
          is_processed?: boolean;
          processed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          payment_id?: string;
          cf_payment_id?: string;
          payment_status?: PaymentGatewayStatus;
          amount?: number;
          currency?: string;
          payment_method?: string | null;
          payment_message?: string | null;
          raw_payload?: Json | null;
          is_processed?: boolean;
          processed_at?: string | null;
          created_at?: string;
        };
      };
      refunds: {
        Row: {
          id: string;
          payment_id: string;
          cf_refund_id: string;
          amount: number;
          reason: string;
          status: string;
          processed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          payment_id: string;
          cf_refund_id: string;
          amount: number;
          reason: string;
          status?: string;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          payment_id?: string;
          cf_refund_id?: string;
          amount?: number;
          reason?: string;
          status?: string;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      expenses: {
        Row: {
          id: string;
          outlet_id: string;
          category: ExpenseCategory;
          amount: number;
          payment_mode: string;
          description: string;
          receipt_url: string | null;
          incurred_on: string;
          logged_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          category: ExpenseCategory;
          amount: number;
          payment_mode: string;
          description: string;
          receipt_url?: string | null;
          incurred_on: string;
          logged_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          category?: ExpenseCategory;
          amount?: number;
          payment_mode?: string;
          description?: string;
          receipt_url?: string | null;
          incurred_on?: string;
          logged_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      store_settings: {
        Row: {
          id: string;
          outlet_id: string;
          store_name: string;
          is_ordering_paused: boolean;
          pause_reason: string | null;
          auto_resume_at: string | null;
          default_estimated_wait_time_minutes: number;
          current_wait_time_override_minutes: number | null;
          operating_hours: Json;
          is_tax_enabled: boolean;
          tax_percentage: number;
          is_packaging_fee_enabled: boolean;
          packaging_fee_amount: number;
          minimum_order_value: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          store_name?: string;
          is_ordering_paused?: boolean;
          pause_reason?: string | null;
          auto_resume_at?: string | null;
          default_estimated_wait_time_minutes?: number;
          current_wait_time_override_minutes?: number | null;
          operating_hours?: Json;
          is_tax_enabled?: boolean;
          tax_percentage?: number;
          is_packaging_fee_enabled?: boolean;
          packaging_fee_amount?: number;
          minimum_order_value?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          store_name?: string;
          is_ordering_paused?: boolean;
          pause_reason?: string | null;
          auto_resume_at?: string | null;
          default_estimated_wait_time_minutes?: number;
          current_wait_time_override_minutes?: number | null;
          operating_hours?: Json;
          is_tax_enabled?: boolean;
          tax_percentage?: number;
          is_packaging_fee_enabled?: boolean;
          packaging_fee_amount?: number;
          minimum_order_value?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          outlet_id: string;
          target_role: UserRole;
          title: string;
          message: string;
          type: string;
          is_read: boolean;
          reference_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          target_role: UserRole;
          title: string;
          message: string;
          type: string;
          is_read?: boolean;
          reference_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          target_role?: UserRole;
          title?: string;
          message?: string;
          type?: string;
          is_read?: boolean;
          reference_id?: string | null;
          created_at?: string;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          outlet_id: string;
          actor_id: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          before_state: Json | null;
          after_state: Json | null;
          ip_address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          outlet_id: string;
          actor_id?: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          before_state?: Json | null;
          after_state?: Json | null;
          ip_address?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          outlet_id?: string;
          actor_id?: string | null;
          entity_type?: string;
          entity_id?: string;
          action?: string;
          before_state?: Json | null;
          after_state?: Json | null;
          ip_address?: string | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_auth_role: {
        Args: Record<string, never>;
        Returns: UserRole;
      };
      get_auth_outlet_id: {
        Args: Record<string, never>;
        Returns: string;
      };
      is_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      fn_generate_daily_order_token: {
        Args: {
          p_outlet_id: string;
        };
        Returns: string;
      };
      fn_reserve_inventory_for_order: {
        Args: {
          p_outlet_id: string;
          p_order_id: string;
          p_items: Json;
        };
        Returns: boolean;
      };
      fn_commit_stock_consumption: {
        Args: {
          p_outlet_id: string;
          p_order_id: string;
        };
        Returns: void;
      };
      fn_release_stock_reservation: {
        Args: {
          p_outlet_id: string;
          p_order_id: string;
        };
        Returns: void;
      };
      fn_get_order_by_tracking_token: {
        Args: {
          p_tracking_token: string;
        };
        Returns: Json;
      };
      fn_lookup_order_tracking_token: {
        Args: {
          p_order_token: string;
          p_phone_number: string;
        };
        Returns: Json;
      };
      fn_process_payment_webhook_atomic: {
        Args: {
          p_merchant_order_id: string;
          p_cf_payment_id: string;
          p_event_type: string;
          p_payment_status: PaymentGatewayStatus;
          p_payment_amount: number;
          p_currency?: string;
          p_payment_method?: string | null;
          p_payment_message?: string | null;
          p_paid_at?: string | null;
          p_raw_payload?: Json | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      user_role: UserRole;
      inventory_movement_type: InventoryMovementType;
      order_status: OrderStatus;
      order_fulfillment_type: OrderFulfillmentType;
      payment_gateway_status: PaymentGatewayStatus;
      expense_category: ExpenseCategory;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

