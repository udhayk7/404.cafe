-- ============================================================================
-- 404.cafe — Migration 15: Stage 10 Financial Integrity & Concurrency Hardening
-- Module: supabase/migrations/20260218000015_stage10_financial_integrity_hardening.sql
-- Description:
-- 1. Enforces concurrency-safe refund validation by locking parent payment FOR UPDATE.
-- 2. Guarantees single successful payment capture per order via partial unique index.
-- 3. Hardens fn_calculate_variant_recipe_cost to return NULL if any BOM ingredient cost is NULL.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CONCURRENCY-SAFE REFUND VALIDATION WITH ROW-LEVEL LOCKING
-- ----------------------------------------------------------------------------
-- Locks the parent payment row FOR UPDATE to serialize all concurrent refund requests
-- on the same payment, preventing race conditions that could exceed the payment total.

CREATE OR REPLACE FUNCTION public.fn_validate_refund_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_payment_amount NUMERIC(10, 2);
    v_existing_refunds NUMERIC(10, 2);
BEGIN
    -- 1. Concurrency-safe: lock the parent payment row FOR UPDATE
    SELECT amount INTO v_payment_amount
    FROM public.payments
    WHERE id = NEW.payment_id
    FOR UPDATE;

    IF v_payment_amount IS NULL THEN
        RAISE EXCEPTION 'Cannot issue refund: Associated payment record does not exist.'
            USING ERRCODE = '23503';
    END IF;

    -- 2. Query cumulative active refunds for this payment excluding current record on UPDATE
    -- Only SUCCESS and PENDING refunds count against the limit. FAILED refunds do not.
    SELECT COALESCE(SUM(amount), 0) INTO v_existing_refunds
    FROM public.refunds
    WHERE payment_id = NEW.payment_id
      AND status IN ('SUCCESS', 'PENDING')
      AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    -- Only validate limit if this refund is in SUCCESS or PENDING state
    IF NEW.status IN ('SUCCESS', 'PENDING') AND (v_existing_refunds + NEW.amount) > v_payment_amount THEN
        RAISE EXCEPTION 'Total refund amount (₹%) cannot exceed total payment amount (₹%). Existing active refunds: ₹%',
            (v_existing_refunds + NEW.amount), v_payment_amount, v_existing_refunds
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_refund_amount ON public.refunds;
CREATE TRIGGER trg_validate_refund_amount
    BEFORE INSERT OR UPDATE ON public.refunds
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_validate_refund_amount();

-- ----------------------------------------------------------------------------
-- 2. DATABASE CONSTRAINT: AT MOST ONE SUCCESSFUL PAYMENT PER ORDER
-- ----------------------------------------------------------------------------
-- Engine-level guarantee that an order can never contribute duplicate captured revenue.

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_order_success_unique
    ON public.payments(order_id)
    WHERE payment_status = 'SUCCESS';

-- ----------------------------------------------------------------------------
-- 3. HARDENED VARIANT RECIPE BOM COST CALCULATION & INGREDIENT COST NULLABILITY
-- ----------------------------------------------------------------------------
-- Allows NULL on ingredients.cost_per_unit when unit cost is unrecorded / unknown.
-- fn_calculate_variant_recipe_cost returns NULL if no recipe exists, or if any
-- BOM ingredient has an unrecorded (NULL) cost_per_unit.

ALTER TABLE public.ingredients ALTER COLUMN cost_per_unit DROP NOT NULL;
ALTER TABLE public.ingredients ALTER COLUMN cost_per_unit DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.fn_calculate_variant_recipe_cost(p_variant_id UUID)
RETURNS NUMERIC(10, 4)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_has_recipe BOOLEAN;
    v_missing_cost_count INT;
    v_cost NUMERIC(10, 4);
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.recipes WHERE product_variant_id = p_variant_id
    ) INTO v_has_recipe;

    IF NOT v_has_recipe THEN
        RETURN NULL;
    END IF;

    -- If any ingredient in this variant's BOM has NULL cost_per_unit, cost is incomplete
    SELECT COUNT(*)
    INTO v_missing_cost_count
    FROM public.recipes r
    JOIN public.ingredients i ON r.ingredient_id = i.id
    WHERE r.product_variant_id = p_variant_id
      AND i.cost_per_unit IS NULL;

    IF v_missing_cost_count > 0 THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM(r.quantity * i.cost_per_unit), 0)
    INTO v_cost
    FROM public.recipes r
    JOIN public.ingredients i ON r.ingredient_id = i.id
    WHERE r.product_variant_id = p_variant_id;

    RETURN v_cost;
END;
$$;
