-- Shop catalog sections: featured fallback and transaction-based popular products.

ALTER TABLE public.shop_products
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.shop_get_popular_product_ids(_limit integer DEFAULT 12)
RETURNS TABLE(product_id uuid, sold_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT oi.product_id, sum(oi.quantity)::bigint AS sold_count
  FROM public.shop_order_items AS oi
  INNER JOIN public.shop_orders AS o ON o.id = oi.order_id
  WHERE oi.product_id IS NOT NULL
    AND o.status <> 'cancelled'
  GROUP BY oi.product_id
  ORDER BY sold_count DESC, oi.product_id
  LIMIT LEAST(GREATEST(COALESCE(_limit, 12), 1), 50);
$$;

REVOKE ALL ON FUNCTION public.shop_get_popular_product_ids(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shop_get_popular_product_ids(integer) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
