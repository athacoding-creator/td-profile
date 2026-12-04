DROP VIEW IF EXISTS public.staff_payment_queue;
DROP VIEW IF EXISTS public.staff_redemption_queue;

CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.can_access_staff_tools()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role::text IN ('admin', 'staff')
  );
$$;
REVOKE EXECUTE ON FUNCTION private.can_access_staff_tools() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_access_staff_tools() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.admin_set_user_role(_user_id uuid, _role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_is_admin boolean;
  admin_count bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role::text = 'admin'
  ) THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat mengatur role';
  END IF;

  IF _role NOT IN ('admin', 'staff', 'cashier', 'user') THEN
    RAISE EXCEPTION 'Role tidak valid';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id AND ur.role::text = 'admin'
  ) INTO target_is_admin;

  IF _user_id = auth.uid() AND target_is_admin AND _role <> 'admin' THEN
    RAISE EXCEPTION 'Admin tidak dapat mencabut role Admin dari akunnya sendiri';
  END IF;

  IF target_is_admin AND _role <> 'admin' THEN
    SELECT count(*) INTO admin_count
    FROM public.user_roles ur
    WHERE ur.role::text = 'admin';
    IF admin_count <= 1 THEN
      RAISE EXCEPTION 'Role Admin terakhir tidak dapat dicabut';
    END IF;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, _role::public.app_role);
