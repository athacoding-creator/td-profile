-- Product discounts with immutable order price snapshots.

ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS discount_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'percentage',
  ADD COLUMN IF NOT EXISTS discount_value numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS final_price numeric(14,2) NOT NULL DEFAULT 0;

ALTER TABLE public.shop_order_items
  ADD COLUMN IF NOT EXISTS original_price_snapshot numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_type_snapshot text,
  ADD COLUMN IF NOT EXISTS discount_value_snapshot numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount_snapshot numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS final_price_snapshot numeric(14,2) NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.shop_calculate_discount_amount(
  _price numeric,
  _enabled boolean,
  _type text,
  _value numeric
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT LEAST(
    GREATEST(COALESCE(_price, 0), 0),
    GREATEST(
      CASE
        WHEN NOT COALESCE(_enabled, false) THEN 0
        WHEN _type = 'percentage' THEN COALESCE(_price, 0) * LEAST(GREATEST(COALESCE(_value, 0), 0), 100) / 100
        ELSE LEAST(GREATEST(COALESCE(_value, 0), 0), GREATEST(COALESCE(_price, 0), 0))
      END,
      0
    )
  )::numeric(14,2);
$$;

CREATE OR REPLACE FUNCTION public.shop_set_product_discount_prices()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.discount_value := round(GREATEST(COALESCE(NEW.discount_value, 0), 0), 2);
  IF NEW.discount_type NOT IN ('percentage', 'fixed') THEN
    NEW.discount_type := 'percentage';
  END IF;
  NEW.discount_amount := public.shop_calculate_discount_amount(NEW.price, NEW.discount_enabled, NEW.discount_type, NEW.discount_value);
  NEW.final_price := round(GREATEST(NEW.price - NEW.discount_amount, 0), 2);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shop_products_discount_prices ON public.shop_products;
CREATE TRIGGER shop_products_discount_prices
BEFORE INSERT OR UPDATE OF price, discount_enabled, discount_type, discount_value
ON public.shop_products
FOR EACH ROW EXECUTE FUNCTION public.shop_set_product_discount_prices();

UPDATE public.shop_products
SET discount_enabled = COALESCE(discount_enabled, false),
    discount_type = CASE WHEN discount_type IN ('percentage', 'fixed') THEN discount_type ELSE 'percentage' END,
    discount_value = GREATEST(COALESCE(discount_value, 0), 0);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_discount_type_check') THEN
    ALTER TABLE public.shop_products ADD CONSTRAINT shop_products_discount_type_check CHECK (discount_type IN ('percentage', 'fixed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_discount_value_check') THEN
    ALTER TABLE public.shop_products ADD CONSTRAINT shop_products_discount_value_check CHECK (discount_value >= 0 AND (discount_type <> 'percentage' OR discount_value <= 100));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_final_price_check') THEN
    ALTER TABLE public.shop_products ADD CONSTRAINT shop_products_final_price_check CHECK (final_price >= 0 AND final_price <= price);
  END IF;
END $$;

UPDATE public.shop_products
SET updated_at = now();

-- Replace checkout so the server uses the authoritative final price and snapshots every discount field.
CREATE OR REPLACE FUNCTION public.shop_create_order(_items jsonb, _idempotency_key text)
RETURNS TABLE(order_id uuid, order_code text, total_amount numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_name text;
  v_phone text;
  v_order_id uuid;
  v_order_code text;
  v_total numeric := 0;
  v_lines jsonb := '[]'::jsonb;
  v_product public.shop_products%ROWTYPE;
  v_item record;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Anda harus login untuk checkout'; END IF;
  IF _idempotency_key IS NULL OR length(trim(_idempotency_key)) < 16 THEN RAISE EXCEPTION 'Kunci checkout tidak valid'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Keranjang masih kosong'; END IF;

  SELECT full_name, phone INTO v_name, v_phone FROM public.profiles WHERE id = v_user_id;
  IF v_name IS NULL OR btrim(v_name) = '' OR v_phone IS NULL OR btrim(v_phone) = '' THEN
    RAISE EXCEPTION 'Lengkapi nama dan nomor WhatsApp di profil sebelum checkout';
  END IF;

  SELECT o.id, o.order_code, o.total_amount INTO order_id, order_code, total_amount
  FROM public.shop_orders AS o
  WHERE o.idempotency_key = _idempotency_key AND o.user_id = v_user_id;
  IF FOUND THEN RETURN NEXT; RETURN; END IF;

  FOR v_item IN
    SELECT (value->>'product_id')::uuid AS product_id,
           sum((value->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(_items) AS item(value)
    GROUP BY (value->>'product_id')::uuid
  LOOP
    IF v_item.quantity IS NULL OR v_item.quantity < 1 OR v_item.quantity > 99 THEN
      RAISE EXCEPTION 'Jumlah produk tidak valid';
    END IF;
    SELECT * INTO v_product FROM public.shop_products WHERE id = v_item.product_id FOR UPDATE;
    IF NOT FOUND OR NOT v_product.is_available THEN RAISE EXCEPTION 'Produk tidak tersedia'; END IF;
    IF v_product.stock < v_item.quantity THEN RAISE EXCEPTION 'Stok produk % tidak mencukupi', v_product.name; END IF;

    v_total := v_total + (v_product.final_price * v_item.quantity);
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'image_url', v_product.image_url,
      'original_price', v_product.price,
      'discount_type', v_product.discount_type,
      'discount_value', v_product.discount_value,
      'discount_amount', v_product.discount_amount,
      'final_price', v_product.final_price,
      'quantity', v_item.quantity,
      'subtotal', v_product.final_price * v_item.quantity
    ));
    UPDATE public.shop_products SET stock = stock - v_item.quantity, updated_at = now() WHERE id = v_product.id;
  END LOOP;

  v_order_code := 'TD-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  INSERT INTO public.shop_orders(order_code, user_id, customer_name_snapshot, customer_phone_snapshot, total_amount, idempotency_key)
  VALUES (v_order_code, v_user_id, v_name, v_phone, v_total, _idempotency_key)
  RETURNING id INTO v_order_id;

  INSERT INTO public.shop_order_items(
    order_id, product_id, product_name_snapshot, product_image_snapshot, unit_price,
    original_price_snapshot, discount_type_snapshot, discount_value_snapshot,
    discount_amount_snapshot, final_price_snapshot, quantity, subtotal
  )
  SELECT v_order_id,
         (line->>'product_id')::uuid,
         line->>'name',
         line->>'image_url',
         (line->>'final_price')::numeric,
         (line->>'original_price')::numeric,
         line->>'discount_type',
         (line->>'discount_value')::numeric,
         (line->>'discount_amount')::numeric,
         (line->>'final_price')::numeric,
         (line->>'quantity')::integer,
         (line->>'subtotal')::numeric
  FROM jsonb_array_elements(v_lines) AS item(line);

  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by)
  VALUES (v_order_id, NULL, 'awaiting_payment', v_user_id);

  RETURN QUERY SELECT v_order_id, v_order_code, v_total;
END;
$$;

NOTIFY pgrst, 'reload schema';
