-- Shop ordering system for Teras Dakwah.
-- Four and only four order statuses are supported:
-- awaiting_payment, processing, ready_for_pickup, cancelled.

CREATE TABLE IF NOT EXISTS public.shop_product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.shop_product_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  image_url text,
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  method_type text NOT NULL DEFAULT 'bank' CHECK (method_type IN ('bank', 'qris', 'other')),
  account_name text,
  account_number text,
  qr_url text,
  instructions text,
  whatsapp_number text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_settings (
  key text PRIMARY KEY,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name_snapshot text NOT NULL,
  customer_phone_snapshot text NOT NULL,
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  status text NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'processing', 'ready_for_pickup', 'cancelled')),
  idempotency_key text NOT NULL UNIQUE,
  payment_proof_path text,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  product_image_snapshot text,
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  from_status text CHECK (from_status IS NULL OR from_status IN ('awaiting_payment', 'processing', 'ready_for_pickup', 'cancelled')),
  to_status text NOT NULL CHECK (to_status IN ('awaiting_payment', 'processing', 'ready_for_pickup', 'cancelled')),
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shop_products_category_idx ON public.shop_products(category_id);
CREATE INDEX IF NOT EXISTS shop_orders_user_created_idx ON public.shop_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS shop_orders_status_created_idx ON public.shop_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS shop_order_items_order_idx ON public.shop_order_items(order_id);
CREATE INDEX IF NOT EXISTS shop_order_history_order_idx ON public.shop_order_status_history(order_id, created_at DESC);

CREATE INDEX IF NOT EXISTS shop_products_available_idx ON public.shop_products(is_available, created_at DESC);

INSERT INTO public.shop_settings(key, value)
VALUES
  ('cashier_whatsapp', ''),
  ('shop_name', 'Teras Dakwah'),
  ('shop_pickup_instructions', 'Silakan ambil pesanan setelah status berubah menjadi Siap Diambil.')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.shop_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shop_categories_updated_at ON public.shop_product_categories;
CREATE TRIGGER shop_categories_updated_at BEFORE UPDATE ON public.shop_product_categories
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

DROP TRIGGER IF EXISTS shop_products_updated_at ON public.shop_products;
CREATE TRIGGER shop_products_updated_at BEFORE UPDATE ON public.shop_products
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

DROP TRIGGER IF EXISTS shop_payment_methods_updated_at ON public.shop_payment_methods;
CREATE TRIGGER shop_payment_methods_updated_at BEFORE UPDATE ON public.shop_payment_methods
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

DROP TRIGGER IF EXISTS shop_settings_updated_at ON public.shop_settings;
CREATE TRIGGER shop_settings_updated_at BEFORE UPDATE ON public.shop_settings
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

DROP TRIGGER IF EXISTS shop_orders_updated_at ON public.shop_orders;
CREATE TRIGGER shop_orders_updated_at BEFORE UPDATE ON public.shop_orders
FOR EACH ROW EXECUTE FUNCTION public.shop_set_updated_at();

CREATE OR REPLACE FUNCTION public.shop_is_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role::text IN ('admin', 'cashier')
  );
$$;

CREATE OR REPLACE FUNCTION public.shop_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role::text = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.shop_is_manager() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_is_manager() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_is_admin() TO authenticated, service_role;

-- Public catalog and active payment instructions are readable. Mutations are admin-only.
GRANT SELECT ON public.shop_product_categories, public.shop_products, public.shop_payment_methods, public.shop_settings TO anon, authenticated;
GRANT SELECT ON public.shop_orders, public.shop_order_items, public.shop_order_status_history TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_product_categories, public.shop_products, public.shop_payment_methods, public.shop_settings TO authenticated;
GRANT ALL ON public.shop_product_categories, public.shop_products, public.shop_payment_methods, public.shop_settings, public.shop_orders, public.shop_order_items, public.shop_order_status_history TO service_role;

ALTER TABLE public.shop_product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_order_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_categories_public_read ON public.shop_product_categories;
CREATE POLICY shop_categories_public_read ON public.shop_product_categories
FOR SELECT TO anon, authenticated USING (is_active OR public.shop_is_admin());
DROP POLICY IF EXISTS shop_categories_admin_all ON public.shop_product_categories;
CREATE POLICY shop_categories_admin_all ON public.shop_product_categories
FOR ALL TO authenticated USING (public.shop_is_admin()) WITH CHECK (public.shop_is_admin());

