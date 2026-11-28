# 404.cafe — Database Architecture & Schema Specification

This document details the PostgreSQL database schema for **404.cafe** hosted on **Supabase**. It defines all tables, data types, constraints, relational foreign keys, performance indexes, transactional stored procedures (RPCs), and Row-Level Security (RLS) policies.

The executable, version-controlled SQL migration scripts corresponding to this specification reside in `supabase/migrations/`:
- [20260218000001_core_schema.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000001_core_schema.sql): Enums, tables, foreign keys, constraints, and indexes.
- [20260218000002_functions_and_triggers.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000002_functions_and_triggers.sql): Triggers, auth sync, order tokens, and row-locking inventory RPCs.
- [20260218000003_row_level_security.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000003_row_level_security.sql): RLS enablement and role-based policies across all 20 tables.
- [20260218000004_seed_initial_data.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000004_seed_initial_data.sql): Seed outlet, default store settings, and 5 menu categories.
- [20260218000005_stage5b_payment_records.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000005_stage5b_payment_records.sql): Payment attempts, notifications, idempotency keys, and transaction audit trails.
- [20260218000006_stage6_order_tracking.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000006_stage6_order_tracking.sql): Order milestones, secure lookups, and customer tracking RPCs.
- [20260218000007_stage6_security_hardening.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000007_stage6_security_hardening.sql): Lookup rate limiting, uniform responses, and security controls.
- [20260218000008_stage7_kitchen_dashboard.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000008_stage7_kitchen_dashboard.sql): Kitchen queue indexes, order cancellation handler, refund notifications, and staff roles.
- [20260218000009_stage8_inventory_management.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000009_stage8_inventory_management.sql): Inventory check constraints, carry-forward procedure, stock receipt RPC, manual adjustment RPC, and wastage logging RPC.
- [20260218000010_stage9_menu_management.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000010_stage9_menu_management.sql): Category image_url column, customisation groups min/max check constraint, customisation option price delta protection trigger, and menu query performance indexes.
- [20260218000011_stage9_audit_hardening.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000011_stage9_audit_hardening.sql): Stage 9 audit security hardening — adds SECURITY DEFINER to customisation option price trigger, extends variant and customisation option price protection triggers to fire on BEFORE INSERT OR UPDATE, preventing unauthorized non-owner pricing on item creation.
- [20260218000012_stage9_variant_display_order_and_price_hardening.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000012_stage9_variant_display_order_and_price_hardening.sql): Adds display_order to product_variants, and hardens fn_protect_variant_price and fn_protect_customisation_option_price triggers to permit non-owners to update metadata (name, is_active, display_order) with unchanged prices while strictly rejecting non-owner price alterations.
- [20260218000013_stage10_financial_analytics_and_audit.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000013_stage10_financial_analytics_and_audit.sql): Hardens expense deletion to Owner-only via database trigger (fn_protect_expense_deletion), implements automatic database-level audit logging for all expense mutations (fn_audit_expense_mutation), adds management INSERT RLS policy on audit_logs, and creates reporting performance indexes on refunds, payments, order_items, audit_logs, and orders.

---

## 1. Architectural Principles

