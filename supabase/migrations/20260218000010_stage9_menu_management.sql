-- ============================================================================
-- 404.cafe — Stage 9: Admin Panel & Menu Management Migration
-- Migration: 20260218000010_stage9_menu_management.sql
-- Description:
-- 1. Adds image_url column to categories table for category branding
-- 2. Enforces min_selection <= max_selection on customisation_groups
-- 3. Adds trigger preventing non-owners from modifying customisation option prices
-- 4. Creates performance indexes for menu catalog display ordering
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CATEGORY BRANDING IMAGE SUPPORT
-- ----------------------------------------------------------------------------

ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url TEXT;

-- ----------------------------------------------------------------------------
-- 2. CUSTOMISATION SELECTION CONSTRAINTS
-- ----------------------------------------------------------------------------

ALTER TABLE customisation_groups 
    DROP CONSTRAINT IF EXISTS chk_customisation_groups_min_max;

ALTER TABLE customisation_groups 
    ADD CONSTRAINT chk_customisation_groups_min_max 
    CHECK (min_selection >= 0 AND max_selection >= min_selection);

-- ----------------------------------------------------------------------------
-- 3. FINANCIAL INTEGRITY: RESTRICT CUSTOMISATION PRICE MODIFICATIONS TO OWNER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_protect_customisation_option_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    IF (OLD.price_delta IS DISTINCT FROM NEW.price_delta) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only the cafe owner can modify customisation option prices.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_protect_customisation_option_price ON customisation_options;
CREATE TRIGGER trg_protect_customisation_option_price
BEFORE UPDATE ON customisation_options
FOR EACH ROW EXECUTE FUNCTION fn_protect_customisation_option_price();

-- ----------------------------------------------------------------------------
-- 4. PERFORMANCE QUERY INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_products_outlet_order 
    ON products(outlet_id, display_order);

CREATE INDEX IF NOT EXISTS idx_customisation_options_group_order 
    ON customisation_options(group_id, display_order);

CREATE INDEX IF NOT EXISTS idx_product_variants_active 
    ON product_variants(product_id, is_active);
