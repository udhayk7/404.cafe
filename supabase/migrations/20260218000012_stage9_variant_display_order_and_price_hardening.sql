-- ============================================================================
-- 404.cafe — Stage 9 Variant Display Order & Price Governance Hardening
-- Migration: 20260218000012_stage9_variant_display_order_and_price_hardening.sql
-- Description:
-- 1. Adds display_order INT NOT NULL DEFAULT 0 to product_variants for ordered variant presentation
-- 2. Hardens fn_protect_variant_price and fn_protect_customisation_option_price
--    strictly enforcing:
--    - CREATE variant/option with non-zero price: Owner allowed, Manager rejected
--    - CREATE variant/option with zero price: Owner allowed, Manager allowed
--    - UPDATE variant/option changing price (OLD IS DISTINCT FROM NEW): Owner allowed, Manager rejected
--    - UPDATE variant/option metadata (name, is_active, display_order) with unchanged price: Owner allowed, Manager allowed
-- 3. Retains SECURITY DEFINER and explicit safe search_path = public, pg_temp
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ADD DISPLAY ORDER TO PRODUCT VARIANTS
-- ----------------------------------------------------------------------------

ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_product_variants_display_order 
ON product_variants(product_id, display_order);

-- ----------------------------------------------------------------------------
-- 2. HARDEN PRODUCT VARIANT PRICE PROTECTION TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_protect_variant_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    -- Only evaluate price check if creating with non-zero price OR actually mutating the price
    IF (TG_OP = 'INSERT' AND NEW.price > 0) OR
       (TG_OP = 'UPDATE' AND OLD.price IS DISTINCT FROM NEW.price) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only the cafe owner can set or modify product prices.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_protect_variant_price ON product_variants;
CREATE TRIGGER trg_protect_variant_price
BEFORE INSERT OR UPDATE ON product_variants
FOR EACH ROW EXECUTE FUNCTION fn_protect_variant_price();

-- ----------------------------------------------------------------------------
-- 3. HARDEN CUSTOMISATION OPTION PRICE PROTECTION TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_protect_customisation_option_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    -- Only evaluate price check if creating with non-zero price delta OR actually mutating the price delta
    IF (TG_OP = 'INSERT' AND NEW.price_delta > 0) OR
       (TG_OP = 'UPDATE' AND OLD.price_delta IS DISTINCT FROM NEW.price_delta) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only the cafe owner can set or modify customisation option prices.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_protect_customisation_option_price ON customisation_options;
CREATE TRIGGER trg_protect_customisation_option_price
BEFORE INSERT OR UPDATE ON customisation_options
FOR EACH ROW EXECUTE FUNCTION fn_protect_customisation_option_price();
