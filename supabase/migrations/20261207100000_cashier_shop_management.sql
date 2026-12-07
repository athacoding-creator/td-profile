-- Allow Cashier to manage every Shop feature while keeping other admin modules restricted.

DROP POLICY IF EXISTS shop_categories_admin_all ON public.shop_product_categories;
CREATE POLICY shop_categories_manager_all ON public.shop_product_categories
FOR ALL TO authenticated
USING (public.shop_is_manager())
WITH CHECK (public.shop_is_manager());

DROP POLICY IF EXISTS shop_products_admin_all ON public.shop_products;
CREATE POLICY shop_products_manager_all ON public.shop_products
FOR ALL TO authenticated
USING (public.shop_is_manager())
WITH CHECK (public.shop_is_manager());

DROP POLICY IF EXISTS shop_payment_methods_admin_all ON public.shop_payment_methods;
CREATE POLICY shop_payment_methods_manager_all ON public.shop_payment_methods
FOR ALL TO authenticated
USING (public.shop_is_manager())
WITH CHECK (public.shop_is_manager());

DROP POLICY IF EXISTS shop_settings_admin_all ON public.shop_settings;
CREATE POLICY shop_settings_manager_all ON public.shop_settings
FOR ALL TO authenticated
USING (public.shop_is_manager())
WITH CHECK (public.shop_is_manager());

DROP POLICY IF EXISTS shop_products_images_insert ON storage.objects;
CREATE POLICY shop_products_images_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'shop-products' AND public.shop_is_manager());

DROP POLICY IF EXISTS shop_products_images_update ON storage.objects;
CREATE POLICY shop_products_images_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'shop-products' AND public.shop_is_manager())
WITH CHECK (bucket_id = 'shop-products' AND public.shop_is_manager());

DROP POLICY IF EXISTS shop_products_images_delete ON storage.objects;
CREATE POLICY shop_products_images_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'shop-products' AND public.shop_is_manager());
