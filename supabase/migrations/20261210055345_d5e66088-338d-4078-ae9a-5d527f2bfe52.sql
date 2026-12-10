DROP POLICY IF EXISTS "shop_settings_public_read" ON public.shop_settings;
CREATE POLICY "shop_settings_public_read"
ON public.shop_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY[
  'cashier_whatsapp',
  'shop_message_cancelled',
  'shop_message_payment',
  'shop_message_ready',
  'shop_name',
  'shop_pickup_instructions'
]::text[]));

DROP POLICY IF EXISTS "Public can view donation settings" ON public.donation_settings;
CREATE POLICY "Public can view donation settings"
ON public.donation_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY[
  'admin_wa_number',
  'wa_verification_template'
]::text[]));

REVOKE SELECT ON TABLE public.programs FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, code, name, description, gender_restriction, created_at, updated_at, category)
ON TABLE public.programs TO anon, authenticated;

DROP POLICY IF EXISTS "payment_proofs_authenticated_upload" ON storage.objects;
CREATE POLICY "payment_proofs_authenticated_upload"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'payment_proofs'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);