DROP POLICY IF EXISTS shop_products_public_read ON public.shop_products;
CREATE POLICY shop_products_public_read ON public.shop_products
FOR SELECT TO anon, authenticated USING (is_available OR public.shop_is_admin());
DROP POLICY IF EXISTS shop_products_admin_all ON public.shop_products;
CREATE POLICY shop_products_admin_all ON public.shop_products
FOR ALL TO authenticated USING (public.shop_is_admin()) WITH CHECK (public.shop_is_admin());

DROP POLICY IF EXISTS shop_payment_methods_public_read ON public.shop_payment_methods;
CREATE POLICY shop_payment_methods_public_read ON public.shop_payment_methods
FOR SELECT TO anon, authenticated USING (is_active OR public.shop_is_admin());
DROP POLICY IF EXISTS shop_payment_methods_admin_all ON public.shop_payment_methods;
CREATE POLICY shop_payment_methods_admin_all ON public.shop_payment_methods
FOR ALL TO authenticated USING (public.shop_is_admin()) WITH CHECK (public.shop_is_admin());

DROP POLICY IF EXISTS shop_settings_public_read ON public.shop_settings;
CREATE POLICY shop_settings_public_read ON public.shop_settings
FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS shop_settings_admin_all ON public.shop_settings;
CREATE POLICY shop_settings_admin_all ON public.shop_settings
FOR ALL TO authenticated USING (public.shop_is_admin()) WITH CHECK (public.shop_is_admin());

DROP POLICY IF EXISTS shop_orders_owner_or_manager_read ON public.shop_orders;
CREATE POLICY shop_orders_owner_or_manager_read ON public.shop_orders
FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.shop_is_manager());
DROP POLICY IF EXISTS shop_items_owner_or_manager_read ON public.shop_order_items;
CREATE POLICY shop_items_owner_or_manager_read ON public.shop_order_items
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.shop_orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.shop_is_manager()))
);
DROP POLICY IF EXISTS shop_history_owner_or_manager_read ON public.shop_order_status_history;
CREATE POLICY shop_history_owner_or_manager_read ON public.shop_order_status_history
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.shop_orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.shop_is_manager()))
);

-- Private proof storage: users can upload/read only their own files; managers can read/delete any proof.
INSERT INTO storage.buckets (id, name, public)
VALUES ('shop_payment_proofs', 'shop_payment_proofs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('shop-products', 'shop-products', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS shop_products_images_select ON storage.objects;
CREATE POLICY shop_products_images_select ON storage.objects
FOR SELECT TO anon, authenticated USING (bucket_id = 'shop-products');
DROP POLICY IF EXISTS shop_products_images_insert ON storage.objects;
CREATE POLICY shop_products_images_insert ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'shop-products' AND public.shop_is_admin());
DROP POLICY IF EXISTS shop_products_images_update ON storage.objects;
CREATE POLICY shop_products_images_update ON storage.objects
FOR UPDATE TO authenticated USING (bucket_id = 'shop-products' AND public.shop_is_admin()) WITH CHECK (bucket_id = 'shop-products' AND public.shop_is_admin());
DROP POLICY IF EXISTS shop_products_images_delete ON storage.objects;
CREATE POLICY shop_products_images_delete ON storage.objects
FOR DELETE TO authenticated USING (bucket_id = 'shop-products' AND public.shop_is_admin());

