-- Create a Shop order when a Coffee Stamp redemption is completed.
-- The order is free and starts in processing because payment is fulfilled by stamps.

ALTER TABLE public.shop_coupon_redemptions
  ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.shop_orders(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS shop_coupon_redemptions_order_idx
  ON public.shop_coupon_redemptions(order_id);

CREATE OR REPLACE FUNCTION public.shop_create_coupon_order(_redemption_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_redemption public.shop_coupon_redemptions%ROWTYPE;
  v_product public.shop_products%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_order_id uuid;
  v_order_code text;
  v_idempotency_key text;
BEGIN
  SELECT * INTO v_redemption
  FROM public.shop_coupon_redemptions
  WHERE id = _redemption_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Data penukaran kupon tidak ditemukan'; END IF;
  IF v_redemption.order_id IS NOT NULL THEN RETURN v_redemption.order_id; END IF;

  SELECT * INTO v_product
  FROM public.shop_products
  WHERE id = v_redemption.product_id;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_redemption.user_id;

  v_idempotency_key := 'coffee-coupon:' || v_redemption.redemption_key;
  v_order_code := 'TD-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-CP' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

  INSERT INTO public.shop_orders(
    order_code,
    user_id,
    customer_name_snapshot,
    customer_phone_snapshot,
    total_amount,
    status,
    idempotency_key
  )
  VALUES (
    v_order_code,
    v_redemption.user_id,
    coalesce(NULLIF(btrim(v_profile.full_name), ''), 'Pelanggan'),
    coalesce(NULLIF(btrim(v_profile.phone), ''), '-'),
    0,
    'processing',
    v_idempotency_key
  )
  ON CONFLICT (idempotency_key) DO UPDATE
    SET updated_at = public.shop_orders.updated_at
  RETURNING id INTO v_order_id;

  INSERT INTO public.shop_order_items(
    order_id,
    product_id,
    product_name_snapshot,
    product_image_snapshot,
    unit_price,
    original_price_snapshot,
    discount_type_snapshot,
    discount_value_snapshot,
    discount_amount_snapshot,
    final_price_snapshot,
    quantity,
    subtotal
  )
  VALUES (
    v_order_id,
    v_redemption.product_id,
    v_redemption.product_name_snapshot,
    v_product.image_url,
    0,
    coalesce(v_product.price, 0),
    coalesce(v_product.discount_type, 'none'),
    coalesce(v_product.discount_value, 0),
    coalesce(v_product.discount_amount, 0),
    0,
    1,
    0
  );

  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by, reason)
  VALUES (v_order_id, NULL, 'processing', v_redemption.user_id, 'Penukaran 10 Coffee Stamp - pesanan gratis');

  UPDATE public.shop_coupon_redemptions
  SET order_id = v_order_id
  WHERE id = v_redemption.id;

  RETURN v_order_id;
END;
$$;

-- Repair redemptions created by the previous implementation, which did not create orders.
DO $$
DECLARE
  v_redemption record;
BEGIN
  FOR v_redemption IN
    SELECT id FROM public.shop_coupon_redemptions WHERE order_id IS NULL
  LOOP
    PERFORM public.shop_create_coupon_order(v_redemption.id);
  END LOOP;
END;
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
  WHERE redemption_key = _redemption_key AND user_id = v_user_id
  FOR UPDATE;
  IF FOUND THEN
    PERFORM public.shop_create_coupon_order(v_redemption.id);
    RETURN QUERY SELECT v_redemption.id, v_redemption.product_name_snapshot,
      (SELECT stamp_balance FROM public.shop_coupon_accounts WHERE user_id = v_user_id);
    RETURN;
  END IF;

  SELECT * INTO v_account FROM public.shop_coupon_accounts WHERE user_id = v_user_id FOR UPDATE;
  IF NOT FOUND OR v_account.stamp_balance < 10 THEN RAISE EXCEPTION 'Kumpulkan 10 kupon terlebih dahulu'; END IF;

  SELECT * INTO v_product FROM public.shop_products WHERE id = _product_id FOR UPDATE;
  IF NOT FOUND OR NOT v_product.is_available OR v_product.stock < 1 THEN RAISE EXCEPTION 'Produk Coffee tidak tersedia'; END IF;
  IF NOT public.shop_is_coffee_product(v_product.id) THEN RAISE EXCEPTION 'Produk penukaran harus dari kategori Coffee'; END IF;

  INSERT INTO public.shop_coupon_redemptions(user_id, product_id, product_name_snapshot, redemption_key)
  VALUES (v_user_id, v_product.id, v_product.name, _redemption_key)
  ON CONFLICT (redemption_key) DO NOTHING
  RETURNING * INTO v_redemption;

  IF v_redemption.id IS NULL THEN
    SELECT * INTO v_redemption FROM public.shop_coupon_redemptions WHERE redemption_key = _redemption_key FOR UPDATE;
    PERFORM public.shop_create_coupon_order(v_redemption.id);
    RETURN QUERY SELECT v_redemption.id, v_redemption.product_name_snapshot,
      (SELECT stamp_balance FROM public.shop_coupon_accounts WHERE user_id = v_user_id);
    RETURN;
  END IF;

  UPDATE public.shop_products SET stock = stock - 1, updated_at = now() WHERE id = v_product.id;

  INSERT INTO public.shop_coupon_ledger(user_id, entry_type, stamps, redemption_id, note)
  VALUES (v_user_id, 'redeemed', -10, v_redemption.id, 'Penukaran 10 kupon dengan kopi gratis');
  UPDATE public.shop_coupon_accounts
  SET stamp_balance = stamp_balance - 10, updated_at = now()
  WHERE user_id = v_user_id;

  PERFORM public.shop_create_coupon_order(v_redemption.id);

  RETURN QUERY SELECT v_redemption.id, v_redemption.product_name_snapshot,
    (SELECT stamp_balance FROM public.shop_coupon_accounts WHERE user_id = v_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.shop_create_coupon_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_create_coupon_order(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.shop_redeem_coffee_coupon(uuid, text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
