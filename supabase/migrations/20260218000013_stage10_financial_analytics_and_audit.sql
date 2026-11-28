-- ============================================================================
-- 404.cafe — Migration 13: Stage 10 Financial Analytics, Expenses & Audit
-- Module: supabase/migrations/20260218000013_stage10_financial_analytics_and_audit.sql
-- Description:
-- 1. Hardens expense deletion to Owner-only via database trigger.
-- 2. Implements automatic database-level audit logging for all expense mutations.
-- 3. Grants explicit INSERT permissions on audit_logs to management roles.
-- 4. Creates reporting performance B-tree indexes for sales, payments, and refunds.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXPENSE DELETION PROTECTION TRIGGER (OWNER-ONLY)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fn_protect_expense_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_role user_role;
BEGIN
    SELECT role INTO v_user_role
    FROM public.user_profiles
    WHERE id = auth.uid();

    -- Only the cafe owner can delete or void an expense record
    IF v_user_role IS NULL OR v_user_role != 'owner' THEN
        RAISE EXCEPTION 'Only the cafe owner can delete or void expenses. Managers may record or update expense notes.'
            USING ERRCODE = '42501';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_expense_deletion ON public.expenses;
CREATE TRIGGER trg_protect_expense_deletion
    BEFORE DELETE ON public.expenses
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_protect_expense_deletion();

-- ----------------------------------------------------------------------------
-- 2. AUTOMATIC DATABASE-LEVEL AUDIT LOGGING FOR EXPENSES
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fn_audit_expense_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_outlet_id UUID;
    v_entity_id UUID;
    v_action VARCHAR(30);
    v_before JSONB := NULL;
    v_after JSONB := NULL;
    v_actor_id UUID;
BEGIN
    v_actor_id := auth.uid();

    IF TG_OP = 'INSERT' THEN
        v_outlet_id := NEW.outlet_id;
        v_entity_id := NEW.id;
        v_action := 'create';
        v_after := to_jsonb(NEW);
    ELSIF TG_OP = 'UPDATE' THEN
        v_outlet_id := NEW.outlet_id;
        v_entity_id := NEW.id;
        v_action := 'update';
        v_before := to_jsonb(OLD);
        v_after := to_jsonb(NEW);
    ELSIF TG_OP = 'DELETE' THEN
        v_outlet_id := OLD.outlet_id;
        v_entity_id := OLD.id;
        v_action := 'delete';
        v_before := to_jsonb(OLD);
    END IF;

    -- Avoid logging if no substantive changes occurred on UPDATE
    IF TG_OP = 'UPDATE' AND v_before = v_after THEN
        RETURN NEW;
    END IF;

    INSERT INTO public.audit_logs (
        outlet_id,
        actor_id,
        entity_type,
        entity_id,
        action,
        before_state,
        after_state
    ) VALUES (
        v_outlet_id,
        v_actor_id,
        'expense',
        v_entity_id,
        v_action,
        v_before,
        v_after
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_expenses ON public.expenses;
CREATE TRIGGER trg_audit_expenses
    AFTER INSERT OR UPDATE OR DELETE ON public.expenses
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_audit_expense_mutation();

-- ----------------------------------------------------------------------------
-- 3. AUDIT LOGS ROW-LEVEL SECURITY POLICY FOR MANAGEMENT INSERT
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_insert" ON public.audit_logs
    FOR INSERT WITH CHECK (get_auth_role() IN ('owner', 'manager'));

-- ----------------------------------------------------------------------------
-- 4. REPORTING PERFORMANCE B-TREE INDEXES
-- ----------------------------------------------------------------------------

-- Index for refund lookups by payment_id
CREATE INDEX IF NOT EXISTS idx_refunds_payment_id ON public.refunds(payment_id);

-- Index for refund status lookups
CREATE INDEX IF NOT EXISTS idx_refunds_status ON public.refunds(status);

-- Index for payment settlements by date
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON public.payments(paid_at DESC);

-- Index for order item product aggregation
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);

-- Index for audit logs outlet and date ordering
CREATE INDEX IF NOT EXISTS idx_audit_logs_outlet_created ON public.audit_logs(outlet_id, created_at DESC);

-- Index for paid order reporting queries
CREATE INDEX IF NOT EXISTS idx_orders_status_placed_at ON public.orders(outlet_id, status, placed_at DESC);
