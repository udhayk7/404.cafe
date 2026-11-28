-- ============================================================================
-- 404.cafe — Seed Initial Data
-- Migration: 20260218000004_seed_initial_data.sql
-- Description: Seeds the primary outlet and initial default store configuration
-- ============================================================================

-- 1. PRIMARY CAFE OUTLET
-- Uses a stable deterministic UUID for single-store operations
INSERT INTO outlets (
    id,
    name,
    slug,
    address,
    phone_number,
    is_active
) VALUES (
    '00000000-0000-0000-0000-000000000001',
    '404.cafe — Central Diner',
    'central-diner',
    '404 Retro Lane, Central Diner Hub, India',
    '+91 98765 43210',
    TRUE
) ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    phone_number = EXCLUDED.phone_number;

-- 2. STORE SETTINGS (TAX & PACKAGING FEE DISABLED BY DEFAULT)
INSERT INTO store_settings (
    outlet_id,
    store_name,
    is_ordering_paused,
    default_estimated_wait_time_minutes,
    is_tax_enabled,
    tax_percentage,
    is_packaging_fee_enabled,
    packaging_fee_amount,
    minimum_order_value
) VALUES (
    '00000000-0000-0000-0000-000000000001',
    '404.cafe',
    FALSE,
    15,
    FALSE, -- Disabled by default until owner confirmation
    0.00,
    FALSE, -- Disabled by default until owner confirmation
    0.00,
    0.00
) ON CONFLICT (outlet_id) DO NOTHING;

-- 3. APPROVED MENU CATEGORIES
INSERT INTO categories (id, outlet_id, name, slug, description, display_order, is_active)
VALUES
    ('c1000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Classic Chicken', 'classic-chicken', 'Our signature chicken burgers.', 1, TRUE),
    ('c1000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Chicken Smash', 'chicken-smash', 'Crispy edges. Juicy chicken.', 2, TRUE),
    ('c1000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Beef Smash', 'beef-smash', 'Bold beef. Smash perfection.', 3, TRUE),
    ('c1000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'Loaded Burgers', 'loaded-burgers', 'Bigger. Heavier. More loaded.', 4, TRUE),
    ('c1000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'Drinks', 'drinks', 'Refreshing mojitos & more.', 5, TRUE)
ON CONFLICT (outlet_id, slug) DO NOTHING;

