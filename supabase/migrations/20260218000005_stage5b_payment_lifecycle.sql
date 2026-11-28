-- ============================================================================
-- 404.cafe — Migration 00005: Stage 5B Payment Identifier Mapping & Lifecycle
-- Author: 404.cafe Architecture Team
-- Date: 2026-02-19
-- ============================================================================
-- Purpose:
-- 1. Adds exception order status 'payment_received_review_required' for late
--    successful payments arriving after inventory was already released.
-- 2. Disentangles the merchant order reference from Cashfree's internal cf_order_id:
--    - merchant_order_id: Merchant-generated order string (e.g. order_404_...) sent to Cashfree PG
--    - cf_order_id: Cashfree gateway's internal order identifier returned by Cashfree
-- 3. Adds relational payment_attempts table with UNIQUE (cf_payment_id) for atomic,
--    concurrency-safe transaction-level deduplication without JSONB clobbering.
-- ============================================================================

-- Step 1: Add 'payment_received_review_required' to order_status enum
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'payment_received_review_required';

-- Step 2: Add merchant_order_id column to payments
ALTER TABLE payments ADD COLUMN IF NOT EXISTS merchant_order_id VARCHAR(100);

-- Step 3: Backfill merchant_order_id from cf_order_id for any existing records
UPDATE payments SET merchant_order_id = cf_order_id WHERE merchant_order_id IS NULL;

-- Step 4: Enforce NOT NULL and add UNIQUE index on merchant_order_id
ALTER TABLE payments ALTER COLUMN merchant_order_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_merchant_order_id ON payments(merchant_order_id);

-- Step 5: Disentangle cf_order_id (make nullable and drop unique constraint so it can represent Cashfree gateway's ID)
ALTER TABLE payments ALTER COLUMN cf_order_id DROP NOT NULL;
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_cf_order_id_key;
DROP INDEX IF EXISTS idx_payments_cf_order;
CREATE INDEX IF NOT EXISTS idx_payments_cf_order_id ON payments(cf_order_id);

-- Step 6: Create relational payment_attempts table for atomic, concurrency-safe attempt deduplication
CREATE TABLE IF NOT EXISTS payment_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    cf_payment_id VARCHAR(100) NOT NULL,
    payment_status payment_gateway_status NOT NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_method VARCHAR(50),
    payment_message TEXT,
    raw_payload JSONB,
    is_processed BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_attempts_cf_payment_id UNIQUE (cf_payment_id)
);

