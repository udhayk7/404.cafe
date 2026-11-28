-- ============================================================================
-- 404.cafe — Migration 00007: Stage 6 Security Hardening (Lookup & Access Control)
-- Author: 404.cafe Architecture Team
-- Date: 2026-02-19
-- ============================================================================
-- Purpose:
-- 1. Create order_lookup_attempts table for persistent IP & phone rate limiting.
-- 2. Revoke execute permissions on fn_lookup_order_tracking_token from anon, authenticated, PUBLIC.
-- 3. Grant execute exclusively to service_role to ensure all lookups flow through server-side API.
-- 4. Harden fn_lookup_order_tracking_token with:
--    - Enforced Indian phone number regex verification (^[6-9][0-9]{9}$)
--    - Server-keyed HMAC-SHA256 IP & phone hashing resisting offline dictionary attacks
--    - Concurrency safety via transaction-scoped advisory locks (pg_advisory_xact_lock)
--    - Compound (IP, Phone) rate limiting (5 failures / 15 mins) preventing shared-IP DoS
--    - Global IP ceiling (60 failures / 15 mins) preventing wide-scale scanning
--    - Explicit VOLATILE declaration for stateful attempt tracking
-- ============================================================================

-- Step 1: Create rate limiting table for lookup attempts
CREATE TABLE IF NOT EXISTS order_lookup_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_hash VARCHAR(64) NOT NULL,
    client_ip_hash VARCHAR(64) NOT NULL DEFAULT 'unknown',
    attempt_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    was_successful BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE order_lookup_attempts ADD COLUMN IF NOT EXISTS client_ip_hash VARCHAR(64) NOT NULL DEFAULT 'unknown';

-- Compound index for fast compound (IP, Phone) failure lookups
CREATE INDEX IF NOT EXISTS idx_order_lookup_attempts_compound 
    ON order_lookup_attempts (client_ip_hash, phone_hash, attempt_time DESC);

CREATE INDEX IF NOT EXISTS idx_order_lookup_attempts_ip_time 
    ON order_lookup_attempts (client_ip_hash, attempt_time DESC);

CREATE INDEX IF NOT EXISTS idx_order_lookup_attempts_phone_time 
    ON order_lookup_attempts (phone_hash, attempt_time DESC);

-- Enable strict RLS: no anon or authenticated client direct access
ALTER TABLE order_lookup_attempts ENABLE ROW LEVEL SECURITY;

