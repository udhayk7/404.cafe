-- ============================================================================
-- 404.cafe — Stage 7: Kitchen Dashboard & Operational Controls
-- Migration: 20260218000008_stage7_kitchen_dashboard.sql
-- Description:
--   1. Ensures store_settings rush controls and wait-time override constraints.
--   2. Verifies orders milestone timestamps trigger (placed, accepted, preparing, ready, completed, cancelled).
--   3. Installs atomic order cancellation handler that guarantees idempotent inventory reservation release
--      and creates management review notifications for paid cancellations without altering payment/refund records.
--   4. Optimizes kitchen queue indexing for active orders.
--   5. Configures Supabase Realtime publication for orders and store_settings.
--   6. Preserves strict financial setting protection (owner-only for tax/packaging).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. STORE SETTINGS: RUSH CONTROLS & CONSTRAINTS
-- ----------------------------------------------------------------------------

ALTER TABLE store_settings 
    ADD COLUMN IF NOT EXISTS is_ordering_paused BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS pause_reason VARCHAR(255),
    ADD COLUMN IF NOT EXISTS auto_resume_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS default_estimated_wait_time_minutes INT NOT NULL DEFAULT 15,
    ADD COLUMN IF NOT EXISTS current_wait_time_override_minutes INT;

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_wait_time_override'
    ) THEN
        ALTER TABLE store_settings 
            ADD CONSTRAINT chk_wait_time_override 
            CHECK (current_wait_time_override_minutes IS NULL OR current_wait_time_override_minutes >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_default_wait_time'
    ) THEN
        ALTER TABLE store_settings 
            ADD CONSTRAINT chk_default_wait_time 
            CHECK (default_estimated_wait_time_minutes >= 0);
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. ORDER MILESTONE TIMESTAMPS TRIGGER & FUNCTION
-- ----------------------------------------------------------------------------

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS placed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS prep_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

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
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_order_status_timestamps ON orders;
CREATE TRIGGER trg_order_status_timestamps
    BEFORE UPDATE OF status ON orders
    FOR EACH ROW
    EXECUTE FUNCTION fn_order_status_timestamps();

-- ----------------------------------------------------------------------------
-- 3. PAID-ORDER CANCELLATION & INVENTORY SAFETY HANDLER
-- ----------------------------------------------------------------------------

-- Unique partial index to strictly guarantee at most one cancellation notification per order
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_order_cancellation 
    ON notifications(outlet_id, reference_id, type) 
    WHERE type = 'system_alert' AND reference_id IS NOT NULL;

CREATE OR REPLACE FUNCTION fn_handle_order_cancellation()
RETURNS TRIGGER AS $$
DECLARE
    v_has_captured_payment BOOLEAN := FALSE;
    v_existing_notification BOOLEAN := FALSE;
BEGIN
    -- Only execute when status transitions to 'cancelled'
    IF NEW.status = 'cancelled' AND (OLD.status IS NULL OR OLD.status != 'cancelled') THEN
        -- 1. Idempotently release any held inventory reservation (at most once)
        PERFORM fn_release_stock_reservation(NEW.outlet_id, NEW.id);

        -- 2. Detect if payment was already captured (SUCCESS)
        SELECT EXISTS (
            SELECT 1 FROM payments 
            WHERE order_id = NEW.id AND payment_status = 'SUCCESS'
        ) INTO v_has_captured_payment;

        -- 3. If captured payment exists, alert management for refund review without touching financial ledgers
        IF v_has_captured_payment THEN
            -- Check if a notification already exists for this order (scoped to reference_id or order_token)
            SELECT EXISTS (
                SELECT 1 FROM notifications 
                WHERE outlet_id = NEW.outlet_id 
                  AND (reference_id = NEW.id OR message LIKE '%' || NEW.order_token || '%')
                  AND type = 'system_alert'
            ) INTO v_existing_notification;

            IF NOT v_existing_notification THEN
                INSERT INTO notifications (
                    outlet_id,
                    target_role,
                    title,
                    message,
                    type,
                    reference_id,
                    is_read,
                    created_at
                ) VALUES (
                    NEW.outlet_id,
                    'manager',
                    'Paid Order Cancelled — Refund Required',
                    'Order ' || NEW.order_token || ' was cancelled after payment capture. Payment record is preserved; management review required for refund processing.',
                    'system_alert',
                    NEW.id,
                    FALSE,
                    NOW()
                ) ON CONFLICT DO NOTHING;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_order_cancellation_handler ON orders;
CREATE TRIGGER trg_order_cancellation_handler
    AFTER UPDATE OF status ON orders
    FOR EACH ROW
    EXECUTE FUNCTION fn_handle_order_cancellation();

-- ----------------------------------------------------------------------------
-- 4. KITCHEN QUEUE PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_orders_kitchen_active 
    ON orders(outlet_id, status, created_at ASC) 
    WHERE status IN ('placed', 'accepted', 'preparing', 'ready');

CREATE INDEX IF NOT EXISTS idx_orders_cancelled_recent 
    ON orders(outlet_id, cancelled_at DESC) 
    WHERE status = 'cancelled';

-- ----------------------------------------------------------------------------
-- 5. SUPABASE REALTIME PUBLICATION CONFIGURATION
-- ----------------------------------------------------------------------------

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE orders;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' AND tablename = 'store_settings'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE store_settings;
        END IF;
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. PERMISSIONS & GRANTS
-- ----------------------------------------------------------------------------

GRANT EXECUTE ON FUNCTION fn_order_status_timestamps() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_handle_order_cancellation() TO authenticated, service_role;