-- Backfill columns if table already existed prior to migration edit
ALTER TABLE payment_attempts ADD COLUMN IF NOT EXISTS is_processed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE payment_attempts ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_payment_attempts_payment ON payment_attempts(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_cf_payment ON payment_attempts(cf_payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_status ON payment_attempts(payment_status);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_processed ON payment_attempts(cf_payment_id, is_processed);

-- Enable RLS on payment_attempts
ALTER TABLE payment_attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'payment_attempts' AND policyname = 'payment_attempts_staff_select'
    ) THEN
        CREATE POLICY "payment_attempts_staff_select" ON payment_attempts
            FOR SELECT USING (is_staff());
    END IF;
END $$;

-- Step 7: Create composite index on payments.merchant_order_id and payment_status for rapid webhook lookups
CREATE INDEX IF NOT EXISTS idx_payments_lookup ON payments(merchant_order_id, payment_status);

-- ============================================================================
-- Step 8: Atomic Webhook Processing Stored Procedure
-- ============================================================================
-- Encapsulates all database state changes in a single atomic transaction:
-- 1. Locks payments and orders rows FOR UPDATE (serializing concurrent webhooks).
-- 2. Checks and records payment_attempts.
-- 3. Updates payment gateway status and metadata.
-- 4. Checks whether inventory reservation has been released (late payment exception).
-- 5. Transitions order to 'placed' or 'payment_received_review_required'.
-- 6. Commits inventory consumption or alerts owner for manual review.
-- 7. Atomically sets payment_attempts.is_processed = TRUE.
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_process_payment_webhook_atomic(
    p_merchant_order_id VARCHAR(100),
    p_cf_payment_id VARCHAR(100),
    p_event_type VARCHAR(50),
    p_payment_status payment_gateway_status,
    p_payment_amount NUMERIC(10, 2),
    p_currency VARCHAR(10) DEFAULT 'INR',
    p_payment_method VARCHAR(50) DEFAULT NULL,
    p_payment_message TEXT DEFAULT NULL,
    p_paid_at TIMESTAMPTZ DEFAULT NULL,
    p_raw_payload JSONB DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_payment RECORD;
    v_order RECORD;
    v_attempt RECORD;
    v_is_released BOOLEAN := FALSE;
    v_review_note TEXT;
    v_updated_notes TEXT;
BEGIN
    -- Security guard: only staff or service role / server processes
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff or trusted server processes can execute this procedure.';
    END IF;

    -- 1. Lock payment record FOR UPDATE to serialize all concurrent operations on this order
    SELECT * INTO v_payment
    FROM payments
    WHERE merchant_order_id = p_merchant_order_id
    FOR UPDATE;

    -- Fallback for legacy records
    IF v_payment.id IS NULL THEN
        SELECT * INTO v_payment
        FROM payments
        WHERE cf_order_id = p_merchant_order_id
        FOR UPDATE;
    END IF;

    IF v_payment.id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'ORDER_NOT_FOUND',
            'message', 'Order reference not found in database.'
        );
    END IF;

    -- 2. Lock order record FOR UPDATE
    SELECT * INTO v_order
    FROM orders
    WHERE id = v_payment.order_id
    FOR UPDATE;

    IF v_order.id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'code', 'ORDER_NOT_FOUND',
            'message', 'Associated order not found.'
        );
    END IF;

    -- 3. Check for existing payment_attempt for cf_payment_id
    IF p_cf_payment_id IS NOT NULL AND p_cf_payment_id <> '' THEN
        SELECT * INTO v_attempt
        FROM payment_attempts
        WHERE cf_payment_id = p_cf_payment_id
        FOR UPDATE;
    END IF;

    -- -------------------------------------------------------------------------
    -- HANDLING FOR EVENT: PAYMENT_SUCCESS_WEBHOOK
    -- -------------------------------------------------------------------------
    IF p_event_type = 'PAYMENT_SUCCESS_WEBHOOK' THEN
        -- Verify amount matches expected order total (anti-tampering check)
        IF ABS(p_payment_amount - v_payment.amount) > 0.01 THEN
            RETURN jsonb_build_object(
                'success', false,
                'code', 'AMOUNT_MISMATCH',
                'message', 'Payment amount does not match internal order.'
            );
        END IF;

        -- Check if this attempt was already fully processed
        IF v_attempt.id IS NOT NULL AND v_attempt.is_processed = TRUE THEN
            RETURN jsonb_build_object(
                'success', true,
                'status', 'already_confirmed',
                'order_id', v_order.id,
                'order_token', v_order.order_token,
                'message', 'Payment attempt already fully processed.'
            );
        END IF;

        -- If order and payment are ALREADY confirmed and placed, and we just received another success
        IF v_payment.payment_status = 'SUCCESS' AND v_order.status IN ('placed', 'payment_received_review_required') THEN
            -- Ensure stock commitment is completed if status is placed (idempotent recovery)
            IF v_order.status = 'placed' THEN
                PERFORM fn_commit_stock_consumption(v_order.outlet_id, v_order.id);
            END IF;

            -- Record attempt as processed if not yet recorded
            IF v_attempt.id IS NULL AND p_cf_payment_id IS NOT NULL AND p_cf_payment_id <> '' THEN
                INSERT INTO payment_attempts (
                    payment_id, cf_payment_id, payment_status, amount, currency,
                    payment_method, payment_message, raw_payload, is_processed, processed_at
                ) VALUES (
                    v_payment.id, p_cf_payment_id, 'SUCCESS', p_payment_amount,
                    COALESCE(p_currency, 'INR'), p_payment_method,
                    COALESCE(p_payment_message, 'Transaction successful'), p_raw_payload,
                    TRUE, NOW()
                );
            ELSIF v_attempt.id IS NOT NULL AND v_attempt.is_processed = FALSE THEN
                UPDATE payment_attempts
                SET is_processed = TRUE, processed_at = NOW()
                WHERE id = v_attempt.id;
            END IF;

            RETURN jsonb_build_object(
                'success', true,
                'status', 'already_confirmed',
                'order_id', v_order.id,
                'order_token', v_order.order_token,
                'message', 'Payment already successfully processed.'
            );
        END IF;

        -- Record or update attempt record (is_processed will be set to TRUE upon completion)
        IF v_attempt.id IS NULL AND p_cf_payment_id IS NOT NULL AND p_cf_payment_id <> '' THEN
            INSERT INTO payment_attempts (
                payment_id, cf_payment_id, payment_status, amount, currency,
                payment_method, payment_message, raw_payload, is_processed
            ) VALUES (
                v_payment.id, p_cf_payment_id, 'SUCCESS', p_payment_amount,
                COALESCE(p_currency, 'INR'), p_payment_method,
                COALESCE(p_payment_message, 'Transaction successful'), p_raw_payload,
                FALSE
            ) RETURNING * INTO v_attempt;
        END IF;

        -- Update payments record
        UPDATE payments
        SET payment_status = 'SUCCESS',
            cf_payment_id = COALESCE(p_cf_payment_id, cf_payment_id),
            payment_method = COALESCE(p_payment_method, payment_method, 'ONLINE'),
            paid_at = COALESCE(p_paid_at, NOW()),
            webhook_payload = COALESCE(p_raw_payload, webhook_payload),
            updated_at = NOW()
        WHERE id = v_payment.id;

        -- Check if inventory reservation was already released
        SELECT EXISTS (
            SELECT 1 FROM inventory_movements
            WHERE reference_id = v_order.id
              AND movement_type = 'reservation_release'
        ) INTO v_is_released;

        IF v_order.status = 'cancelled' THEN
            v_is_released := TRUE;
        END IF;

        -- CASE A: Late Payment arriving after reservation release -> Exception Review Lifecycle
        IF v_is_released THEN
            v_review_note := '[REVIEW REQUIRED]: Payment of ₹' || TRIM(TO_CHAR(p_payment_amount, '9999999.99')) || ' (CF Payment ID: ' || COALESCE(p_cf_payment_id, 'N/A') || ') received after order cancellation and inventory release. Awaiting manager review for manual fulfillment or refund.';

            IF v_order.notes IS NULL OR v_order.notes = '' THEN
                v_updated_notes := v_review_note;
            ELSIF v_order.notes LIKE '%[REVIEW REQUIRED]%' THEN
                v_updated_notes := v_order.notes;
            ELSE
                v_updated_notes := v_order.notes || ' | ' || v_review_note;
            END IF;

            UPDATE orders
            SET status = 'payment_received_review_required',
                notes = v_updated_notes,
                updated_at = NOW()
            WHERE id = v_order.id;

            -- Idempotent notification insertion
            IF NOT EXISTS (
                SELECT 1 FROM notifications
                WHERE reference_id = v_order.id
                  AND type = 'system_alert'
                  AND title = 'Late Payment Received — Manual Review Required'
            ) THEN
                INSERT INTO notifications (
                    outlet_id, target_role, title, message, type, reference_id
                ) VALUES (
                    v_order.outlet_id,
                    'owner',
                    'Late Payment Received — Manual Review Required',
                    'Order ' || v_order.order_token || ' received a successful payment of ₹' || TRIM(TO_CHAR(p_payment_amount, '9999999.99')) || ' (Payment ID: ' || COALESCE(p_cf_payment_id, 'N/A') || ') after its stock reservation was released. Verify stock before fulfilling or issue a refund.',
                    'system_alert',
                    v_order.id
                );
            END IF;

            -- Idempotent audit log insertion
            IF NOT EXISTS (
                SELECT 1 FROM audit_logs
                WHERE entity_id = v_order.id
                  AND action = 'reconcile'
                  AND (after_state->>'cf_payment_id') = p_cf_payment_id
            ) THEN
                INSERT INTO audit_logs (
                    outlet_id, entity_type, entity_id, action, before_state, after_state
                ) VALUES (
                    v_order.outlet_id,
                    'order',
                    v_order.id,
                    'reconcile',
                    jsonb_build_object('status', v_order.status),
                    jsonb_build_object(
                        'status', 'payment_received_review_required',
                        'cf_payment_id', p_cf_payment_id,
                        'amount', p_payment_amount,
                        'reason', 'Late payment arrival after reservation release'
                    )
                );
            END IF;

            -- Mark attempt fully processed
            IF v_attempt.id IS NOT NULL THEN
                UPDATE payment_attempts
                SET is_processed = TRUE, processed_at = NOW()
                WHERE id = v_attempt.id;
            END IF;

            RETURN jsonb_build_object(
                'success', true,
                'status', 'payment_received_review_required',
                'order_id', v_order.id,
                'order_token', v_order.order_token,
                'message', 'Payment received after inventory release; queued for manager review.'
            );

        -- CASE B: Normal Payment -> Reservation Intact
        ELSE
            UPDATE orders
            SET status = 'placed',
                updated_at = NOW()
            WHERE id = v_order.id;

            -- Commit held inventory to consumption (idempotent RPC)
            PERFORM fn_commit_stock_consumption(v_order.outlet_id, v_order.id);

            -- Mark attempt fully processed
            IF v_attempt.id IS NOT NULL THEN
                UPDATE payment_attempts
                SET is_processed = TRUE, processed_at = NOW()
                WHERE id = v_attempt.id;
            END IF;

            RETURN jsonb_build_object(
                'success', true,
                'status', 'confirmed',
                'order_id', v_order.id,
                'order_token', v_order.order_token
            );
        END IF;

    -- -------------------------------------------------------------------------
    -- HANDLING FOR EVENT: PAYMENT_FAILED_WEBHOOK / PAYMENT_USER_DROPPED_WEBHOOK
    -- -------------------------------------------------------------------------
    ELSIF p_event_type IN ('PAYMENT_FAILED_WEBHOOK', 'PAYMENT_USER_DROPPED_WEBHOOK') THEN
        -- If already confirmed PAID, do not revert status or release inventory!
        IF v_payment.payment_status = 'SUCCESS' THEN
            IF p_cf_payment_id IS NOT NULL AND p_cf_payment_id <> '' THEN
                INSERT INTO payment_attempts (
                    payment_id, cf_payment_id, payment_status, amount, currency,
                    payment_method, payment_message, raw_payload, is_processed, processed_at
                ) VALUES (
                    v_payment.id, p_cf_payment_id,
                    CASE WHEN p_event_type = 'PAYMENT_FAILED_WEBHOOK' THEN 'FAILED'::payment_gateway_status ELSE 'USER_DROPPED'::payment_gateway_status END,
                    p_payment_amount, COALESCE(p_currency, 'INR'), p_payment_method,
                    COALESCE(p_payment_message, 'Delayed failed event'), p_raw_payload,
                    TRUE, NOW()
                ) ON CONFLICT (cf_payment_id) DO NOTHING;
            END IF;

            RETURN jsonb_build_object(
                'success', true,
                'status', 'already_confirmed',
                'message', 'Payment already successfully processed. Delayed failure logged for audit.'
            );
        END IF;

        -- Attempt-level deduplication for failed attempts
        IF v_attempt.id IS NOT NULL AND v_attempt.is_processed = TRUE THEN
            RETURN jsonb_build_object(
                'success', true,
                'status', 'already_confirmed',
                'message', 'This payment attempt has already been processed.',
                'cf_payment_id', p_cf_payment_id
            );
        END IF;

        IF p_cf_payment_id IS NOT NULL AND p_cf_payment_id <> '' THEN
            IF v_attempt.id IS NULL THEN
                INSERT INTO payment_attempts (
                    payment_id, cf_payment_id, payment_status, amount, currency,
                    payment_method, payment_message, raw_payload, is_processed, processed_at
                ) VALUES (
                    v_payment.id, p_cf_payment_id,
                    CASE WHEN p_event_type = 'PAYMENT_FAILED_WEBHOOK' THEN 'FAILED'::payment_gateway_status ELSE 'USER_DROPPED'::payment_gateway_status END,
                    p_payment_amount, COALESCE(p_currency, 'INR'), p_payment_method,
                    COALESCE(p_payment_message, CASE WHEN p_event_type = 'PAYMENT_USER_DROPPED_WEBHOOK' THEN 'User cancelled attempt' ELSE 'Payment attempt failed' END),
                    p_raw_payload,
                    TRUE, NOW()
                );
            ELSE
                UPDATE payment_attempts
                SET is_processed = TRUE, processed_at = NOW()
                WHERE id = v_attempt.id;
            END IF;
        END IF;

        -- Update payments record with latest attempt reference while keeping payment_status as PENDING
        UPDATE payments
        SET cf_payment_id = COALESCE(p_cf_payment_id, cf_payment_id),
            webhook_payload = COALESCE(p_raw_payload, webhook_payload),
            updated_at = NOW()
        WHERE id = v_payment.id;

        -- orders.status remains 'pending_payment', inventory reservation remains held!
        RETURN jsonb_build_object(
            'success', true,
            'status', 'attempt_recorded',
            'attempt_status', CASE WHEN p_event_type = 'PAYMENT_FAILED_WEBHOOK' THEN 'FAILED' ELSE 'USER_DROPPED' END,
            'can_retry', true,
            'order_id', v_order.id
        );

    -- -------------------------------------------------------------------------
    -- DEFAULT / UNHANDLED EVENT TYPES
    -- -------------------------------------------------------------------------
    ELSE
        RETURN jsonb_build_object(
            'success', true,
            'status', 'unhandled_event',
            'event_type', p_event_type
        );
    END IF;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ============================================================================
-- Step 9: Procedure Execution Permissions
-- ============================================================================
-- Strictly prevent anonymous browser clients from invoking the webhook procedure.
-- Permitted only for authenticated staff and trusted server service_role.
-- ============================================================================

REVOKE EXECUTE ON FUNCTION fn_process_payment_webhook_atomic(
    VARCHAR, VARCHAR, VARCHAR, payment_gateway_status, NUMERIC, VARCHAR, VARCHAR, TEXT, TIMESTAMPTZ, JSONB
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION fn_process_payment_webhook_atomic(
    VARCHAR, VARCHAR, VARCHAR, payment_gateway_status, NUMERIC, VARCHAR, VARCHAR, TEXT, TIMESTAMPTZ, JSONB
) TO authenticated, service_role;
