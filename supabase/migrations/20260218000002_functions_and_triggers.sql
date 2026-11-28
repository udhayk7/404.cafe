-- ============================================================================
-- 404.cafe — Database Functions, Triggers, and Stored Procedures (RPCs)
-- Migration: 20260218000002_functions_and_triggers.sql
-- Description: Automated timestamp triggers, daily token generator, and inventory RPCs
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. AUTOMATED UPDATED_AT TIMESTAMP TRIGGER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Apply set_updated_at triggers across all mutable tables
DROP TRIGGER IF EXISTS trg_outlets_updated_at ON outlets;
CREATE TRIGGER trg_outlets_updated_at
    BEFORE UPDATE ON outlets
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON categories;
CREATE TRIGGER trg_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_product_variants_updated_at ON product_variants;
CREATE TRIGGER trg_product_variants_updated_at
    BEFORE UPDATE ON product_variants
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_customisation_groups_updated_at ON customisation_groups;
CREATE TRIGGER trg_customisation_groups_updated_at
    BEFORE UPDATE ON customisation_groups
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_customisation_options_updated_at ON customisation_options;
CREATE TRIGGER trg_customisation_options_updated_at
    BEFORE UPDATE ON customisation_options
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_ingredients_updated_at ON ingredients;
CREATE TRIGGER trg_ingredients_updated_at
    BEFORE UPDATE ON ingredients
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_recipes_updated_at ON recipes;
CREATE TRIGGER trg_recipes_updated_at
    BEFORE UPDATE ON recipes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_daily_inventory_updated_at ON daily_inventory;
CREATE TRIGGER trg_daily_inventory_updated_at
    BEFORE UPDATE ON daily_inventory
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_refunds_updated_at ON refunds;
CREATE TRIGGER trg_refunds_updated_at
    BEFORE UPDATE ON refunds
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON expenses;
CREATE TRIGGER trg_expenses_updated_at
    BEFORE UPDATE ON expenses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_store_settings_updated_at ON store_settings;
CREATE TRIGGER trg_store_settings_updated_at
    BEFORE UPDATE ON store_settings
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. AUTHENTICATION & BUSINESS SECURITY TRIGGERS
-- ----------------------------------------------------------------------------

-- Automatically creates a user_profiles entry when a new auth.users account is created.
-- Guardrail: Public registration / raw_user_meta_data can NEVER self-assign staff roles.
-- Only trusted backend provisioning via raw_app_meta_data can assign a privileged role.
CREATE OR REPLACE FUNCTION fn_handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_default_outlet_id UUID;
    v_role user_role := 'customer';
BEGIN
    SELECT id INTO v_default_outlet_id FROM outlets LIMIT 1;

    IF NEW.raw_app_meta_data->>'role' IS NOT NULL THEN
        BEGIN
            v_role := (NEW.raw_app_meta_data->>'role')::user_role;
        EXCEPTION WHEN OTHERS THEN
            v_role := 'customer';
        END;
    ELSE
        v_role := 'customer';
    END IF;

    INSERT INTO public.user_profiles (
        id,
        outlet_id,
        role,
        full_name,
        phone_number
    ) VALUES (
        NEW.id,
        COALESCE((NEW.raw_app_meta_data->>'outlet_id')::UUID, v_default_outlet_id),
        v_role,
        COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1), 'Customer'),
        NEW.raw_user_meta_data->>'phone_number'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION fn_handle_new_user();

-- Trigger to prevent self-role and outlet escalation on user_profiles
CREATE OR REPLACE FUNCTION fn_prevent_role_escalation()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    IF (OLD.role IS DISTINCT FROM NEW.role) OR (OLD.outlet_id IS DISTINCT FROM NEW.outlet_id) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only an owner can modify user roles or outlet assignments.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON user_profiles;
CREATE TRIGGER trg_prevent_role_escalation
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_role_escalation();

-- Trigger to enforce that only an owner can modify variant prices (Managers: prices read-only)
CREATE OR REPLACE FUNCTION fn_protect_variant_price()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    IF (OLD.price IS DISTINCT FROM NEW.price) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only the cafe owner can modify product prices.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_protect_variant_price ON product_variants;
CREATE TRIGGER trg_protect_variant_price
    BEFORE UPDATE ON product_variants
    FOR EACH ROW EXECUTE FUNCTION fn_protect_variant_price();

-- Trigger to enforce that only an owner can modify taxes, packaging fees, or store identity
CREATE OR REPLACE FUNCTION fn_protect_store_settings()
RETURNS TRIGGER AS $$
DECLARE
    v_caller_role user_role;
