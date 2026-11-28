-- ============================================================================
-- 404.cafe — Migration 00006: Stage 6 Order Processing & Customer Tracking
-- Author: 404.cafe Architecture Team
-- Date: 2026-02-19
-- ============================================================================
-- Purpose:
-- 1. Adds explicit progression timestamps to orders (placed_at, accepted_at, prep_started_at, ready_at).
-- 2. Installs automated status timestamp trigger to record progression milestones.
-- 3. Enhances fn_get_order_by_tracking_token RPC to return full receipt snapshots,
--    progression timestamps, and order-type details while maintaining customer phone privacy.
-- 4. Installs secure dual-factor lookup RPC fn_lookup_order_tracking_token(p_order_token, p_phone_number)
--    enabling past-order retrieval on homepage without exposing private data to unverified searches.
-- 5. Enables Supabase Realtime publication on orders table.
-- ============================================================================

-- Step 1: Add progression timestamp columns to orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS placed_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS prep_started_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ;

-- Backfill placed_at for existing placed orders
UPDATE orders SET placed_at = created_at WHERE status IN ('placed', 'accepted', 'preparing', 'ready', 'completed') AND placed_at IS NULL;

-- Step 2: Automated Order Status Timestamp Trigger
CREATE OR REPLACE FUNCTION fn_order_status_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'placed' AND (OLD.status IS NULL OR OLD.status != 'placed') AND NEW.placed_at IS NULL THEN
        NEW.placed_at := NOW();
    ELSIF NEW.status = 'accepted' AND (OLD.status IS NULL OR OLD.status != 'accepted') AND NEW.accepted_at IS NULL THEN
        NEW.accepted_at := NOW();
    ELSIF NEW.status = 'preparing' AND (OLD.status IS NULL OR OLD.status != 'preparing') AND NEW.prep_started_at IS NULL THEN
        NEW.prep_started_at := NOW();
    ELSIF NEW.status = 'ready' AND (OLD.status IS NULL OR OLD.status != 'ready') AND NEW.ready_at IS NULL THEN
        NEW.ready_at := NOW();
    ELSIF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') AND NEW.completed_at IS NULL THEN
        NEW.completed_at := NOW();
    ELSIF NEW.status = 'cancelled' AND (OLD.status IS NULL OR OLD.status != 'cancelled') AND NEW.cancelled_at IS NULL THEN
        NEW.cancelled_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_order_status_timestamps ON orders;
CREATE TRIGGER trg_order_status_timestamps
BEFORE UPDATE OF status ON orders
FOR EACH ROW EXECUTE FUNCTION fn_order_status_timestamps();

-- Step 3: Enhanced Secure Order Tracking RPC (fn_get_order_by_tracking_token)
-- Returns sanitized receipt snapshot, line items, progression milestones, and payment metadata.
-- Deliberately excludes customer phone number and delivery address to preserve privacy.
CREATE OR REPLACE FUNCTION fn_get_order_by_tracking_token(p_tracking_token UUID)
RETURNS JSONB AS $$
DECLARE
    v_order JSONB;
BEGIN
    IF p_tracking_token IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT jsonb_build_object(
        'id', o.id,
        'tracking_token', o.tracking_token,
        'order_token', o.order_token,
        'order_type', o.order_type,
        'status', o.status,
        'customer_name', o.customer_name,
        'subtotal', o.subtotal,
        'is_tax_applied', o.is_tax_applied,
        'tax_rate_applied_snapshot', o.tax_rate_applied_snapshot,
        'tax_amount', o.tax_amount,
        'is_packaging_fee_applied', o.is_packaging_fee_applied,
        'packaging_fee', o.packaging_fee,
        'delivery_fee', o.delivery_fee,
        'discount_amount', o.discount_amount,
        'total_amount', o.total_amount,
        'notes', o.notes,
        'estimated_prep_time_minutes', o.estimated_prep_time_minutes,
        'estimated_ready_at', o.estimated_ready_at,
        'created_at', o.created_at,
        'placed_at', o.placed_at,
        'accepted_at', o.accepted_at,
        'prep_started_at', o.prep_started_at,
        'ready_at', o.ready_at,
        'completed_at', o.completed_at,
        'cancelled_at', o.cancelled_at,
        'updated_at', o.updated_at,
        'payment_status', (
            SELECT p.payment_status 
            FROM payments p 
            WHERE p.order_id = o.id 
            ORDER BY p.created_at DESC 
            LIMIT 1
        ),
        'payment_method', (
            SELECT p.payment_method 
            FROM payments p 
            WHERE p.order_id = o.id 
            ORDER BY p.created_at DESC 
            LIMIT 1
        ),
        'items', COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'id', oi.id,
                        'product_name', oi.product_name_snapshot,
                        'variant_name', oi.variant_name_snapshot,
                        'unit_price', oi.unit_price_snapshot,
                        'quantity', oi.quantity,
                        'customisations', oi.customisations_snapshot,
                        'item_total', oi.item_total_snapshot
                    )
                    ORDER BY oi.id ASC
                )
                FROM order_items oi
                WHERE oi.order_id = o.id
            ),
            '[]'::jsonb
        )
    )
    INTO v_order
    FROM orders o
    WHERE o.tracking_token = p_tracking_token;

    RETURN v_order;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

GRANT EXECUTE ON FUNCTION fn_get_order_by_tracking_token(UUID) TO anon, authenticated, service_role;

-- Step 4: Secure Dual-Factor Order Lookup RPC (fn_lookup_order_tracking_token)
-- Requires matching BOTH the human-readable order token (#A-01) AND the customer phone number.
-- Prevents public phone-only enumeration and returns ONLY the unguessable tracking_token.
CREATE OR REPLACE FUNCTION fn_lookup_order_tracking_token(
    p_order_token VARCHAR,
    p_phone_number VARCHAR
)
RETURNS JSONB AS $$
DECLARE
    v_tracking_token UUID;
    v_normalized_token VARCHAR;
    v_normalized_phone VARCHAR;
BEGIN
    IF p_order_token IS NULL OR p_phone_number IS NULL THEN
        RETURN NULL;
    END IF;

    -- Normalize phone: strip spaces, dashes, +91, parens
    v_normalized_phone := REGEXP_REPLACE(p_phone_number, '[^0-9]', '', 'g');
    IF LENGTH(v_normalized_phone) > 10 THEN
        v_normalized_phone := RIGHT(v_normalized_phone, 10);
    END IF;

    IF LENGTH(v_normalized_phone) != 10 THEN
        RETURN NULL;
    END IF;

    -- Normalize token: uppercase, strip whitespace, guarantee leading '#'
    v_normalized_token := UPPER(TRIM(p_order_token));
    IF NOT v_normalized_token LIKE '#%' THEN
        v_normalized_token := '#' || v_normalized_token;
    END IF;

    -- Query orders matching token and phone within the last 48 hours
    SELECT tracking_token INTO v_tracking_token
    FROM orders
    WHERE order_token = v_normalized_token
      AND (
          customer_phone = v_normalized_phone
          OR RIGHT(REGEXP_REPLACE(customer_phone, '[^0-9]', '', 'g'), 10) = v_normalized_phone
      )
      AND created_at >= NOW() - INTERVAL '48 hours'
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_tracking_token IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'No matching order found. Please check your order token and phone number.'
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'tracking_token', v_tracking_token
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

GRANT EXECUTE ON FUNCTION fn_lookup_order_tracking_token(VARCHAR, VARCHAR) TO anon, authenticated, service_role;

-- Step 5: Enable Supabase Realtime for orders table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' 
              AND tablename = 'orders'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE orders;
        END IF;
    END IF;
END $$;
