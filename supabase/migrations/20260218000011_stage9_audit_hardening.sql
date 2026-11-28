-- ============================================================================
-- 404.cafe — Stage 9 Audit Hardening Migration
-- Migration: 20260218000011_stage9_audit_hardening.sql
-- Description:
-- 1. Hardens fn_protect_customisation_option_price with SECURITY DEFINER
--    and extends trigger to fire on BEFORE INSERT OR UPDATE, preventing
--    non-owners from setting non-zero price_delta on creation or update.
-- 2. Hardens fn_protect_variant_price and extends trigger to fire on
--    BEFORE INSERT OR UPDATE, preventing non-owners from setting non-zero
--    price on variant creation or update.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. HARDEN CUSTOMISATION OPTION PRICE PROTECTION TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_protect_customisation_option_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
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

-- ----------------------------------------------------------------------------
-- 2. HARDEN PRODUCT VARIANT PRICE PROTECTION TRIGGER (INSERT + UPDATE)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_protect_variant_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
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
