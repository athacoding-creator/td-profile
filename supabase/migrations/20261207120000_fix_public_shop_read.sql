-- Public catalog read fix.
-- Anonymous users may read active catalog rows without executing manager-only helpers.

DROP POLICY IF EXISTS shop_categories_public_read ON public.shop_product_categories;
CREATE POLICY shop_categories_anon_read ON public.shop_product_categories
FOR SELECT TO anon
USING (is_active);

CREATE POLICY shop_categories_authenticated_read ON public.shop_product_categories
FOR SELECT TO authenticated
USING (is_active OR public.shop_is_manager());

DROP POLICY IF EXISTS shop_products_public_read ON public.shop_products;
CREATE POLICY shop_products_anon_read ON public.shop_products
FOR SELECT TO anon
USING (is_available);

CREATE POLICY shop_products_authenticated_read ON public.shop_products
FOR SELECT TO authenticated
USING (is_available OR public.shop_is_manager());

DROP POLICY IF EXISTS shop_payment_methods_public_read ON public.shop_payment_methods;
CREATE POLICY shop_payment_methods_anon_read ON public.shop_payment_methods
FOR SELECT TO anon
USING (is_active);

CREATE POLICY shop_payment_methods_authenticated_read ON public.shop_payment_methods
FOR SELECT TO authenticated
USING (is_active OR public.shop_is_manager());

-- Settings are already public-read, but reload PostgREST after policy changes.
NOTIFY pgrst, 'reload schema';
