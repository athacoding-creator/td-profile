CREATE OR REPLACE FUNCTION private.staff_clear_payment_proof(_registration_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses pembayaran tidak diizinkan';
  END IF;

  UPDATE public.registrations r
  SET payment_proof_url = NULL
  FROM public.events e
  WHERE r.id = _registration_id
    AND e.id = r.event_id
    AND e.registration_type = 'paid'
    AND r.payment_status IN ('approved', 'rejected');
END;
$$;

REVOKE EXECUTE ON FUNCTION private.staff_clear_payment_proof(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_clear_payment_proof(uuid) TO authenticated, service_role;