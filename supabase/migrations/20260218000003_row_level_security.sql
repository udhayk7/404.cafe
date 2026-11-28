-- ============================================================================
-- 404.cafe — Row-Level Security (RLS) Policies
-- Migration: 20260218000003_row_level_security.sql
-- Description: Activates RLS across all tables and establishes role-based access control
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SECURITY HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

-- Helper function to inspect the role of the currently authenticated user
CREATE OR REPLACE FUNCTION get_auth_role()
RETURNS user_role AS $$
    SELECT role FROM public.user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- Helper function to inspect the assigned outlet ID of the current user
CREATE OR REPLACE FUNCTION get_auth_outlet_id()
RETURNS UUID AS $$
    SELECT outlet_id FROM public.user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- Helper function to check if the current user is a staff member
CREATE OR REPLACE FUNCTION is_staff()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_profiles 
        WHERE id = auth.uid() 
          AND role IN ('owner', 'manager', 'kitchen_staff')
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 2. ENABLE ROW-LEVEL SECURITY ON ALL TABLES & ASSIGN STANDARD SUPABASE GRANTS
-- ----------------------------------------------------------------------------

-- Ensure PostgREST roles evaluate RLS on public schema
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
        GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
        GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
    END IF;
END $$;

ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE customisation_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE customisation_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_customisation_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_token_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. OUTLETS & PROFILES POLICIES
-- ----------------------------------------------------------------------------

-- Outlets: Public can read active outlets; Owners can update
CREATE POLICY "outlets_public_select" ON outlets
    FOR SELECT USING (is_active = TRUE OR is_staff());

CREATE POLICY "outlets_owner_all" ON outlets
    FOR ALL USING (get_auth_role() = 'owner');

-- User Profiles:
-- Users can view their own profile; Staff can view profiles for operations
CREATE POLICY "profiles_select_policy" ON user_profiles
    FOR SELECT USING (id = auth.uid() OR is_staff());

-- Users can edit their own contact details (role escalation prevented by trg_prevent_role_escalation)
CREATE POLICY "profiles_update_own" ON user_profiles
    FOR UPDATE USING (id = auth.uid());

-- Only Owner can create, promote, or delete staff profiles
CREATE POLICY "profiles_owner_all" ON user_profiles
    FOR ALL USING (get_auth_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 4. MENU & PRODUCT CATALOG POLICIES
-- ----------------------------------------------------------------------------

-- Categories: Public read; Owner/Manager write
CREATE POLICY "categories_public_select" ON categories
    FOR SELECT USING (is_active = TRUE OR is_staff());

CREATE POLICY "categories_admin_all" ON categories
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Products: Public read; Owner/Manager write
CREATE POLICY "products_public_select" ON products
    FOR SELECT USING (is_active = TRUE OR is_staff());

CREATE POLICY "products_admin_all" ON products
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Product Variants: Public read; Owner/Manager write (Prices protected by trg_protect_variant_price)
CREATE POLICY "product_variants_public_select" ON product_variants
    FOR SELECT USING (is_active = TRUE OR is_staff());

CREATE POLICY "product_variants_admin_all" ON product_variants
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Customisation Groups: Public read; Owner/Manager write
CREATE POLICY "customisation_groups_public_select" ON customisation_groups
    FOR SELECT USING (TRUE);

CREATE POLICY "customisation_groups_admin_all" ON customisation_groups
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Customisation Options: Public read; Owner/Manager write
CREATE POLICY "customisation_options_public_select" ON customisation_options
    FOR SELECT USING (is_available = TRUE OR is_staff());

CREATE POLICY "customisation_options_admin_all" ON customisation_options
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Product Customisation Groups Link Table
CREATE POLICY "product_customisation_groups_public_select" ON product_customisation_groups
    FOR SELECT USING (TRUE);

CREATE POLICY "product_customisation_groups_admin_all" ON product_customisation_groups
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- ----------------------------------------------------------------------------
-- 5. RECIPE ENGINE & INVENTORY POLICIES
-- ----------------------------------------------------------------------------

-- Ingredients: Staff can view; Manager/Owner can manage
CREATE POLICY "ingredients_staff_select" ON ingredients
    FOR SELECT USING (is_staff());

CREATE POLICY "ingredients_admin_all" ON ingredients
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Recipes (BOM): Staff can view; Manager/Owner can manage
CREATE POLICY "recipes_staff_select" ON recipes
    FOR SELECT USING (is_staff());

CREATE POLICY "recipes_admin_all" ON recipes
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Daily Inventory: Staff can view and update; Admin can manage
CREATE POLICY "daily_inventory_staff_select" ON daily_inventory
    FOR SELECT USING (is_staff());

CREATE POLICY "daily_inventory_staff_update" ON daily_inventory
    FOR UPDATE USING (is_staff());

CREATE POLICY "daily_inventory_admin_all" ON daily_inventory
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Inventory Movements Audit Trail: Staff view; Admin manage
CREATE POLICY "inventory_movements_staff_select" ON inventory_movements
    FOR SELECT USING (is_staff());

CREATE POLICY "inventory_movements_admin_all" ON inventory_movements
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Order Token Sequences: Staff read only (increments execute via fn_generate_daily_order_token)
CREATE POLICY "order_token_sequences_staff_select" ON order_token_sequences
    FOR SELECT USING (is_staff());

-- ----------------------------------------------------------------------------
-- 6. ORDERS & ORDER ITEMS POLICIES (SERVER-SIDE ORDER CREATION MANDATORY)
-- ----------------------------------------------------------------------------

-- Orders:
-- 1. Insert: Restricted strictly to Staff (for counter orders) or Server Service Role (Checkout API).
-- Anonymous and customer clients CANNOT directly insert orders or fabricate prices/totals.
CREATE POLICY "orders_staff_insert" ON orders
    FOR INSERT WITH CHECK (is_staff());

-- 2. Select: Only the owning customer or authorized outlet staff can read orders directly.
-- (Public guest order tracking is isolated to the secure fn_get_order_by_tracking_token RPC)
CREATE POLICY "orders_select_policy" ON orders
    FOR SELECT USING (
        (auth.uid() IS NOT NULL AND customer_id = auth.uid())
        OR is_staff()
    );

-- 3. Update: Only Staff can update order status (e.g. kitchen marking 'preparing', 'ready', 'completed')
CREATE POLICY "orders_staff_update" ON orders
    FOR UPDATE USING (is_staff());

-- Order Items:
-- 1. Insert: Staff or Server Service Role ONLY. Clients cannot independently insert or tamper with line items.
CREATE POLICY "order_items_staff_insert" ON order_items
    FOR INSERT WITH CHECK (is_staff());

-- 2. Select: Only owning customer or staff can view items directly.
CREATE POLICY "order_items_select_policy" ON order_items
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders o 
            WHERE o.id = order_items.order_id 
              AND (
                  (auth.uid() IS NOT NULL AND o.customer_id = auth.uid())
                  OR is_staff()
              )
        )
    );

