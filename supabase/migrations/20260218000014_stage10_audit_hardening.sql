-- ============================================================================
-- 404.cafe — Migration 14: Stage 10 Financial Audit Hardening
-- Module: supabase/migrations/20260218000014_stage10_audit_hardening.sql
-- Description:
-- 1. Drops broad audit_logs_admin_insert RLS policy to prevent audit log forgery.
-- 2. Makes order_items.estimated_ingredient_cost_snapshot nullable so missing recipes
--    are distinguishable from verified zero-cost items.
-- 3. Adds trigger preventing post-creation modification of order_items cost snapshots.
-- 4. Adds database trigger on refunds preventing cumulative refunds from exceeding payment.
-- 5. Adds database function to calculate variant recipe BOM cost at checkout.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. AUDIT LOG SECURITY: REVOKE DIRECT INSERT PRIVILEGES & ENFORCE IMMUTABILITY
-- ----------------------------------------------------------------------------
-- Triggers using SECURITY DEFINER (such as fn_audit_expense_mutation) write
-- directly with database owner privileges. Direct INSERT from users must be blocked
-- so ordinary managers or owners cannot forge historical audit logs.

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.audit_logs;

-- Enforce append-only immutability on audit_logs: modification and deletion strictly blocked
CREATE OR REPLACE FUNCTION public.fn_protect_audit_logs_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION 'Audit log records are immutable and append-only. Modification or deletion is strictly prohibited.'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_audit_logs_immutability ON public.audit_logs;
CREATE TRIGGER trg_protect_audit_logs_immutability
    BEFORE UPDATE OR DELETE ON public.audit_logs
    FOR EACH STATEMENT
    EXECUTE FUNCTION public.fn_protect_audit_logs_immutability();

-- ----------------------------------------------------------------------------
-- 2. ORDER ITEMS COST SNAPSHOT NULLABILITY & IMMUTABILITY
-- ----------------------------------------------------------------------------
-- Missing recipe or BOM cost data must be represented as NULL, not 0.0000.
-- Genuine zero-cost items (e.g. tap water, free add-on) will store 0.0000.

ALTER TABLE public.order_items ALTER COLUMN estimated_ingredient_cost_snapshot DROP NOT NULL;
ALTER TABLE public.order_items ALTER COLUMN estimated_ingredient_cost_snapshot DROP DEFAULT;

-- Ensure cost snapshot is immutable once written
CREATE OR REPLACE FUNCTION public.fn_protect_order_item_cost_snapshot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.estimated_ingredient_cost_snapshot IS DISTINCT FROM NEW.estimated_ingredient_cost_snapshot THEN
        RAISE EXCEPTION 'Historical order item ingredient cost snapshot is immutable and cannot be modified.'
            USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_order_item_cost_snapshot ON public.order_items;
CREATE TRIGGER trg_protect_order_item_cost_snapshot
    BEFORE UPDATE ON public.order_items
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_protect_order_item_cost_snapshot();

-- ----------------------------------------------------------------------------
-- 3. REFUND AMOUNT VALIDATION TRIGGER
-- ----------------------------------------------------------------------------
-- Strictly prevents cumulative successful/pending refunds from exceeding payment amount.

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
    -- Query payment total
    SELECT amount INTO v_payment_amount
    FROM public.payments
    WHERE id = NEW.payment_id;

    IF v_payment_amount IS NULL THEN
        RAISE EXCEPTION 'Cannot issue refund: Associated payment record does not exist.'
            USING ERRCODE = '23503';
    END IF;

    -- Query cumulative refunds for this payment (excluding current record on UPDATE)
    SELECT COALESCE(SUM(amount), 0) INTO v_existing_refunds
    FROM public.refunds
    WHERE payment_id = NEW.payment_id
      AND status IN ('SUCCESS', 'PENDING')
      AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

    IF (v_existing_refunds + NEW.amount) > v_payment_amount THEN
        RAISE EXCEPTION 'Total refund amount (₹%) cannot exceed total payment amount (₹%). Existing refunds: ₹%',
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
-- 4. VARIANT RECIPE BOM COST CALCULATION FUNCTION
-- ----------------------------------------------------------------------------
-- Returns NULL if no recipe exists, or SUM(quantity * cost_per_unit) if recipes exist.

CREATE OR REPLACE FUNCTION public.fn_calculate_variant_recipe_cost(p_variant_id UUID)
RETURNS NUMERIC(10, 4)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_has_recipe BOOLEAN;
    v_cost NUMERIC(10, 4);
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.recipes WHERE product_variant_id = p_variant_id
    ) INTO v_has_recipe;

    IF NOT v_has_recipe THEN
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

GRANT EXECUTE ON FUNCTION public.fn_calculate_variant_recipe_cost(UUID) TO service_role, authenticated, anon;