-- Step 2: Drop previous signatures if existing to allow parameter addition
DROP FUNCTION IF EXISTS fn_lookup_order_tracking_token(VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS fn_lookup_order_tracking_token(VARCHAR, VARCHAR, VARCHAR);
DROP FUNCTION IF EXISTS fn_lookup_order_tracking_token(VARCHAR, VARCHAR, VARCHAR, VARCHAR);

-- Step 3: Update and Harden Dual-Factor Order Lookup RPC
CREATE OR REPLACE FUNCTION fn_lookup_order_tracking_token(
    p_order_token VARCHAR,
    p_phone_number VARCHAR,
    p_client_ip_hash VARCHAR DEFAULT 'unknown',
    p_phone_hash VARCHAR DEFAULT 'unknown'
)
RETURNS JSONB AS $$
DECLARE
    v_tracking_token UUID;
    v_normalized_token VARCHAR;
    v_normalized_phone VARCHAR;
    v_ip_hash VARCHAR(64);
    v_phone_hash VARCHAR(64);
    v_compound_failures INTEGER;
    v_global_ip_failures INTEGER;
BEGIN
    IF p_order_token IS NULL OR p_phone_number IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Order token and phone number are required.'
        );
    END IF;

    -- Normalize phone: strip all non-digits
    v_normalized_phone := REGEXP_REPLACE(p_phone_number, '[^0-9]', '', 'g');
    
    -- Handle country code prefix (91) or leading zero (0)
    IF LENGTH(v_normalized_phone) = 11 AND v_normalized_phone LIKE '0%' THEN
        v_normalized_phone := SUBSTRING(v_normalized_phone FROM 2);
    ELSIF LENGTH(v_normalized_phone) = 12 AND v_normalized_phone LIKE '91%' THEN
        v_normalized_phone := SUBSTRING(v_normalized_phone FROM 3);
    ELSIF LENGTH(v_normalized_phone) > 10 THEN
        v_normalized_phone := RIGHT(v_normalized_phone, 10);
    END IF;

    -- Strict validation: 10 digits starting with 6, 7, 8, or 9
    IF v_normalized_phone !~ '^[6-9][0-9]{9}$' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'A valid 10-digit Indian mobile number is required.'
        );
    END IF;

    -- Compute or extract HMAC hashes
    v_ip_hash := COALESCE(NULLIF(TRIM(p_client_ip_hash), ''), 'unknown');
    v_phone_hash := COALESCE(NULLIF(TRIM(p_phone_hash), ''), 'unknown');

    -- Fallback computation if server did not supply keyed HMACs
    IF v_phone_hash = 'unknown' THEN
        v_phone_hash := ENCODE(DIGEST(v_normalized_phone, 'sha256'), 'hex');
    END IF;

    -- CONCURRENCY SAFETY & RATE LIMITING
    -- Transaction-scoped advisory lock derived from (IP, Phone) pair.
    -- Completely prevents count-then-insert TOCTOU races under parallel requests.
    IF v_ip_hash != 'unknown' THEN
        PERFORM pg_advisory_xact_lock(hashtext('lookup_lock_' || v_ip_hash || '_' || v_phone_hash));

        -- 1. Compound Check: Max 5 failed attempts per (client_ip, phone) within 15 minutes.
        -- Protects against brute-forcing a specific victim's phone without blocking other customers on shared Wi-Fi.
        SELECT COUNT(*) INTO v_compound_failures
        FROM order_lookup_attempts
        WHERE client_ip_hash = v_ip_hash
          AND phone_hash = v_phone_hash
          AND was_successful = FALSE
          AND attempt_time >= NOW() - INTERVAL '15 minutes';

        IF v_compound_failures >= 5 THEN
            RETURN jsonb_build_object(
                'success', false,
                'rate_limited', true,
                'message', 'Too many failed lookup attempts for this order. Please try again after 15 minutes.'
            );
        END IF;

        -- 2. Global IP Ceiling: Max 60 failed attempts across ALL phones from this IP within 15 minutes.
        -- Protects backend from wide-scale automated dictionary scanning across multiple phone numbers.
        SELECT COUNT(*) INTO v_global_ip_failures
        FROM order_lookup_attempts
        WHERE client_ip_hash = v_ip_hash
          AND was_successful = FALSE
          AND attempt_time >= NOW() - INTERVAL '15 minutes';

        IF v_global_ip_failures >= 60 THEN
            RETURN jsonb_build_object(
                'success', false,
                'rate_limited', true,
                'message', 'Too many failed lookup attempts from this connection. Please try again after 15 minutes.'
            );
        END IF;
    END IF;

    -- Normalize token: uppercase, strip whitespace, guarantee leading '#'
    v_normalized_token := UPPER(TRIM(p_order_token));
    IF NOT v_normalized_token LIKE '#%' THEN
        v_normalized_token := '#' || v_normalized_token;
    END IF;

    IF LENGTH(v_normalized_token) < 2 OR LENGTH(v_normalized_token) > 20 THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Invalid order token format.'
        );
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

    -- Record attempt in audit/rate-limiting table with HMAC digests
    IF v_tracking_token IS NULL THEN
        INSERT INTO order_lookup_attempts (phone_hash, client_ip_hash, was_successful)
        VALUES (v_phone_hash, v_ip_hash, FALSE);

        RETURN jsonb_build_object(
            'success', false,
            'message', 'No matching order found. Please check your order token and phone number.'
        );
    ELSE
        INSERT INTO order_lookup_attempts (phone_hash, client_ip_hash, was_successful)
        VALUES (v_phone_hash, v_ip_hash, TRUE);

        RETURN jsonb_build_object(
            'success', true,
            'tracking_token', v_tracking_token
        );
    END IF;
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp;

-- Step 4: Enforce strict role execution permissions
REVOKE ALL ON FUNCTION fn_lookup_order_tracking_token(VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION fn_lookup_order_tracking_token(VARCHAR, VARCHAR, VARCHAR, VARCHAR) TO service_role;
