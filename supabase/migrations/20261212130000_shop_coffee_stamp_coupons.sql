-- Coffee Stamp coupons for Shop.
-- Earn one stamp per user per WIB day after payment confirmation (processing).

CREATE TABLE IF NOT EXISTS public.shop_coupon_accounts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  stamp_balance integer NOT NULL DEFAULT 0 CHECK (stamp_balance >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_coupon_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('earned', 'redeemed')),
  stamps integer NOT NULL CHECK (stamps <> 0),
  earning_date date,
  order_id uuid REFERENCES public.shop_orders(id) ON DELETE SET NULL,
  redemption_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shop_coupon_ledger_earned_shape CHECK (
    (entry_type = 'earned' AND stamps = 1 AND earning_date IS NOT NULL AND order_id IS NOT NULL)
    OR (entry_type = 'redeemed' AND stamps = -10 AND redemption_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS shop_coupon_one_earned_per_day_idx
  ON public.shop_coupon_ledger(user_id, entry_type, earning_date)
  WHERE entry_type = 'earned';
CREATE UNIQUE INDEX IF NOT EXISTS shop_coupon_one_order_idx
  ON public.shop_coupon_ledger(user_id, entry_type, order_id)
  WHERE entry_type = 'earned';
CREATE INDEX IF NOT EXISTS shop_coupon_ledger_user_created_idx
  ON public.shop_coupon_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.shop_coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  redemption_key text NOT NULL UNIQUE,
  stamps_spent integer NOT NULL DEFAULT 10 CHECK (stamps_spent = 10),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shop_coupon_ledger
  DROP CONSTRAINT IF EXISTS shop_coupon_ledger_redemption_fk;
ALTER TABLE public.shop_coupon_ledger
  ADD CONSTRAINT shop_coupon_ledger_redemption_fk
  FOREIGN KEY (redemption_id) REFERENCES public.shop_coupon_redemptions(id) ON DELETE SET NULL;

DROP TRIGGER IF EXISTS shop_coupon_accounts_updated_at ON public.shop_coupon_accounts;
CREATE TRIGGER shop_coupon_accounts_updated_at
BEFORE UPDATE ON public.shop_coupon_accounts
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

GRANT SELECT ON public.shop_coupon_accounts, public.shop_coupon_ledger, public.shop_coupon_redemptions TO authenticated;
GRANT ALL ON public.shop_coupon_accounts, public.shop_coupon_ledger, public.shop_coupon_redemptions TO service_role;

ALTER TABLE public.shop_coupon_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_coupon_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_coupon_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_coupon_accounts_owner_read ON public.shop_coupon_accounts;
CREATE POLICY shop_coupon_accounts_owner_read ON public.shop_coupon_accounts
FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS shop_coupon_ledger_owner_read ON public.shop_coupon_ledger;
CREATE POLICY shop_coupon_ledger_owner_read ON public.shop_coupon_ledger
FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS shop_coupon_redemptions_owner_read ON public.shop_coupon_redemptions;
CREATE POLICY shop_coupon_redemptions_owner_read ON public.shop_coupon_redemptions
FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.shop_is_coffee_product(_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_products p
    LEFT JOIN public.shop_product_categories c ON c.id = p.category_id
    WHERE p.id = _product_id
      AND lower(coalesce(c.slug, '') || ' ' || coalesce(c.name, '')) ~ '(^|[^a-z])(coffee|kopi)([^a-z]|$)'
  );
$$;

CREATE OR REPLACE FUNCTION public.shop_award_coupon_for_order(_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.shop_orders%ROWTYPE;
  v_date date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_inserted integer := 0;
BEGIN
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id;
  IF NOT FOUND OR v_order.status <> 'processing' THEN RETURN false; END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.shop_order_items i
    WHERE i.order_id = v_order.id
      AND i.original_price_snapshot >= 20000
      AND public.shop_is_coffee_product(i.product_id)
  ) THEN RETURN false; END IF;

  INSERT INTO public.shop_coupon_accounts(user_id, stamp_balance)
  VALUES (v_order.user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.shop_coupon_ledger(user_id, entry_type, stamps, earning_date, order_id, note)
  VALUES (v_order.user_id, 'earned', 1, v_date, v_order.id, 'Pembelian Coffee memenuhi syarat')
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 1 THEN
    UPDATE public.shop_coupon_accounts
    SET stamp_balance = stamp_balance + 1, updated_at = now()
    WHERE user_id = v_order.user_id;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.shop_get_coupon_summary()
RETURNS TABLE(stamp_balance integer, progress integer, stamps_remaining integer, can_redeem boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    coalesce(a.stamp_balance, 0),
    CASE WHEN coalesce(a.stamp_balance, 0) > 0 AND coalesce(a.stamp_balance, 0) % 10 = 0 THEN 10 ELSE coalesce(a.stamp_balance, 0) % 10 END,
    CASE WHEN coalesce(a.stamp_balance, 0) > 0 AND coalesce(a.stamp_balance, 0) % 10 = 0 THEN 0 ELSE 10 - (coalesce(a.stamp_balance, 0) % 10) END,
    coalesce(a.stamp_balance, 0) >= 10
  FROM (SELECT auth.uid() AS user_id) u
  LEFT JOIN public.shop_coupon_accounts a ON a.user_id = u.user_id;
$$;

CREATE OR REPLACE FUNCTION public.shop_redeem_coffee_coupon(_product_id uuid, _redemption_key text)
RETURNS TABLE(redemption_id uuid, product_name text, remaining_stamps integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_account public.shop_coupon_accounts%ROWTYPE;
  v_product public.shop_products%ROWTYPE;
  v_redemption public.shop_coupon_redemptions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Anda harus login untuk menukar kupon'; END IF;
  IF _redemption_key IS NULL OR length(trim(_redemption_key)) < 16 THEN RAISE EXCEPTION 'Kunci penukaran tidak valid'; END IF;

  SELECT * INTO v_redemption
  FROM public.shop_coupon_redemptions
  WHERE redemption_key = _redemption_key AND user_id = v_user_id;
  IF FOUND THEN
    RETURN QUERY SELECT v_redemption.id, v_redemption.product_name_snapshot,
      (SELECT stamp_balance FROM public.shop_coupon_accounts WHERE user_id = v_user_id);
    RETURN;
  END IF;

  SELECT * INTO v_account FROM public.shop_coupon_accounts WHERE user_id = v_user_id FOR UPDATE;
  IF NOT FOUND OR v_account.stamp_balance < 10 THEN RAISE EXCEPTION 'Kumpulkan 10 kupon terlebih dahulu'; END IF;

  SELECT * INTO v_product FROM public.shop_products WHERE id = _product_id FOR UPDATE;
  IF NOT FOUND OR NOT v_product.is_available OR v_product.stock < 1 THEN RAISE EXCEPTION 'Produk Coffee tidak tersedia'; END IF;
  IF NOT public.shop_is_coffee_product(v_product.id) THEN RAISE EXCEPTION 'Produk penukaran harus dari kategori Coffee'; END IF;

  UPDATE public.shop_products SET stock = stock - 1, updated_at = now() WHERE id = v_product.id;
  INSERT INTO public.shop_coupon_redemptions(user_id, product_id, product_name_snapshot, redemption_key)
  VALUES (v_user_id, v_product.id, v_product.name, _redemption_key)
  RETURNING * INTO v_redemption;
  INSERT INTO public.shop_coupon_ledger(user_id, entry_type, stamps, redemption_id, note)
  VALUES (v_user_id, 'redeemed', -10, v_redemption.id, 'Penukaran 10 kupon dengan kopi gratis');
  UPDATE public.shop_coupon_accounts
  SET stamp_balance = stamp_balance - 10, updated_at = now()
  WHERE user_id = v_user_id;

  RETURN QUERY SELECT v_redemption.id, v_redemption.product_name_snapshot,
    (SELECT stamp_balance FROM public.shop_coupon_accounts WHERE user_id = v_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.shop_is_coffee_product(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_award_coupon_for_order(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_get_coupon_summary() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_redeem_coffee_coupon(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_get_coupon_summary() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_redeem_coffee_coupon(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_award_coupon_for_order(uuid) TO service_role;

-- Award the stamp exactly when Cashier confirms payment by moving the order to processing.
CREATE OR REPLACE FUNCTION public.shop_update_order_status(_order_id uuid, _status text, _reason text DEFAULT NULL)
RETURNS public.shop_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.shop_orders%ROWTYPE;
BEGIN
  IF NOT public.shop_is_manager() THEN RAISE EXCEPTION 'Akses dashboard Shop tidak diizinkan'; END IF;
  IF _status NOT IN ('awaiting_payment', 'processing', 'ready_for_pickup', 'cancelled') THEN RAISE EXCEPTION 'Status pesanan tidak valid'; END IF;
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak ditemukan'; END IF;
  IF v_order.status = _status THEN RETURN v_order; END IF;
  IF v_order.status = 'cancelled' THEN RAISE EXCEPTION 'Pesanan yang dibatalkan tidak dapat diubah'; END IF;
  IF _status = 'processing' AND v_order.status <> 'awaiting_payment' THEN RAISE EXCEPTION 'Pesanan harus menunggu konfirmasi pembayaran'; END IF;
  IF _status = 'ready_for_pickup' AND v_order.status <> 'processing' THEN RAISE EXCEPTION 'Pesanan harus sedang diproses'; END IF;

  IF _status = 'cancelled' THEN
    UPDATE public.shop_products p SET stock = p.stock + item.quantity, updated_at = now()
    FROM public.shop_order_items item WHERE item.order_id = v_order.id AND item.product_id = p.id;
    UPDATE public.shop_orders SET status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(), cancellation_reason = NULLIF(btrim(_reason), ''), updated_at = now() WHERE id = v_order.id;
  ELSE
    UPDATE public.shop_orders SET status = _status, updated_at = now() WHERE id = v_order.id;
  END IF;

  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by, reason)
  VALUES (v_order.id, v_order.status, _status, auth.uid(), NULLIF(btrim(_reason), ''));
  IF _status = 'processing' THEN PERFORM public.shop_award_coupon_for_order(v_order.id); END IF;
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id;
  RETURN v_order;
END;
$$;

GRANT EXECUTE ON FUNCTION public.shop_update_order_status(uuid, text, text) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';