DROP POLICY IF EXISTS shop_payment_proofs_insert ON storage.objects;
CREATE POLICY shop_payment_proofs_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'shop_payment_proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS shop_payment_proofs_select ON storage.objects;
CREATE POLICY shop_payment_proofs_select ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'shop_payment_proofs'
  AND ((storage.foldername(name))[1] = auth.uid()::text OR public.shop_is_manager())
);
DROP POLICY IF EXISTS shop_payment_proofs_update ON storage.objects;
CREATE POLICY shop_payment_proofs_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'shop_payment_proofs' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'shop_payment_proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS shop_payment_proofs_delete ON storage.objects;
CREATE POLICY shop_payment_proofs_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'shop_payment_proofs' AND public.shop_is_manager());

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

    v_total := v_total + (v_product.price * v_item.quantity);
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'image_url', v_product.image_url,
      'price', v_product.price,
      'quantity', v_item.quantity,
      'subtotal', v_product.price * v_item.quantity
    ));
    UPDATE public.shop_products SET stock = stock - v_item.quantity, updated_at = now() WHERE id = v_product.id;
  END LOOP;

  v_order_code := 'TD-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  INSERT INTO public.shop_orders(order_code, user_id, customer_name_snapshot, customer_phone_snapshot, total_amount, idempotency_key)
  VALUES (v_order_code, v_user_id, v_name, v_phone, v_total, _idempotency_key)
  RETURNING id INTO v_order_id;

  INSERT INTO public.shop_order_items(order_id, product_id, product_name_snapshot, product_image_snapshot, unit_price, quantity, subtotal)
  SELECT v_order_id,
         (line->>'product_id')::uuid,
         line->>'name',
         line->>'image_url',
         (line->>'price')::numeric,
         (line->>'quantity')::integer,
         (line->>'subtotal')::numeric
  FROM jsonb_array_elements(v_lines) AS item(line);

  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by)
  VALUES (v_order_id, NULL, 'awaiting_payment', v_user_id);

  RETURN QUERY SELECT v_order_id, v_order_code, v_total;
END;
$$;

CREATE OR REPLACE FUNCTION public.shop_attach_payment_proof(_order_id uuid, _path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Anda harus login'; END IF;
  IF _path IS NULL OR _path NOT LIKE auth.uid()::text || '/%' THEN RAISE EXCEPTION 'Lokasi bukti pembayaran tidak valid'; END IF;
  UPDATE public.shop_orders SET payment_proof_path = _path, updated_at = now()
  WHERE id = _order_id AND user_id = auth.uid() AND status = 'awaiting_payment';
  IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak dapat diperbarui'; END IF;
END;
$$;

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
    FROM public.shop_order_items item
    WHERE item.order_id = v_order.id AND item.product_id = p.id;
    UPDATE public.shop_orders SET status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(), cancellation_reason = NULLIF(btrim(_reason), ''), updated_at = now()
    WHERE id = v_order.id;
  ELSE
    UPDATE public.shop_orders SET status = _status, updated_at = now() WHERE id = v_order.id;
  END IF;

  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by, reason)
  VALUES (v_order.id, v_order.status, _status, auth.uid(), NULLIF(btrim(_reason), ''));
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id;
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.shop_cancel_order(_order_id uuid, _reason text DEFAULT NULL)
RETURNS public.shop_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.shop_orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Anda harus login'; END IF;
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak ditemukan'; END IF;
  IF v_order.status <> 'awaiting_payment' THEN RAISE EXCEPTION 'Pesanan hanya dapat dibatalkan sebelum diproses'; END IF;

  UPDATE public.shop_products p SET stock = p.stock + item.quantity, updated_at = now()
  FROM public.shop_order_items item
  WHERE item.order_id = v_order.id AND item.product_id = p.id;
  UPDATE public.shop_orders SET status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(), cancellation_reason = NULLIF(btrim(_reason), ''), updated_at = now()
  WHERE id = v_order.id;
  INSERT INTO public.shop_order_status_history(order_id, from_status, to_status, changed_by, reason)
  VALUES (v_order.id, v_order.status, 'cancelled', auth.uid(), NULLIF(btrim(_reason), ''));
  SELECT * INTO v_order FROM public.shop_orders WHERE id = _order_id;
  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.shop_create_order(jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_attach_payment_proof(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_update_order_status(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shop_cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_create_order(jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_attach_payment_proof(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_update_order_status(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shop_cancel_order(uuid, text) TO authenticated, service_role;

ALTER TABLE public.shop_product_categories REPLICA IDENTITY FULL;
ALTER TABLE public.shop_products REPLICA IDENTITY FULL;
ALTER TABLE public.shop_orders REPLICA IDENTITY FULL;
ALTER TABLE public.shop_order_items REPLICA IDENTITY FULL;
ALTER TABLE public.shop_order_status_history REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_products') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_products;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_orders') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_orders;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_order_status_history') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_order_status_history;
  END IF;
END $$;

-- Ensure PostgREST immediately exposes the newly created Shop tables and RPCs.
NOTIFY pgrst, 'reload schema';
