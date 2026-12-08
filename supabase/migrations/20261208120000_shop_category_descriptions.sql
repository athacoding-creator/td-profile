-- Allow Admin/Cashier to manage the short description shown under each Shop category.

ALTER TABLE public.shop_product_categories
  ADD COLUMN IF NOT EXISTS description text;

NOTIFY pgrst, 'reload schema';
***
