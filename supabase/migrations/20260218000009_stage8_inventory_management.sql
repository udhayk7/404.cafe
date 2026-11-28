-- ============================================================================
-- 404.cafe — Migration 000009: Stage 8 Inventory & Stock Management
-- Description:
-- 1. Unit validation and stock metric check constraints on ingredients & daily_inventory
-- 2. Query performance indexes for inventory movements & daily balances
-- 3. Automatic midnight balance & reservation carry-forward procedure
-- 4. Atomic restocking procedure (fn_record_stock_receipt) with idempotency
-- 5. Atomic manual stock adjustment procedure (fn_record_stock_adjustment)
-- 6. Atomic stock wastage procedure (fn_record_stock_wastage) with reservation protection
-- 7. Cross-date reservation lifecycle mutators (fn_reserve_inventory_for_order, fn_commit_stock_consumption, fn_release_stock_reservation)
-- 8. Unit immutability guard trigger on ingredients
-- 9. Immutable audit trail enforcement trigger on inventory_movements
-- 10. Role-based execution grants
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CHECK CONSTRAINTS & INTEGRITY RULES
-- ----------------------------------------------------------------------------

-- Enforce standard measurement units on raw ingredients
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_ingredient_unit'
    ) THEN
        ALTER TABLE ingredients 
        ADD CONSTRAINT chk_ingredient_unit 
        CHECK (unit IN ('g', 'kg', 'ml', 'l', 'pcs', 'slice', 'piece', 'box', 'can', 'bottle', 'portion'));
    END IF;
END $$;

-- Enforce non-negative thresholds and unit costs on ingredients
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_ingredient_threshold'
    ) THEN
        ALTER TABLE ingredients 
        ADD CONSTRAINT chk_ingredient_threshold 
        CHECK (low_stock_threshold >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_ingredient_cost'
    ) THEN
        ALTER TABLE ingredients 
        ADD CONSTRAINT chk_ingredient_cost 
        CHECK (cost_per_unit >= 0);
    END IF;
END $$;