END;
$$;
REVOKE EXECUTE ON FUNCTION private.admin_set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_set_user_role(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.staff_payment_queue()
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
  guest_phone text,
  guest_gender text,
  registered_by uuid,
  donor_message text,
  event_title text,
  profile_full_name text,
  profile_email text,
  profile_phone text,
  profile_gender text,
  profile_city text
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
  SELECT
    r.id, r.created_at, r.event_id, r.user_id, r.payment_status,
    r.payment_proof_url, r.amount_paid, r.paid_at, r.position,
    r.guest_name, r.guest_phone, r.guest_gender, r.registered_by,
    r.donor_message, e.title, p.full_name, p.email, p.phone,
    p.gender::text, p.city
  FROM public.registrations r
  JOIN public.events e ON e.id = r.event_id
  LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE e.registration_type = 'paid';
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_payment_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_payment_queue() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.staff_update_payment(_registration_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses pembayaran tidak diizinkan';
  END IF;
  IF _status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Status pembayaran tidak valid';
  END IF;

  UPDATE public.registrations r
  SET payment_status = _status
  FROM public.events e
  WHERE r.id = _registration_id
    AND e.id = r.event_id
    AND e.registration_type = 'paid'
    AND r.payment_status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pembayaran tidak ditemukan atau sudah diproses';
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_update_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_update_payment(uuid, text) TO authenticated, service_role;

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
    AND r.payment_status = 'approved';
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_clear_payment_proof(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_clear_payment_proof(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.staff_redemption_queue()
RETURNS TABLE (
  id uuid,
  status text,
  cost_points integer,
  created_at timestamptz,
  user_id uuid,
  reward_id uuid,
  reward_name text,
  profile_full_name text,
  profile_phone text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses penukaran tidak diizinkan';
  END IF;

  RETURN QUERY
  SELECT r.id, r.status, r.cost_points, r.created_at, r.user_id,
    r.reward_id, rw.name, p.full_name, p.phone
  FROM public.redemptions r
  LEFT JOIN public.rewards rw ON rw.id = r.reward_id
  LEFT JOIN public.profiles p ON p.id = r.user_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_redemption_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_redemption_queue() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.staff_update_redemption(_redemption_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses penukaran tidak diizinkan';
  END IF;
  IF _status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Status penukaran tidak valid';
  END IF;

  UPDATE public.redemptions
  SET status = _status
  WHERE id = _redemption_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Penukaran tidak ditemukan atau sudah diproses';
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_update_redemption(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_update_redemption(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.staff_record_attendance(_event_id uuid, _user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ev public.events%ROWTYPE;
  reg public.registrations%ROWTYPE;
  participant_name text;
  local_date date;
BEGIN
  IF NOT private.can_access_staff_tools() THEN
    RAISE EXCEPTION 'Akses scan tidak diizinkan';
  END IF;

  SELECT * INTO ev FROM public.events WHERE id = _event_id;
  IF NOT FOUND OR ev.status <> 'active' THEN
    RAISE EXCEPTION 'Event tidak aktif atau tidak ditemukan';
  END IF;

  IF ev.is_recurring THEN
    local_date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
    IF ev.recurring_until IS NOT NULL AND local_date > ev.recurring_until THEN
      RAISE EXCEPTION 'Event berkelanjutan sudah berakhir';
    END IF;
  ELSIF now() > COALESCE(ev.ends_at, ev.starts_at + INTERVAL '6 hours') THEN
    RAISE EXCEPTION 'Event sudah berakhir';
  END IF;

  SELECT * INTO reg
  FROM public.registrations
  WHERE event_id = _event_id AND user_id = _user_id
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User belum mendaftar event ini';
  END IF;
  IF ev.registration_type = 'paid' AND reg.payment_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Pembayaran user belum diverifikasi';
  END IF;

  SELECT full_name INTO participant_name
  FROM public.profiles
  WHERE id = _user_id;
  IF participant_name IS NULL THEN
    participant_name := 'Jamaah';
  END IF;

  INSERT INTO public.attendance (event_id, user_id)
  VALUES (_event_id, _user_id);

  RETURN participant_name;
END;
$$;
REVOKE EXECUTE ON FUNCTION private.staff_record_attendance(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.staff_record_attendance(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS pr_admin_and_staff_select ON public.password_resets;
CREATE POLICY pr_admin_and_staff_select ON public.password_resets
  FOR SELECT TO authenticated
  USING (private.can_access_staff_tools());

DROP POLICY IF EXISTS payment_proofs_staff_admin_delete ON storage.objects;
CREATE POLICY payment_proofs_staff_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'payment_proofs' AND private.can_access_staff_tools());

CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id uuid, _role text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.admin_set_user_role(_user_id, _role);
$$;
REVOKE EXECUTE ON FUNCTION public.admin_set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_get_payment_queue()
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
  guest_phone text,
  guest_gender text,
  registered_by uuid,
  donor_message text,
  event_title text,
  profile_full_name text,
  profile_email text,
  profile_phone text,
  profile_gender text,
  profile_city text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.staff_payment_queue();
$$;
REVOKE EXECUTE ON FUNCTION public.staff_get_payment_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_get_payment_queue() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_update_payment(_registration_id uuid, _status text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.staff_update_payment(_registration_id, _status);
$$;
REVOKE EXECUTE ON FUNCTION public.staff_update_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_update_payment(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_clear_payment_proof(_registration_id uuid)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.staff_clear_payment_proof(_registration_id);
$$;
REVOKE EXECUTE ON FUNCTION public.staff_clear_payment_proof(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_clear_payment_proof(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_get_redemption_queue()
RETURNS TABLE (
  id uuid,
  status text,
  cost_points integer,
  created_at timestamptz,
  user_id uuid,
  reward_id uuid,
  reward_name text,
  profile_full_name text,
  profile_phone text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT * FROM private.staff_redemption_queue();
$$;
REVOKE EXECUTE ON FUNCTION public.staff_get_redemption_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_get_redemption_queue() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_update_redemption(_redemption_id uuid, _status text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.staff_update_redemption(_redemption_id, _status);
$$;
REVOKE EXECUTE ON FUNCTION public.staff_update_redemption(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_update_redemption(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_record_attendance(_event_id uuid, _user_id uuid)
RETURNS text
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, private
AS $$
  SELECT private.staff_record_attendance(_event_id, _user_id);
$$;
REVOKE EXECUTE ON FUNCTION public.staff_record_attendance(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_record_attendance(uuid, uuid) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.can_access_staff_tools();