BEGIN
    IF (OLD.is_tax_enabled IS DISTINCT FROM NEW.is_tax_enabled)
       OR (OLD.tax_percentage IS DISTINCT FROM NEW.tax_percentage)
       OR (OLD.is_packaging_fee_enabled IS DISTINCT FROM NEW.is_packaging_fee_enabled)
       OR (OLD.packaging_fee_amount IS DISTINCT FROM NEW.packaging_fee_amount)
       OR (OLD.minimum_order_value IS DISTINCT FROM NEW.minimum_order_value)
       OR (OLD.store_name IS DISTINCT FROM NEW.store_name) THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.user_profiles WHERE id = auth.uid();
            IF v_caller_role IS NULL OR v_caller_role != 'owner' THEN
                RAISE EXCEPTION 'Unauthorized: only the cafe owner can modify financial store settings, taxes, or packaging fees.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_protect_store_settings ON store_settings;
CREATE TRIGGER trg_protect_store_settings
    BEFORE UPDATE ON store_settings
    FOR EACH ROW EXECUTE FUNCTION fn_protect_store_settings();

-- ----------------------------------------------------------------------------
-- 3. DAILY SEQUENTIAL ORDER TOKEN GENERATOR (CONCURRENCY-SAFE & RESETTING)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_generate_daily_order_token(p_outlet_id UUID)
RETURNS VARCHAR AS $$
DECLARE
    v_next_num INT;
    v_prefix_idx INT;
    v_prefix VARCHAR(4);
    v_num_part INT;
    v_result_token VARCHAR(20);
BEGIN
    IF (auth.uid() IS NOT NULL AND NOT is_staff()) OR (auth.uid() IS NULL AND current_user = 'anon') THEN
        RAISE EXCEPTION 'Unauthorized: only cafe staff or trusted server processes can execute this procedure.';
    END IF;

    -- Atomic increment on order_token_sequences row using row-lock
    INSERT INTO order_token_sequences (outlet_id, operating_date, current_number)
    VALUES (p_outlet_id, CURRENT_DATE, 1)
    ON CONFLICT (outlet_id, operating_date)
    DO UPDATE SET 
        current_number = order_token_sequences.current_number + 1,
        updated_at = NOW()
    RETURNING current_number INTO v_next_num;

    -- Token formatting:
    -- Orders 1 to 99: #A-01 through #A-99
    -- Orders 100 to 198: #B-01 through #B-99
    v_prefix_idx := (v_next_num - 1) / 99;
    v_num_part := ((v_next_num - 1) % 99) + 1;

    IF v_prefix_idx < 26 THEN
        v_prefix := CHR(65 + v_prefix_idx);
    ELSE
        v_prefix := CHR(65 + (v_prefix_idx / 26) - 1) || CHR(65 + (v_prefix_idx % 26));
    END IF;

    v_result_token := '#' || v_prefix || '-' || LPAD(v_num_part::TEXT, 2, '0');
    RETURN v_result_token;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 4. ATOMIC INVENTORY RESERVATION (DEADLOCK-SAFE & IDEMPOTENT RPC)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_reserve_inventory_for_order(
    p_outlet_id UUID,
    p_order_id UUID,
    p_items JSONB -- Array of { variant_id: UUID, quantity: INT }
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

    -- 2. Ensure daily inventory rows exist for today for all outlet ingredients
    INSERT INTO daily_inventory (outlet_id, ingredient_id, operating_date, opening_stock)
    SELECT p_outlet_id, id, CURRENT_DATE, 0.00
    FROM ingredients
    WHERE outlet_id = p_outlet_id AND is_active = TRUE
    ON CONFLICT (outlet_id, ingredient_id, operating_date) DO NOTHING;

    -- 3. Aggregate total required quantity per ingredient and iterate in strict ingredient_id order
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
        -- Row-level lock on current day's inventory record
        PERFORM 1 FROM daily_inventory
        WHERE outlet_id = p_outlet_id
          AND ingredient_id = v_rec.ingredient_id
          AND operating_date = CURRENT_DATE
        FOR UPDATE;

        -- Check available unreserved stock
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

-- ----------------------------------------------------------------------------
-- 5. STOCK COMMITMENT (CONFIRMED PAID ORDER — IDEMPOTENT)
-- ----------------------------------------------------------------------------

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

-- ----------------------------------------------------------------------------
-- 6. STOCK RELEASE (CANCELLED / EXPIRED ORDER — IDEMPOTENT)
-- ----------------------------------------------------------------------------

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
-- 7. SECURE ORDER TRACKING RPC (PROTECTING CUSTOMER PRIVACY)
-- ----------------------------------------------------------------------------

-- Returns sanitized order tracking status using the unguessable tracking_token.
-- Excludes private customer phone numbers, addresses, and internal gateway secrets.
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
        'order_token', o.order_token,
        'order_type', o.order_type,
        'status', o.status,
        'customer_name', o.customer_name,
        'estimated_prep_time_minutes', o.estimated_prep_time_minutes,
        'estimated_ready_at', o.estimated_ready_at,
        'subtotal', o.subtotal,
        'tax_amount', o.tax_amount,
        'packaging_fee', o.packaging_fee,
        'total_amount', o.total_amount,
        'created_at', o.created_at,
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