1. **Multi-Outlet Foundation:** Every operational entity contains an `outlet_id UUID REFERENCES outlets(id)`. Initially, a single outlet record is seeded, ensuring zero overhead for single-store operation while remaining architecturally ready for seamless multi-outlet expansion.
2. **Historical Order Snapshot Integrity:** When an order is placed, full copies of product names, variant labels, individual unit prices (kept strictly decoupled from tax/fees), selected customisation pricing, recipe ingredient costs, applicable tax rate snapshots, and packaging fee status are captured in `orders` and `order_items`. Subsequent menu price edits, tax configuration changes, recipe alterations, or product deletions **never alter historical records or financial reporting**.
3. **Transaction-Safe Recipe-Based Inventory:** Inventory changes and reservations execute through transactional PostgreSQL functions (`rpc`) using row-level locking (`SELECT ... FOR UPDATE`) to guarantee consistency and eliminate race conditions during high-volume rush periods.
4. **Separation of Concerns:** Client-facing web apps operate under restricted anonymous or authenticated Supabase roles governed by strict Row-Level Security (RLS). High-privilege administrative tasks, payments, and webhooks use server-side execution via the Supabase Service Role client.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    outlets ||--o{ categories : "contains"
    outlets ||--o{ products : "contains"
    outlets ||--o{ ingredients : "tracks"
    outlets ||--o{ daily_inventory : "maintains"
    outlets ||--o{ orders : "fulfills"
    outlets ||--o{ expenses : "logs"
    outlets ||--|| store_settings : "configures"

    categories ||--o{ products : "categorizes"
    products ||--o{ product_variants : "has variants"
    products ||--o{ product_customisation_groups : "links"
    customisation_groups ||--o{ product_customisation_groups : "linked to"
    customisation_groups ||--o{ customisation_options : "has options"

    product_variants ||--o{ recipes : "defines BOM"
    ingredients ||--o{ recipes : "used in"
    ingredients ||--o{ daily_inventory : "tracked in"
    ingredients ||--o{ inventory_movements : "moved in"

    orders ||--o{ order_items : "contains"
    orders ||--o{ payments : "paid via"
    payments ||--o{ refunds : "refunded via"
    orders ||--o{ inventory_movements : "triggers"

    user_profiles ||--o{ orders : "places"
    user_profiles ||--o{ expenses : "recorded by"
```

---

## 3. Database Entities & Table Definitions

### 3.1 Organization & User Access

#### `outlets`
Stores cafe outlet locations and contact details.
```sql
CREATE TABLE outlets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    address TEXT NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### `user_roles` (ENUM) & `user_profiles`
Extends `auth.users` to associate user accounts with application roles and outlet bindings.
```sql
CREATE TYPE user_role AS ENUM ('owner', 'manager', 'kitchen_staff', 'customer');

CREATE TABLE user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    outlet_id UUID REFERENCES outlets(id) ON DELETE SET NULL,
    role user_role NOT NULL DEFAULT 'customer',
    full_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_role ON user_profiles(role);
CREATE INDEX idx_user_profiles_outlet ON user_profiles(outlet_id);
```

---

### 3.2 Menu & Product Catalog

#### `categories`
Organizes menu items (Burgers, Sides, Beverages, Desserts, Combos).
```sql
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    image_url TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, slug)
);

CREATE INDEX idx_categories_outlet_order ON categories(outlet_id, display_order);
```

#### `products`
Core product catalog items.
```sql
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(150) NOT NULL,
    description TEXT,
    image_url TEXT,
    is_veg BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    preparation_time_minutes INT NOT NULL DEFAULT 15,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(outlet_id, slug)
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_active ON products(is_active);
```

#### `product_variants`
Manages variants (e.g., "Single Patty" vs "Double Patty").
```sql
CREATE TABLE product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g., 'Single', 'Double'
    sku VARCHAR(50),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(product_id, name)
);

CREATE INDEX idx_product_variants_product ON product_variants(product_id);
CREATE INDEX idx_product_variants_display_order ON product_variants(product_id, display_order);
```

#### `customisation_groups` & `customisation_options`
Allows ingredient exclusions (e.g., "No Pickles") and paid add-ons (e.g., "Extra Cheese Slice", "Truffle Mayo").
```sql
CREATE TABLE customisation_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- e.g., 'Toppings & Slices', 'Sauces'
    description TEXT,
    min_selection INT NOT NULL DEFAULT 0,
    max_selection INT NOT NULL DEFAULT 10,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_customisation_groups_min_max CHECK (min_selection >= 0 AND max_selection >= min_selection)
);

CREATE TABLE customisation_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES customisation_groups(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- e.g., 'Extra Cheddar', 'No Onions'
    price_delta NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (price_delta >= 0),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_customisation_groups (
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES customisation_groups(id) ON DELETE CASCADE,
    display_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY(product_id, group_id)
);
```

---

### 3.3 Recipe Engine & Inventory Management

#### `ingredients`
Raw stock items tracked by the kitchen and inventory system.
```sql
CREATE TABLE ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    sku VARCHAR(50),
    unit VARCHAR(20) NOT NULL, -- 'g', 'kg', 'ml', 'l', 'pcs', 'slice', 'piece', 'box', 'can', 'bottle', 'portion'
    cost_per_unit NUMERIC(10, 4) NOT NULL DEFAULT 0.0000 CHECK (cost_per_unit >= 0),
    low_stock_threshold NUMERIC(10, 2) NOT NULL DEFAULT 10.00 CHECK (low_stock_threshold >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ingredients_outlet_name UNIQUE(outlet_id, name),
    CONSTRAINT chk_ingredient_unit CHECK (unit IN ('g', 'kg', 'ml', 'l', 'pcs', 'slice', 'piece', 'box', 'can', 'bottle', 'portion')),
    CONSTRAINT chk_ingredient_threshold CHECK (low_stock_threshold >= 0),
    CONSTRAINT chk_ingredient_cost CHECK (cost_per_unit >= 0)
);

CREATE INDEX idx_ingredients_outlet ON ingredients(outlet_id);
```

#### `recipes`
Bill of Materials (BOM) linking product variants to required ingredient quantities.
```sql
CREATE TABLE recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    quantity NUMERIC(10, 3) NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(product_variant_id, ingredient_id)
);

CREATE INDEX idx_recipes_variant ON recipes(product_variant_id);
```

#### `daily_inventory`
Tracks opening, reserved, consumed, wasted, and reconciled closing balances by operating date.
```sql
CREATE TABLE daily_inventory (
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
    closing_stock NUMERIC(10, 2), -- Computed or entered during daily reconciliation
    is_reconciled BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_daily_inventory_outlet_ingredient_date UNIQUE(outlet_id, ingredient_id, operating_date),
    CONSTRAINT chk_daily_opening_stock CHECK (opening_stock >= 0),
    CONSTRAINT chk_daily_received_stock CHECK (received_stock >= 0),
    CONSTRAINT chk_daily_reserved_stock CHECK (reserved_stock >= 0),
    CONSTRAINT chk_daily_consumed_stock CHECK (consumed_stock >= 0),
    CONSTRAINT chk_daily_wasted_stock CHECK (wasted_stock >= 0),
    CONSTRAINT chk_daily_on_hand_non_negative CHECK (
        (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock) >= 0
    )
);

CREATE INDEX idx_daily_inventory_lookup ON daily_inventory(outlet_id, operating_date);
CREATE INDEX idx_daily_inventory_outlet_date_desc ON daily_inventory(outlet_id, operating_date DESC);
```

#### `inventory_movements`
Full immutable audit trail of every stock event.
```sql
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

CREATE TABLE inventory_movements (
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

CREATE INDEX idx_inventory_movements_ingredient ON inventory_movements(ingredient_id, created_at);
CREATE INDEX idx_inventory_movements_reference ON inventory_movements(reference_id);
CREATE INDEX idx_inventory_movements_outlet_created ON inventory_movements(outlet_id, created_at DESC);
CREATE INDEX idx_inventory_movements_ingredient_type ON inventory_movements(ingredient_id, movement_type, created_at DESC);
```

---

### 3.4 Orders, Sequences & Fulfillment

#### `order_token_sequences`
Guarantees race-condition-free, atomic sequential daily token generation (`#A-01` to `#A-99`, `#B-01`...) resetting each day.
```sql
CREATE TABLE order_token_sequences (
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    operating_date DATE NOT NULL DEFAULT CURRENT_DATE,
    current_number INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (outlet_id, operating_date)
);
```

#### `orders`
Core transaction table for customer and kitchen tracking.
```sql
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

CREATE TYPE order_fulfillment_type AS ENUM ('dine_in', 'takeaway', 'delivery');

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
    customer_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL, -- Nullable for guest checkout
    tracking_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE, -- Cryptographically secure, unguessable identifier for customer tracking
    operating_date DATE NOT NULL DEFAULT CURRENT_DATE, -- Operating day for daily sequential reset
    order_token VARCHAR(20) NOT NULL, -- Daily human-readable counter token e.g. '#A-01'
    order_type order_fulfillment_type NOT NULL DEFAULT 'takeaway',
    status order_status NOT NULL DEFAULT 'pending_payment',
    
    -- Customer Contact Snapshot (Never lost if guest or profile deleted)
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_email VARCHAR(150),
    delivery_address TEXT,
    
    -- Financial Breakdown & Snapshots (Decoupled from base product prices)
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

CREATE INDEX idx_orders_outlet_status ON orders(outlet_id, status);
CREATE INDEX idx_orders_token ON orders(order_token);
CREATE INDEX idx_orders_tracking_token ON orders(tracking_token);
CREATE INDEX idx_orders_operating_date ON orders(outlet_id, operating_date);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_customer ON orders(customer_id);
```

#### `order_items`
Stores snapshots of items, selected variants, and customizations.
```sql
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
    
    -- Historical Snapshots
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

CREATE INDEX idx_order_items_order ON order_items(order_id);
```

---

### 3.5 Payments & Refunds

#### `payments`
Tracks Cashfree payment sessions, transactions, and verification results.
```sql
CREATE TYPE payment_gateway_status AS ENUM (
    'PENDING',
    'SUCCESS',
    'FAILED',
    'USER_DROPPED',
    'CANCELLED'
);

CREATE TABLE payments (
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

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_cf_order ON payments(cf_order_id);
CREATE INDEX idx_payments_status ON payments(payment_status);
```

#### `refunds`
Tracks refunds issued through Cashfree.
```sql
CREATE TABLE refunds (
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
```

---

### 3.6 Financial Expenses & Store Settings

#### `expenses`
Logs operating expenses for accurate operating profit calculation.
```sql
CREATE TYPE expense_category AS ENUM (
    'staff',
    'generator',
    'petrol',
    'maintenance',
    'utilities',
    'packaging_supplies',
    'miscellaneous'
);

CREATE TABLE expenses (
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

CREATE INDEX idx_expenses_outlet_date ON expenses(outlet_id, incurred_on DESC);
CREATE INDEX idx_expenses_category ON expenses(category);

-- Triggers (Migration 13):
-- trg_protect_expense_deletion: BEFORE DELETE enforcing Owner-only deletion/void (42501).
-- trg_audit_expenses: AFTER INSERT OR UPDATE OR DELETE logging full mutation states into audit_logs.
```

#### `store_settings`
Manages operational toggles, tax, packaging fees, rush pause, and waiting time.
```sql
CREATE TABLE store_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL UNIQUE REFERENCES outlets(id) ON DELETE CASCADE,
    store_name VARCHAR(100) NOT NULL DEFAULT '404.cafe',
    is_ordering_paused BOOLEAN NOT NULL DEFAULT FALSE,
    pause_reason VARCHAR(255),
    auto_resume_at TIMESTAMPTZ,
    default_estimated_wait_time_minutes INT NOT NULL DEFAULT 20,
    current_wait_time_override_minutes INT,
    operating_hours JSONB NOT NULL DEFAULT '{"monday":{"open":"11:00","close":"23:00"},"tuesday":{"open":"11:00","close":"23:00"},"wednesday":{"open":"11:00","close":"23:00"},"thursday":{"open":"11:00","close":"23:00"},"friday":{"open":"11:00","close":"23:00"},"saturday":{"open":"11:00","close":"23:00"},"sunday":{"open":"11:00","close":"23:00"}}'::jsonb,
    -- Tax & Packaging Settings (Configurable via Admin, Disabled by default until owner confirmation)
    is_tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tax_percentage NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (tax_percentage >= 0),
    is_packaging_fee_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    packaging_fee_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (packaging_fee_amount >= 0),
    minimum_order_value NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (minimum_order_value >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### `notifications` & `audit_logs`
System operational alerts and immutable administrative audit trails.
```sql
CREATE TABLE notifications (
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

CREATE TABLE audit_logs (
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

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
```

---

## 4. Transactional Stored Procedures (RPCs)

### 4.1 Daily Order Token Generator
Generates daily sequential tokens (e.g., `#A-01` through `#A-99`, then `#B-01`).
```sql
CREATE OR REPLACE FUNCTION fn_generate_daily_order_token(p_outlet_id UUID)
RETURNS VARCHAR AS $$
DECLARE
    today_count INT;
    prefix CHAR(1);
    num_part INT;
    result_token VARCHAR(20);
BEGIN
    SELECT COUNT(*) INTO today_count
    FROM orders
    WHERE outlet_id = p_outlet_id
      AND created_at >= CURRENT_DATE;

    prefix := CHR(65 + (today_count / 100)); -- A, B, C...
    num_part := (today_count % 100) + 1;
    result_token := '#' || prefix || '-' || LPAD(num_part::TEXT, 2, '0');
    RETURN result_token;
END;
$$ LANGUAGE plpgsql VOLATILE;
```

### 4.2 Atomic Inventory Reservation (Pending Checkout)
Locks ingredient rows and increments `reserved_stock`. Rejects transaction if available stock `(opening + received - consumed - reserved - wasted)` is insufficient.
```sql
CREATE OR REPLACE FUNCTION fn_reserve_inventory_for_order(
    p_outlet_id UUID,
    p_order_id UUID,
    p_items JSONB -- Array of { variant_id: UUID, quantity: INT }
)
RETURNS BOOLEAN AS $$
DECLARE
    item JSONB;
    v_variant_id UUID;
    v_item_qty INT;
    v_rec RECORD;
    v_available NUMERIC;
    v_required NUMERIC;
BEGIN
    -- Iterate through items and calculate required ingredients
    FOR item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_variant_id := (item->>'variant_id')::UUID;
        v_item_qty := (item->>'quantity')::INT;

        FOR v_rec IN 
            SELECT r.ingredient_id, r.quantity, i.name
            FROM recipes r
            JOIN ingredients i ON i.id = r.ingredient_id
            WHERE r.product_variant_id = v_variant_id
        LOOP
            v_required := v_rec.quantity * v_item_qty;

            -- Lock the current day's inventory record
            PERFORM 1 FROM daily_inventory
            WHERE outlet_id = p_outlet_id
              AND ingredient_id = v_rec.ingredient_id
              AND operating_date = CURRENT_DATE
            FOR UPDATE;

            -- Calculate available unreserved stock
            SELECT (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
            INTO v_available
            FROM daily_inventory
            WHERE outlet_id = p_outlet_id
              AND ingredient_id = v_rec.ingredient_id
              AND operating_date = CURRENT_DATE;

            IF v_available IS NULL OR v_available < v_required THEN
                RAISE EXCEPTION 'Insufficient stock for ingredient: %', v_rec.name;
            END IF;

            -- Apply reservation hold
            UPDATE daily_inventory
            SET reserved_stock = reserved_stock + v_required,
                updated_at = NOW()
            WHERE outlet_id = p_outlet_id
              AND ingredient_id = v_rec.ingredient_id
              AND operating_date = CURRENT_DATE;

            -- Log movement
            INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
            VALUES (p_outlet_id, v_rec.ingredient_id, 'reservation_hold', v_required, p_order_id, 'Temporary checkout reservation');
        END LOOP;
    END LOOP;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql VOLATILE;
```

### 4.3 Stock Commitment on Payment Success
Transitions reservation into permanent consumption.
```sql
CREATE OR REPLACE FUNCTION fn_commit_stock_consumption(
    p_outlet_id UUID,
    p_order_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_movement RECORD;
BEGIN
    -- Find all reservations held for this order
    FOR v_movement IN 
        SELECT ingredient_id, quantity
        FROM inventory_movements
        WHERE reference_id = p_order_id
          AND movement_type = 'reservation_hold'
    LOOP
        UPDATE daily_inventory
        SET reserved_stock = GREATEST(0, reserved_stock - v_movement.quantity),
            consumed_stock = consumed_stock + v_movement.quantity,
            updated_at = NOW()
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE;

        INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
        VALUES (p_outlet_id, v_movement.ingredient_id, 'consumption', v_movement.quantity, p_order_id, 'Order paid and confirmed');
    END LOOP;
END;
$$ LANGUAGE plpgsql VOLATILE;
```

### 4.4 Stock Release on Payment Failure / Expiry
Rolls back temporary reservation.
```sql
CREATE OR REPLACE FUNCTION fn_release_stock_reservation(
    p_outlet_id UUID,
    p_order_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_movement RECORD;
BEGIN
    FOR v_movement IN 
        SELECT ingredient_id, quantity
        FROM inventory_movements
        WHERE reference_id = p_order_id
          AND movement_type = 'reservation_hold'
    LOOP
        UPDATE daily_inventory
        SET reserved_stock = GREATEST(0, reserved_stock - v_movement.quantity),
            updated_at = NOW()
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE;

        INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
        VALUES (p_outlet_id, v_movement.ingredient_id, 'reservation_release', v_movement.quantity, p_order_id, 'Payment expired, failed, or cancelled');
    END LOOP;
END;
$$ LANGUAGE plpgsql VOLATILE;
```

---

## 5. Row-Level Security (RLS) Policies

All tables must have RLS enabled. Helper function to inspect current user role:
```sql
CREATE OR REPLACE FUNCTION get_auth_role()
RETURNS user_role AS $$
    SELECT role FROM user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

### Table-Specific Policy Rules:
- **`user_profiles`:**
  - `SELECT`: User themselves (`id = auth.uid()`) or staff (`is_staff()`).
  - `UPDATE`: User themselves for personal contact info (role/outlet escalation blocked by `trg_prevent_role_escalation`).
  - `ALL`: Owner only (`get_auth_role() = 'owner'`). Managers cannot modify staff accounts or assign roles.
- **`categories`, `products`, `product_variants`, `customisation_groups`, `customisation_options`:**
  - `SELECT`: Public (`true`).
  - `INSERT / UPDATE / DELETE`: Staff only (`get_auth_role() IN ('owner', 'manager')`).
- **`orders`:**
  - `SELECT`: Owning customer (`customer_id = auth.uid()`) or outlet staff (`is_staff()`). Direct guest queries on the `orders` table cannot read other guest orders. Public guest tracking is isolated to the secure `fn_get_order_by_tracking_token(p_tracking_token UUID)` RPC.
  - `INSERT`: Staff, or customer/guest with `status = 'pending_payment'`. Direct client inserts cannot mark orders as paid/placed.
  - `UPDATE`: Staff (`is_staff()`) or Server Service Role (Cashfree Webhook).
- **`order_token_sequences`:**
  - `SELECT`: Staff only (`is_staff()`). Daily atomic increments execute via `fn_generate_daily_order_token`.
- **`daily_inventory`, `ingredients`, `recipes`, `inventory_movements`:**
  - `SELECT / INSERT / UPDATE`: Staff only (`is_staff()`).
- **`expenses`, `audit_logs`:**
  - `SELECT / INSERT / UPDATE / DELETE`: Owner and Manager only (`get_auth_role() IN ('owner', 'manager')`).
- **`store_settings`:**
  - `SELECT`: Public.
  - `UPDATE`: Staff (`is_staff()`) for operational pause/wait time overrides; Owner only (`get_auth_role() = 'owner'`) for tax percentages, packaging fees, and store settings.

