-- ============================================================================
-- 404.cafe — Core Database Schema Migration
-- Migration: 20260218000001_core_schema.sql
-- Description: Core tables, enums, constraints, and indexes for multi-outlet operation
-- ============================================================================

-- Ensure pgcrypto extension is available for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------

CREATE TYPE user_role AS ENUM (
    'owner',
    'manager',
    'kitchen_staff',
    'customer'
);

CREATE TYPE inventory_movement_type AS ENUM (
    'opening',
    'receipt',
    'reservation_hold',
    'reservation_release',
    'consumption',
    'wastage',
    'adjustment',
    'reconciliation'
);

CREATE TYPE order_status AS ENUM (
    'pending_payment',
    'placed',
    'accepted',
    'preparing',
    'ready',
    'completed',
    'cancelled',
    'refunded'
);

CREATE TYPE order_fulfillment_type AS ENUM (
    'dine_in',
    'takeaway',
    'delivery'
);

CREATE TYPE payment_gateway_status AS ENUM (
    'PENDING',
    'SUCCESS',
    'FAILED',
    'USER_DROPPED',
    'CANCELLED'
);

CREATE TYPE expense_category AS ENUM (
    'staff',
    'generator',
    'petrol',
    'maintenance',
    'utilities',
    'packaging_supplies',
    'miscellaneous'
);

-- ----------------------------------------------------------------------------
-- 2. ORGANIZATIONAL ENTITIES & USER ACCESS
-- ----------------------------------------------------------------------------

-- Outlets Table (Multi-outlet architecture ready, seeded with default outlet)
CREATE TABLE IF NOT EXISTS outlets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    address TEXT NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Profiles (Extends auth.users, holds role and outlet assignments)
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    outlet_id UUID REFERENCES outlets(id) ON DELETE SET NULL,
    role user_role NOT NULL DEFAULT 'customer',
    full_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_outlet ON user_profiles(outlet_id);

-- ----------------------------------------------------------------------------
-- 3. MENU & PRODUCT CATALOG
-- ----------------------------------------------------------------------------

-- Categories (Classic Chicken, Chicken Smash, Beef Smash, Loaded Burgers, Drinks, etc.)
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_categories_outlet_order ON categories(outlet_id, display_order);

-- Products Catalog
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(150) NOT NULL,
    description TEXT,
    image_url TEXT,
    is_veg BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_signature BOOLEAN NOT NULL DEFAULT FALSE,
    preparation_time_minutes INT NOT NULL DEFAULT 15,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);

-- Product Variants (Single vs Double Patty)
CREATE TABLE IF NOT EXISTS product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g., 'Single', 'Double'
    sku VARCHAR(50),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(product_id, name)
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id);

-- Customisation Groups (e.g. 'Toppings & Slices', 'Exclusions', 'House Sauces')
CREATE TABLE IF NOT EXISTS customisation_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    min_selection INT NOT NULL DEFAULT 0,
    max_selection INT NOT NULL DEFAULT 10,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Customisation Options (e.g. 'No Pickles' delta 0, 'Extra Cheddar' delta 30)
CREATE TABLE IF NOT EXISTS customisation_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES customisation_groups(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    price_delta NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (price_delta >= 0),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_customisation_groups (
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES customisation_groups(id) ON DELETE CASCADE,
    display_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY(product_id, group_id)
);

-- ----------------------------------------------------------------------------
-- 4. RECIPE ENGINE & INVENTORY MANAGEMENT
-- ----------------------------------------------------------------------------

-- Ingredients Master
CREATE TABLE IF NOT EXISTS ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    sku VARCHAR(50),
    unit VARCHAR(20) NOT NULL, -- 'g', 'ml', 'pcs', 'slice'
    cost_per_unit NUMERIC(10, 4) NOT NULL DEFAULT 0.0000 CHECK (cost_per_unit >= 0),
    low_stock_threshold NUMERIC(10, 2) NOT NULL DEFAULT 10.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, name)
);

CREATE INDEX IF NOT EXISTS idx_ingredients_outlet ON ingredients(outlet_id);

-- Recipes (Bill of Materials - BOM linking variants to ingredients)
CREATE TABLE IF NOT EXISTS recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    quantity NUMERIC(10, 3) NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(product_variant_id, ingredient_id)
);

CREATE INDEX IF NOT EXISTS idx_recipes_variant ON recipes(product_variant_id);

-- Daily Inventory Balances
CREATE TABLE IF NOT EXISTS daily_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    operating_date DATE NOT NULL,
    opening_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (opening_stock >= 0),
    received_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (received_stock >= 0),
    reserved_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (reserved_stock >= 0),
    consumed_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (consumed_stock >= 0),
    wasted_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (wasted_stock >= 0),
    adjusted_stock NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    closing_stock NUMERIC(10, 2),
    is_reconciled BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, ingredient_id, operating_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_inventory_lookup ON daily_inventory(outlet_id, operating_date);