-- Enforce non-negative stock components on daily_inventory
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_opening_stock') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_opening_stock CHECK (opening_stock >= 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_received_stock') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_received_stock CHECK (received_stock >= 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_reserved_stock') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_reserved_stock CHECK (reserved_stock >= 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_consumed_stock') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_consumed_stock CHECK (consumed_stock >= 0);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_wasted_stock') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_wasted_stock CHECK (wasted_stock >= 0);
    END IF;

    -- On-hand physical balance cannot drop below zero
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_daily_on_hand_non_negative') THEN
        ALTER TABLE daily_inventory ADD CONSTRAINT chk_daily_on_hand_non_negative CHECK (
            (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock) >= 0
        );
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. QUERY PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_inventory_movements_outlet_created 
    ON inventory_movements (outlet_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_ingredient_type 
    ON inventory_movements (ingredient_id, movement_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_inventory_outlet_date_desc 
    ON daily_inventory (outlet_id, operating_date DESC);

-- ----------------------------------------------------------------------------
-- 3. ENSURE DAILY INVENTORY WITH AUTOMATIC BALANCE & RESERVATION CARRY-FORWARD
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_ensure_daily_inventory(
    p_outlet_id UUID,
    p_ingredient_id UUID,
    p_date DATE DEFAULT CURRENT_DATE
)
RETURNS UUID AS $$
DECLARE
    v_daily_id UUID;
    v_prev_closing NUMERIC := 0.00;
    v_active_reservations NUMERIC := 0.00;
BEGIN
    -- Check if today's row already exists
    SELECT id INTO v_daily_id
    FROM daily_inventory
    WHERE outlet_id = p_outlet_id
      AND ingredient_id = p_ingredient_id
      AND operating_date = p_date;

    IF v_daily_id IS NOT NULL THEN
        RETURN v_daily_id;
    END IF;

    -- Find most recent previous operating day to carry forward net ending physical stock
    SELECT GREATEST(0, (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock))
    INTO v_prev_closing
    FROM daily_inventory
    WHERE outlet_id = p_outlet_id
      AND ingredient_id = p_ingredient_id
      AND operating_date < p_date
    ORDER BY operating_date DESC
    LIMIT 1;

    v_prev_closing := COALESCE(v_prev_closing, 0.00);

    -- Compute active reservations crossing into p_date (holds without consumption or release)
    SELECT COALESCE(SUM(hold.quantity), 0.00)
    INTO v_active_reservations
    FROM inventory_movements hold
    WHERE hold.outlet_id = p_outlet_id
      AND hold.ingredient_id = p_ingredient_id
      AND hold.movement_type = 'reservation_hold'
      AND NOT EXISTS (
          SELECT 1 FROM inventory_movements done
          WHERE done.outlet_id = p_outlet_id
            AND done.ingredient_id = p_ingredient_id
            AND done.reference_id = hold.reference_id
            AND done.movement_type IN ('consumption', 'reservation_release')
      );

    v_active_reservations := COALESCE(v_active_reservations, 0.00);

    -- Insert today's row with carried-forward physical balance and active reservation holds
    INSERT INTO daily_inventory (
        outlet_id,
        ingredient_id,
        operating_date,
        opening_stock,
        received_stock,
        reserved_stock,
        consumed_stock,
        wasted_stock,
        adjusted_stock
    ) VALUES (
        p_outlet_id,
        p_ingredient_id,
        p_date,
        v_prev_closing,
        0.00,
        v_active_reservations,
        0.00,
        0.00,
        0.00
    )
    ON CONFLICT (outlet_id, ingredient_id, operating_date) DO UPDATE
        SET updated_at = NOW()
    RETURNING id INTO v_daily_id;

    RETURN v_daily_id;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 4. ATOMIC STOCK RECEIPT / RESTOCKING PROCEDURE
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_record_stock_receipt(
    p_outlet_id UUID,
    p_ingredient_id UUID,
    p_quantity NUMERIC,
    p_unit_cost NUMERIC DEFAULT NULL,
    p_reference TEXT DEFAULT NULL,
    p_reason TEXT DEFAULT NULL,
    p_logged_by UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_daily_id UUID;
    v_on_hand NUMERIC;
    v_available NUMERIC;
    v_ref_uuid UUID;
BEGIN
    -- 1. Security Authorization: Manager or Owner required for stock purchase
    IF (auth.uid() IS NOT NULL AND get_auth_role() NOT IN ('owner', 'manager')) THEN
        RAISE EXCEPTION 'Unauthorized: only cafe management (owner or manager) can record stock receipts.';
    END IF;

    -- 2. Input validation
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Invalid receipt quantity: must be greater than zero.';
    END IF;

    -- Parse reference UUID if provided
    IF p_reference IS NOT NULL AND p_reference ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_ref_uuid := p_reference::UUID;
    END IF;

    -- 3. Ensure daily row exists
    v_daily_id := fn_ensure_daily_inventory(p_outlet_id, p_ingredient_id, CURRENT_DATE);

    -- 4. Row lock on daily inventory
    PERFORM 1 FROM daily_inventory WHERE id = v_daily_id FOR UPDATE;

    -- 5. Idempotency Check: if UUID reference already processed for receipt, return without double-counting
    IF v_ref_uuid IS NOT NULL AND EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = p_ingredient_id
          AND reference_id = v_ref_uuid
          AND movement_type = 'receipt'
    ) THEN
        SELECT 
            (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock),
            (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
        INTO v_on_hand, v_available
        FROM daily_inventory
        WHERE id = v_daily_id;

        RETURN jsonb_build_object(
            'success', true,
            'idempotent_replay', true,
            'ingredient_id', p_ingredient_id,
            'received_quantity', p_quantity,
            'on_hand_stock', v_on_hand,
            'available_stock', v_available
        );
    END IF;

    -- 6. Increment received stock
    UPDATE daily_inventory
    SET received_stock = received_stock + p_quantity,
        updated_at = NOW()
    WHERE id = v_daily_id;

    -- 7. Insert audit trail record
    INSERT INTO inventory_movements (
        outlet_id,
        ingredient_id,
        movement_type,
        quantity,
        reference_id,
        reason,
        logged_by,
        created_at
    ) VALUES (
        p_outlet_id,
        p_ingredient_id,
        'receipt',
        p_quantity,
        v_ref_uuid,
        COALESCE(p_reason, 'Stock received / restocking'),
        p_logged_by,
        NOW()
    );

    -- 8. Calculate resulting balances
    SELECT 
        (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock),
        (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
    INTO v_on_hand, v_available
    FROM daily_inventory
    WHERE id = v_daily_id;

    RETURN jsonb_build_object(
        'success', true,
        'ingredient_id', p_ingredient_id,
        'received_quantity', p_quantity,
        'on_hand_stock', v_on_hand,
        'available_stock', v_available
    );
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 5. ATOMIC MANUAL STOCK ADJUSTMENT PROCEDURE (PREVENTS NEGATIVE BALANCES)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_record_stock_adjustment(
    p_outlet_id UUID,
    p_ingredient_id UUID,
    p_delta NUMERIC,
    p_reason TEXT,
    p_logged_by UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_daily_id UUID;
    v_new_on_hand NUMERIC;
    v_new_available NUMERIC;
    v_reserved NUMERIC;
BEGIN
    -- 1. Security Authorization: Manager or Owner required for manual balance adjustments
    IF (auth.uid() IS NOT NULL AND get_auth_role() NOT IN ('owner', 'manager')) THEN
        RAISE EXCEPTION 'Unauthorized: only cafe management (owner or manager) can record stock adjustments.';
    END IF;

    -- 2. Input validation
    IF p_delta IS NULL OR p_delta = 0 THEN
        RAISE EXCEPTION 'Invalid adjustment delta: delta cannot be zero or null.';
    END IF;

    IF p_reason IS NULL OR TRIM(p_reason) = '' THEN
        RAISE EXCEPTION 'A valid adjustment reason is mandatory.';
    END IF;

    -- 3. Ensure daily row exists
    v_daily_id := fn_ensure_daily_inventory(p_outlet_id, p_ingredient_id, CURRENT_DATE);

    -- 4. Row lock on daily inventory
    PERFORM 1 FROM daily_inventory WHERE id = v_daily_id FOR UPDATE;

    -- 5. Calculate resulting balances with proposed delta
    SELECT 
        reserved_stock,
        (opening_stock + received_stock + adjusted_stock + p_delta - consumed_stock - wasted_stock),
        (opening_stock + received_stock + adjusted_stock + p_delta - consumed_stock - wasted_stock - reserved_stock)
    INTO v_reserved, v_new_on_hand, v_new_available
    FROM daily_inventory
    WHERE id = v_daily_id;

    -- 6. Enforce non-negative inventory balances
    IF v_new_on_hand < 0 THEN
        RAISE EXCEPTION 'Stock adjustment rejected: would result in negative on-hand balance (%).', v_new_on_hand;
    END IF;

    IF v_new_available < 0 THEN
        RAISE EXCEPTION 'Stock adjustment rejected: would result in negative available balance (%). Active orders hold % reserved.', 
            v_new_available, v_reserved;
    END IF;

    -- 7. Apply adjustment
    UPDATE daily_inventory
    SET adjusted_stock = adjusted_stock + p_delta,
        updated_at = NOW()
    WHERE id = v_daily_id;

    -- 8. Record audit trail
    INSERT INTO inventory_movements (
        outlet_id,
        ingredient_id,
        movement_type,
        quantity,
        reason,
        logged_by,
        created_at
    ) VALUES (
        p_outlet_id,
        p_ingredient_id,
        'adjustment',
        p_delta,
        p_reason,
        p_logged_by,
        NOW()
    );

    RETURN jsonb_build_object(
        'success', true,
        'ingredient_id', p_ingredient_id,
        'delta', p_delta,
        'on_hand_stock', v_new_on_hand,
        'available_stock', v_new_available
    );
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 6. ATOMIC WASTAGE LOGGING PROCEDURE (PREVENTS CONSUMING RESERVED STOCK)
-- ----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS fn_record_stock_wastage(UUID, UUID, NUMERIC, TEXT, UUID);

CREATE OR REPLACE FUNCTION fn_record_stock_wastage(
    p_outlet_id UUID,
    p_ingredient_id UUID,
    p_quantity NUMERIC,
    p_reason TEXT,
    p_logged_by UUID DEFAULT NULL,
    p_reference_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_daily_id UUID;
    v_available NUMERIC;
    v_on_hand NUMERIC;
    v_reserved NUMERIC;
BEGIN
    -- 1. Security Authorization: Staff member required (kitchen staff, manager, owner)
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff can record kitchen stock wastage.';
    END IF;

    -- 2. Input validation
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Invalid wastage quantity: must be greater than zero.';
    END IF;

    IF p_reason IS NULL OR TRIM(p_reason) = '' THEN
        RAISE EXCEPTION 'A valid wastage reason code is mandatory.';
    END IF;

    -- 3. Ensure daily row exists
    v_daily_id := fn_ensure_daily_inventory(p_outlet_id, p_ingredient_id, CURRENT_DATE);

    -- 4. Row lock on daily inventory
    PERFORM 1 FROM daily_inventory WHERE id = v_daily_id FOR UPDATE;

    -- 5. Idempotency Check: if reference_id provided and already logged, return idempotently
    IF p_reference_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = p_ingredient_id
          AND reference_id = p_reference_id
          AND movement_type = 'wastage'
    ) THEN
        SELECT 
            (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock),
            (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
        INTO v_on_hand, v_available
        FROM daily_inventory
        WHERE id = v_daily_id;

        RETURN jsonb_build_object(
            'success', true,
            'idempotent_replay', true,
            'ingredient_id', p_ingredient_id,
            'wasted_quantity', p_quantity,
            'on_hand_stock', v_on_hand,
            'available_stock', v_available
        );
    END IF;

    -- 6. Calculate available stock
    SELECT 
        reserved_stock,
        (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock),
        (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
    INTO v_reserved, v_on_hand, v_available
    FROM daily_inventory
    WHERE id = v_daily_id;

    -- 7. Prevent wastage from eating into stock reserved for active customer orders
    IF p_quantity > v_available THEN
        RAISE EXCEPTION 'Wastage rejected: cannot waste stock reserved for active orders. Available: %, Requested: %, Reserved: %', 
            v_available, p_quantity, v_reserved;
    END IF;

    -- 8. Apply wastage
    UPDATE daily_inventory
    SET wasted_stock = wasted_stock + p_quantity,
        updated_at = NOW()
    WHERE id = v_daily_id;

    -- 9. Record audit trail
    INSERT INTO inventory_movements (
        outlet_id,
        ingredient_id,
        movement_type,
        quantity,
        reference_id,
        reason,
        logged_by,
        created_at
    ) VALUES (
        p_outlet_id,
        p_ingredient_id,
        'wastage',
        p_quantity,
        p_reference_id,
        p_reason,
        p_logged_by,
        NOW()
    );

    RETURN jsonb_build_object(
        'success', true,
        'ingredient_id', p_ingredient_id,
        'wasted_quantity', p_quantity,
        'on_hand_stock', v_on_hand - p_quantity,
        'available_stock', v_available - p_quantity
    );
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 7. REFINED CROSS-DATE RESERVATION MUTATORS
-- ----------------------------------------------------------------------------

-- A. Order Reservation with Automatic Daily Initialization & Carried-Forward Locks
CREATE OR REPLACE FUNCTION fn_reserve_inventory_for_order(
    p_outlet_id UUID,
    p_order_id UUID,
    p_items JSONB
)
RETURNS BOOLEAN AS $$
DECLARE
    v_rec RECORD;
    v_available NUMERIC;
BEGIN
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff or trusted server processes can execute this procedure.';
    END IF;

    -- 1. Idempotency Check: Return early if this order already holds a reservation
    IF EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE reference_id = p_order_id 
          AND movement_type = 'reservation_hold'
    ) THEN
        RETURN TRUE;
    END IF;

    -- 2. Aggregate total required quantity per ingredient and iterate in strict ingredient_id order
    FOR v_rec IN 
        SELECT 
            r.ingredient_id, 
            SUM(r.quantity * (item->>'quantity')::INT) AS total_required,
            i.name AS ingredient_name
        FROM jsonb_array_elements(p_items) item
        JOIN recipes r ON r.product_variant_id = (item->>'variant_id')::UUID
        JOIN ingredients i ON i.id = r.ingredient_id
        WHERE i.outlet_id = p_outlet_id
        GROUP BY r.ingredient_id, i.name
        ORDER BY r.ingredient_id ASC
    LOOP
        -- Ensure current day's record exists with carried forward closing and reserved balances
        PERFORM fn_ensure_daily_inventory(p_outlet_id, v_rec.ingredient_id, CURRENT_DATE);

        -- Row-level lock on current day's inventory record
        PERFORM 1 FROM daily_inventory
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_rec.ingredient_id
          AND operating_date = CURRENT_DATE
        FOR UPDATE;

        -- Check available unreserved stock on current operating date
        SELECT (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
        INTO v_available
        FROM daily_inventory
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_rec.ingredient_id
          AND operating_date = CURRENT_DATE;

        IF v_available IS NULL OR v_available < v_rec.total_required THEN
            RAISE EXCEPTION 'Insufficient stock for ingredient: % (Available: %, Required: %)', 
                v_rec.ingredient_name, COALESCE(v_available, 0), v_rec.total_required;
        END IF;

        -- Increment reservation
        UPDATE daily_inventory
        SET reserved_stock = reserved_stock + v_rec.total_required,
            updated_at = NOW()
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_rec.ingredient_id
          AND operating_date = CURRENT_DATE;

        -- Record audit movement
        INSERT INTO inventory_movements (
            outlet_id, 
            ingredient_id, 
            movement_type, 
            quantity, 
            reference_id, 
            reason
        ) VALUES (
            p_outlet_id, 
            v_rec.ingredient_id, 
            'reservation_hold', 
            v_rec.total_required, 
            p_order_id, 
            'Checkout stock reservation'
        );
    END LOOP;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- B. Payment Consumption with Automatic Daily Row Ensure
CREATE OR REPLACE FUNCTION fn_commit_stock_consumption(
    p_outlet_id UUID,
    p_order_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_movement RECORD;
BEGIN
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff or trusted server processes can execute this procedure.';
    END IF;

    -- 1. Idempotency Check: Prevent duplicate stock consumption on webhook retries
    IF EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE reference_id = p_order_id 
          AND movement_type = 'consumption'
    ) THEN
        RETURN;
    END IF;

    -- 2. Convert held reservation into permanent consumption
    FOR v_movement IN 
        SELECT ingredient_id, quantity
        FROM inventory_movements
        WHERE reference_id = p_order_id
          AND movement_type = 'reservation_hold'
        ORDER BY ingredient_id ASC
    LOOP
        -- Ensure current day row exists
        PERFORM fn_ensure_daily_inventory(p_outlet_id, v_movement.ingredient_id, CURRENT_DATE);

        PERFORM 1 FROM daily_inventory
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE
        FOR UPDATE;

        UPDATE daily_inventory
        SET reserved_stock = GREATEST(0, reserved_stock - v_movement.quantity),
            consumed_stock = consumed_stock + v_movement.quantity,
            updated_at = NOW()
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE;

        INSERT INTO inventory_movements (
            outlet_id, 
            ingredient_id, 
            movement_type, 
            quantity, 
            reference_id, 
            reason
        ) VALUES (
            p_outlet_id, 
            v_movement.ingredient_id, 
            'consumption', 
            v_movement.quantity, 
            p_order_id, 
            'Order paid and confirmed'
        );
    END LOOP;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- C. Reservation Release with Automatic Daily Row Ensure
CREATE OR REPLACE FUNCTION fn_release_stock_reservation(
    p_outlet_id UUID,
    p_order_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_movement RECORD;
BEGIN
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff or trusted server processes can execute this procedure.';
    END IF;

    -- 1. Idempotency Check: Do not release if already released or already committed
    IF EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE reference_id = p_order_id 
          AND movement_type IN ('consumption', 'reservation_release')
    ) THEN
        RETURN;
    END IF;

    -- 2. Check if a reservation actually exists
    IF NOT EXISTS (
        SELECT 1 FROM inventory_movements 
        WHERE reference_id = p_order_id 
          AND movement_type = 'reservation_hold'
    ) THEN
        RETURN;
    END IF;

    -- 3. Release reservations back to available stock
    FOR v_movement IN 
        SELECT ingredient_id, quantity
        FROM inventory_movements
        WHERE reference_id = p_order_id
          AND movement_type = 'reservation_hold'
        ORDER BY ingredient_id ASC
    LOOP
        -- Ensure current day row exists
        PERFORM fn_ensure_daily_inventory(p_outlet_id, v_movement.ingredient_id, CURRENT_DATE);

        PERFORM 1 FROM daily_inventory
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE
        FOR UPDATE;

        UPDATE daily_inventory
        SET reserved_stock = GREATEST(0, reserved_stock - v_movement.quantity),
            updated_at = NOW()
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_movement.ingredient_id
          AND operating_date = CURRENT_DATE;

        INSERT INTO inventory_movements (
            outlet_id, 
            ingredient_id, 
            movement_type, 
            quantity, 
            reference_id, 
            reason
        ) VALUES (
            p_outlet_id, 
            v_movement.ingredient_id, 
            'reservation_release', 
            v_movement.quantity, 
            p_order_id, 
            'Checkout cancelled or payment expired'
        );
    END LOOP;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 8. MEASUREMENT UNIT IMMUTABILITY TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_prevent_ingredient_unit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.unit IS DISTINCT FROM NEW.unit THEN
        IF EXISTS (SELECT 1 FROM inventory_movements WHERE ingredient_id = OLD.id) OR
           EXISTS (SELECT 1 FROM recipes WHERE ingredient_id = OLD.id) OR
           EXISTS (
               SELECT 1 FROM daily_inventory 
               WHERE ingredient_id = OLD.id 
                 AND (opening_stock > 0 OR received_stock > 0 OR reserved_stock > 0 OR consumed_stock > 0 OR wasted_stock > 0 OR adjusted_stock <> 0)
           ) THEN
            RAISE EXCEPTION 'Cannot change measurement unit for ingredient with existing stock movements, inventory records, or recipe links. Units are immutable once in use.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_ingredient_unit_mutation ON ingredients;
CREATE TRIGGER trg_prevent_ingredient_unit_mutation
BEFORE UPDATE OF unit ON ingredients
FOR EACH ROW EXECUTE FUNCTION fn_prevent_ingredient_unit_mutation();

-- ----------------------------------------------------------------------------
-- 9. IMMUTABLE AUDIT TRAIL TRIGGER ON INVENTORY_MOVEMENTS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_prevent_inventory_movement_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF current_setting('session_replication_role', true) = 'replica' THEN
        RETURN OLD;
    END IF;

    RAISE EXCEPTION 'Audit trail violation: historical inventory_movements records are strictly immutable and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_inventory_movement_mutation ON inventory_movements;
CREATE TRIGGER trg_prevent_inventory_movement_mutation
BEFORE UPDATE OR DELETE ON inventory_movements
FOR EACH ROW EXECUTE FUNCTION fn_prevent_inventory_movement_mutation();

-- ----------------------------------------------------------------------------
-- 10. PERMISSIONS & GRANTS
-- ----------------------------------------------------------------------------

GRANT EXECUTE ON FUNCTION fn_ensure_daily_inventory(UUID, UUID, DATE) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_record_stock_receipt(UUID, UUID, NUMERIC, NUMERIC, TEXT, TEXT, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_record_stock_adjustment(UUID, UUID, NUMERIC, TEXT, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_record_stock_wastage(UUID, UUID, NUMERIC, TEXT, UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_reserve_inventory_for_order(UUID, UUID, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_commit_stock_consumption(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION fn_release_stock_reservation(UUID, UUID) TO authenticated, service_role;
