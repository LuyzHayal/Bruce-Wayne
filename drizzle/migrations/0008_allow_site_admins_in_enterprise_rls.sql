CREATE OR REPLACE FUNCTION public.enterprise_is_site_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.has_role(_user_id, 'owner'::public.app_role)
      OR public.has_role(_user_id, 'admin'::public.app_role)
$$;