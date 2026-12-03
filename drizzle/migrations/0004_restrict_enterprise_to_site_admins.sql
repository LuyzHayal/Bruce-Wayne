CREATE OR REPLACE FUNCTION public.enterprise_is_site_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'owner'::public.app_role)
    OR public.has_role(_user_id, 'admin'::public.app_role)
$$;

REVOKE ALL ON FUNCTION public.enterprise_is_site_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enterprise_is_site_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enterprise_is_site_admin(uuid) TO service_role;

DO $$
DECLARE
  policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'enterprise_companies',
        'enterprise_memberships',
        'enterprise_invites',
        'enterprise_commercial_items',
        'enterprise_operations_items',
        'enterprise_finance_entries',
        'enterprise_admin_items',
        'enterprise_audit_logs'
      )
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, policy_row.tablename);
  END LOOP;
END $$;

CREATE POLICY "Site administrators can view companies"
ON public.enterprise_companies FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can update companies"
ON public.enterprise_companies FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view memberships"
ON public.enterprise_memberships FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create memberships"
ON public.enterprise_memberships FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can update memberships"
ON public.enterprise_memberships FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete memberships"
ON public.enterprise_memberships FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view invites"
ON public.enterprise_invites FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create invites"
ON public.enterprise_invites FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND invited_by = auth.uid());
CREATE POLICY "Site administrators can update invites"
ON public.enterprise_invites FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete invites"
ON public.enterprise_invites FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view commercial items"
ON public.enterprise_commercial_items FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create commercial items"
ON public.enterprise_commercial_items FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Site administrators can update commercial items"
ON public.enterprise_commercial_items FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete commercial items"
ON public.enterprise_commercial_items FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view operations items"
ON public.enterprise_operations_items FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create operations items"
ON public.enterprise_operations_items FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Site administrators can update operations items"
ON public.enterprise_operations_items FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete operations items"
ON public.enterprise_operations_items FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view finance entries"
ON public.enterprise_finance_entries FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create finance entries"
ON public.enterprise_finance_entries FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Site administrators can update finance entries"
ON public.enterprise_finance_entries FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete finance entries"
ON public.enterprise_finance_entries FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view admin items"
ON public.enterprise_admin_items FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can create admin items"
ON public.enterprise_admin_items FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Site administrators can update admin items"
ON public.enterprise_admin_items FOR UPDATE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()))
WITH CHECK (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can delete admin items"
ON public.enterprise_admin_items FOR DELETE TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));

CREATE POLICY "Site administrators can view audit logs"
ON public.enterprise_audit_logs FOR SELECT TO authenticated
USING (public.enterprise_is_site_admin(auth.uid()));
CREATE POLICY "Site administrators can append audit logs"
ON public.enterprise_audit_logs FOR INSERT TO authenticated
WITH CHECK (public.enterprise_is_site_admin(auth.uid()) AND actor_user_id = auth.uid());