-- ----------------------------------------------------------------------------
-- 7. PAYMENTS & REFUNDS POLICIES
-- ----------------------------------------------------------------------------

-- Payments: Staff can view; Customers can view payments for their own orders.
-- Direct inserts/updates are restricted to server-side Service Role (Cashfree Webhooks).
CREATE POLICY "payments_staff_select" ON payments
    FOR SELECT USING (is_staff());

CREATE POLICY "payments_customer_select" ON payments
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders o 
            WHERE o.id = payments.order_id 
              AND auth.uid() IS NOT NULL 
              AND o.customer_id = auth.uid()
        )
    );

-- Refunds: Staff can view; Owner/Manager can view
CREATE POLICY "refunds_staff_select" ON refunds
    FOR SELECT USING (is_staff());

-- ----------------------------------------------------------------------------
-- 8. EXPENSES & STORE SETTINGS POLICIES
-- ----------------------------------------------------------------------------

-- Expenses: Restricted strictly to Owner and Manager
CREATE POLICY "expenses_admin_all" ON expenses
    FOR ALL USING (get_auth_role() IN ('owner', 'manager'));

-- Store Settings:
-- Public can read store operational settings (open status, wait times, operating hours)
CREATE POLICY "store_settings_public_select" ON store_settings
    FOR SELECT USING (TRUE);

-- Staff can update operational overrides (wait times, pause ordering)
CREATE POLICY "store_settings_staff_update" ON store_settings
    FOR UPDATE USING (is_staff());

-- Only Owner can manage financial settings (tax percentage, packaging fee, store identity)
CREATE POLICY "store_settings_owner_all" ON store_settings
    FOR ALL USING (get_auth_role() = 'owner');

-- Notifications: Staff can view alerts for their role
CREATE POLICY "notifications_staff_select" ON notifications
    FOR SELECT USING (
        is_staff() AND (target_role = get_auth_role() OR get_auth_role() = 'owner')
    );

CREATE POLICY "notifications_staff_update" ON notifications
    FOR UPDATE USING (is_staff());

-- Audit Logs: Restricted strictly to Owner and Manager
CREATE POLICY "audit_logs_admin_select" ON audit_logs
    FOR SELECT USING (get_auth_role() IN ('owner', 'manager'));

-- ----------------------------------------------------------------------------
-- 9. RPC FUNCTION EXECUTION PRIVILEGES (LEAST PRIVILEGE)
-- ----------------------------------------------------------------------------

-- Revoke public and anon execution on internal procedures
DO $$
BEGIN
    REVOKE EXECUTE ON FUNCTION fn_generate_daily_order_token(UUID) FROM PUBLIC;
    REVOKE EXECUTE ON FUNCTION fn_reserve_inventory_for_order(UUID, UUID, JSONB) FROM PUBLIC;
    REVOKE EXECUTE ON FUNCTION fn_commit_stock_consumption(UUID, UUID) FROM PUBLIC;
    REVOKE EXECUTE ON FUNCTION fn_release_stock_reservation(UUID, UUID) FROM PUBLIC;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE EXECUTE ON FUNCTION fn_generate_daily_order_token(UUID) FROM anon;
        REVOKE EXECUTE ON FUNCTION fn_reserve_inventory_for_order(UUID, UUID, JSONB) FROM anon;
        REVOKE EXECUTE ON FUNCTION fn_commit_stock_consumption(UUID, UUID) FROM anon;
        REVOKE EXECUTE ON FUNCTION fn_release_stock_reservation(UUID, UUID) FROM anon;
    END IF;
END $$;

-- Grant execution to authenticated staff and server service_role
GRANT EXECUTE ON FUNCTION fn_generate_daily_order_token(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_reserve_inventory_for_order(UUID, UUID, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_commit_stock_consumption(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_release_stock_reservation(UUID, UUID) TO authenticated, service_role;

-- Tracking RPC and RLS helper functions are explicitly callable by all client roles
GRANT EXECUTE ON FUNCTION fn_get_order_by_tracking_token(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_auth_role() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_auth_outlet_id() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION is_staff() TO anon, authenticated, service_role;
