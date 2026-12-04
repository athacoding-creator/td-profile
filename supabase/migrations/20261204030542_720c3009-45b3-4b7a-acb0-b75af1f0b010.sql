DROP FUNCTION IF EXISTS public.staff_get_payment_queue();
DROP FUNCTION IF EXISTS private.staff_payment_queue();

CREATE FUNCTION private.staff_payment_queue()
RETURNS TABLE (
  id uuid,
  created_at timestamptz,
  event_id uuid,
  user_id uuid,
  payment_status text,
  payment_proof_url text,
  amount_paid numeric,
  paid_at timestamptz,
  "position" text,
  guest_name text,
  profile_full_name text,
  profile_phone text,
  event_title text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses pembayaran tidak diizinkan';
  END IF;

  RETURN QUERY
  SELECT r.id, r.created_at, r.event_id, r.user_id, r.payment_status,
    r.payment_proof_url, r.amount_paid, r.paid_at, r.position,
    r.guest_name, p.full_name, p.phone, e.title
  FROM public.registrations r
  JOIN public.events e ON e.id = r.event_id
  LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE e.registration_type = 'paid';
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_payment_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_payment_queue() TO authenticated, service_role;

CREATE FUNCTION public.staff_get_payment_queue()
RETURNS TABLE (
  id uuid,
  created_at timestamptz,
  event_id uuid,
  user_id uuid,
  payment_status text,
  payment_proof_url text,
  amount_paid numeric,
  paid_at timestamptz,
  "position" text,
  guest_name text,
  profile_full_name text,
  profile_phone text,
  event_title text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.staff_payment_queue();
$$;
REVOKE EXECUTE ON FUNCTION public.staff_get_payment_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_get_payment_queue() TO authenticated, service_role;