-- Inventory Movements Audit Trail
CREATE TABLE IF NOT EXISTS inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    movement_type inventory_movement_type NOT NULL,
    quantity NUMERIC(10, 2) NOT NULL,
    reference_id UUID, -- order_id or expense_id
    reason TEXT,
    logged_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_ingredient ON inventory_movements(ingredient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_reference ON inventory_movements(reference_id);

-- ----------------------------------------------------------------------------
-- 5. ORDERS, SEQUENCES & FULFILLMENT (PRESERVING HISTORICAL SNAPSHOTS)
-- ----------------------------------------------------------------------------

-- Order Token Sequences (Guarantees race-condition-free daily sequential order tokens)
CREATE TABLE IF NOT EXISTS order_token_sequences (
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    operating_date DATE NOT NULL DEFAULT CURRENT_DATE,
    current_number INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (outlet_id, operating_date)
);

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
    customer_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL, -- Nullable for frictionless guest checkout
    tracking_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE, -- Cryptographically secure, unguessable identifier for customer tracking
    operating_date DATE NOT NULL DEFAULT CURRENT_DATE, -- Operating day for daily sequential reset
    order_token VARCHAR(20) NOT NULL, -- Daily human-readable counter token e.g. '#A-01'
    order_type order_fulfillment_type NOT NULL DEFAULT 'takeaway',
    status order_status NOT NULL DEFAULT 'pending_payment',
    
    -- Customer Contact Snapshot (Preserved permanently even for guest orders)
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_email VARCHAR(150),
    delivery_address TEXT,
    
    -- Financial Breakdown Snapshots (Decoupled from live catalog prices)
    subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    is_tax_applied BOOLEAN NOT NULL DEFAULT FALSE,
    tax_rate_applied_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (tax_rate_applied_snapshot >= 0),
    tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
    is_packaging_fee_applied BOOLEAN NOT NULL DEFAULT FALSE,
    packaging_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (packaging_fee >= 0),
    delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (delivery_fee >= 0),
    discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
    total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    
    -- Operational Timers
    estimated_prep_time_minutes INT NOT NULL DEFAULT 15,
    estimated_ready_at TIMESTAMPTZ,
    notes TEXT,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    CONSTRAINT uq_orders_daily_token UNIQUE (outlet_id, operating_date, order_token)
);

CREATE INDEX IF NOT EXISTS idx_orders_outlet_status ON orders(outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_token ON orders(order_token);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_token ON orders(tracking_token);
CREATE INDEX IF NOT EXISTS idx_orders_operating_date ON orders(outlet_id, operating_date);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

-- Order Items (Immutable Snapshots of Products, Variants, Customisations)
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
    
    -- Historical Snapshots (Catalog changes never corrupt past order history)
    product_name_snapshot VARCHAR(150) NOT NULL,
    variant_name_snapshot VARCHAR(50) NOT NULL,
    unit_price_snapshot NUMERIC(10, 2) NOT NULL CHECK (unit_price_snapshot >= 0),
    quantity INT NOT NULL CHECK (quantity > 0),
    
    -- Customisations Snapshot JSONB: [{ option_id, name, price_delta }]
    customisations_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    item_total_snapshot NUMERIC(10, 2) NOT NULL CHECK (item_total_snapshot >= 0),
    estimated_ingredient_cost_snapshot NUMERIC(10, 4) NOT NULL DEFAULT 0.0000,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ----------------------------------------------------------------------------
-- 6. PAYMENTS & REFUNDS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    cf_order_id VARCHAR(100) NOT NULL UNIQUE,
    cf_payment_id VARCHAR(100),
    payment_session_id TEXT NOT NULL,
    payment_method VARCHAR(50),
    payment_status payment_gateway_status NOT NULL DEFAULT 'PENDING',
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    webhook_payload JSONB,
    idempotency_key VARCHAR(150) UNIQUE,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_cf_order ON payments(cf_order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(payment_status);

CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    cf_refund_id VARCHAR(100) NOT NULL UNIQUE,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. FINANCIAL EXPENSES & STORE CONFIGURATION
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    category expense_category NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('cash', 'bank_transfer', 'upi', 'card')),
    description TEXT NOT NULL,
    receipt_url TEXT,
    incurred_on DATE NOT NULL,
    logged_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_outlet_date ON expenses(outlet_id, incurred_on DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

-- Store Settings (Tax, packaging fees, operating status, wait times)
CREATE TABLE IF NOT EXISTS store_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL UNIQUE REFERENCES outlets(id) ON DELETE CASCADE,
    store_name VARCHAR(100) NOT NULL DEFAULT '404.cafe',
    is_ordering_paused BOOLEAN NOT NULL DEFAULT FALSE,
    pause_reason VARCHAR(255),
    auto_resume_at TIMESTAMPTZ,
    default_estimated_wait_time_minutes INT NOT NULL DEFAULT 15,
    current_wait_time_override_minutes INT,
    operating_hours JSONB NOT NULL DEFAULT '{"monday":{"open":"11:30","close":"23:30"},"tuesday":{"open":"11:30","close":"23:30"},"wednesday":{"open":"11:30","close":"23:30"},"thursday":{"open":"11:30","close":"23:30"},"friday":{"open":"11:30","close":"23:30"},"saturday":{"open":"11:30","close":"23:30"},"sunday":{"open":"11:30","close":"23:30"}}'::jsonb,
    
    -- Tax & Packaging Settings (Configurable via Admin, Disabled by default)
    is_tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tax_percentage NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (tax_percentage >= 0),
    is_packaging_fee_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    packaging_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (packaging_fee_amount >= 0),
    minimum_order_value NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (minimum_order_value >= 0),
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notifications & Audit Logs
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    target_role user_role NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('order_incoming', 'stock_low', 'stock_depleted', 'system_alert')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    reference_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action VARCHAR(30) NOT NULL CHECK (action IN ('create', 'update', 'delete', 'override', 'reconcile')),
    before_state JSONB,
    after_state JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

