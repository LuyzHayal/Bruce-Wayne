-- 1. Platform roles (owner / admin / user)
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('owner', 'admin', 'user');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Enterprise role enum
DO $$ BEGIN
  CREATE TYPE public.enterprise_role AS ENUM ('owner', 'admin', 'manager', 'employee', 'user');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Companies (multi-tenant isolation root)
CREATE TABLE public.enterprise_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  segment TEXT NOT NULL DEFAULT '',
  document TEXT NOT NULL DEFAULT '',
  owner_user_id UUID NOT NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE ON public.enterprise_companies TO authenticated;
GRANT ALL ON public.enterprise_companies TO service_role;
ALTER TABLE public.enterprise_companies ENABLE ROW LEVEL SECURITY;

-- 4. Enterprise memberships (RBAC + per-module permissions + immediate revocation)
CREATE TABLE public.enterprise_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  role public.enterprise_role NOT NULL DEFAULT 'employee',
  crm_access_enabled BOOLEAN NOT NULL DEFAULT false,
  department TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  module_permissions JSONB NOT NULL DEFAULT '{"comercial":false,"empresarial":false,"financeiro":false,"administrativo":false,"inteligencia":false,"auditoria":false}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id)
);

CREATE INDEX idx_enterprise_memberships_user ON public.enterprise_memberships(user_id);
CREATE INDEX idx_enterprise_memberships_company ON public.enterprise_memberships(company_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_memberships TO authenticated;
GRANT ALL ON public.enterprise_memberships TO service_role;
ALTER TABLE public.enterprise_memberships ENABLE ROW LEVEL SECURITY;

-- 5. Enterprise invites
CREATE TABLE public.enterprise_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.enterprise_role NOT NULL DEFAULT 'admin',
  crm_access_enabled BOOLEAN NOT NULL DEFAULT true,
  department TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  module_permissions JSONB NOT NULL DEFAULT '{"comercial":true,"empresarial":false,"financeiro":false,"administrativo":false,"inteligencia":false,"auditoria":false}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  invited_by UUID NOT NULL,
  accepted_by UUID,
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_invites_company ON public.enterprise_invites(company_id);
CREATE INDEX idx_enterprise_invites_email ON public.enterprise_invites(lower(email));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_invites TO authenticated;
GRANT ALL ON public.enterprise_invites TO service_role;
ALTER TABLE public.enterprise_invites ENABLE ROW LEVEL SECURITY;

-- 6. Enterprise audit logs (immutable history of accesses, mutations, and AI actions)
CREATE TABLE public.enterprise_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'crm',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_audit_company_created ON public.enterprise_audit_logs(company_id, created_at DESC);

GRANT SELECT, INSERT ON public.enterprise_audit_logs TO authenticated;
GRANT ALL ON public.enterprise_audit_logs TO service_role;
ALTER TABLE public.enterprise_audit_logs ENABLE ROW LEVEL SECURITY;

-- 7. SECURITY DEFINER RBAC helper functions (non-recursive, live-row evaluation)
CREATE OR REPLACE FUNCTION public.enterprise_is_owner(_user_id UUID, _company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enterprise_memberships m
    WHERE m.user_id = _user_id
      AND m.company_id = _company_id
      AND m.role = 'owner'
      AND m.is_active = true
      AND m.revoked_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.enterprise_has_crm_access(_user_id UUID, _company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enterprise_memberships m
    WHERE m.user_id = _user_id
      AND m.company_id = _company_id
      AND m.is_active = true
      AND m.revoked_at IS NULL
      AND (
        m.role = 'owner'
        OR (m.role IN ('admin', 'manager') AND m.crm_access_enabled = true)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.enterprise_has_module_access(_user_id UUID, _company_id UUID, _module TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enterprise_memberships m
    WHERE m.user_id = _user_id
      AND m.company_id = _company_id
      AND m.is_active = true
      AND m.revoked_at IS NULL
      AND (
        m.role = 'owner'
        OR (
          m.role IN ('admin', 'manager')
          AND m.crm_access_enabled = true
          AND COALESCE((m.module_permissions ->> _module)::boolean, false) = true
        )
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.enterprise_is_owner(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enterprise_has_crm_access(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enterprise_has_module_access(UUID, UUID, TEXT) TO authenticated, service_role;

-- 8. RLS policies for core RBAC/governance tables
CREATE POLICY "Authorized CRM members can view their company"
  ON public.enterprise_companies
  FOR SELECT
  TO authenticated
  USING (public.enterprise_has_crm_access(auth.uid(), id));

CREATE POLICY "Company owners can update their company"
  ON public.enterprise_companies
  FOR UPDATE
  TO authenticated
  USING (public.enterprise_is_owner(auth.uid(), id))
  WITH CHECK (public.enterprise_is_owner(auth.uid(), id));

CREATE POLICY "Members can view own membership or owners view company memberships"
  ON public.enterprise_memberships
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.enterprise_is_owner(auth.uid(), company_id)
  );

CREATE POLICY "Company owners can add company memberships"
  ON public.enterprise_memberships
  FOR INSERT
  TO authenticated
  WITH CHECK (public.enterprise_is_owner(auth.uid(), company_id));

CREATE POLICY "Company owners can update company memberships"
  ON public.enterprise_memberships
  FOR UPDATE
  TO authenticated
  USING (public.enterprise_is_owner(auth.uid(), company_id))
  WITH CHECK (public.enterprise_is_owner(auth.uid(), company_id));

CREATE POLICY "Company owners can delete non-self company memberships"
  ON public.enterprise_memberships
  FOR DELETE
  TO authenticated
  USING (
    public.enterprise_is_owner(auth.uid(), company_id)
    AND user_id <> auth.uid()
  );

CREATE POLICY "Owners can view company invites and invitees can view own pending invite"
  ON public.enterprise_invites
  FOR SELECT
  TO authenticated
  USING (
    public.enterprise_is_owner(auth.uid(), company_id)
    OR (
      status = 'pending'
      AND expires_at > now()
      AND lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
    )
  );

CREATE POLICY "Company owners can create invites"
  ON public.enterprise_invites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.enterprise_is_owner(auth.uid(), company_id)
    AND invited_by = auth.uid()
  );

CREATE POLICY "Company owners can update invites"
  ON public.enterprise_invites
  FOR UPDATE
  TO authenticated
  USING (public.enterprise_is_owner(auth.uid(), company_id))
  WITH CHECK (public.enterprise_is_owner(auth.uid(), company_id));

CREATE POLICY "Company owners can delete invites"
  ON public.enterprise_invites
  FOR DELETE
  TO authenticated
  USING (public.enterprise_is_owner(auth.uid(), company_id));

CREATE POLICY "Owners or audit-permitted members can read audit logs"
  ON public.enterprise_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'auditoria'));

CREATE POLICY "Authorized CRM members can append own audit events"
  ON public.enterprise_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_user_id = auth.uid()
    AND public.enterprise_has_crm_access(auth.uid(), company_id)
  );

-- 9. Commercial Management table (CRM clients, leads, funnel, deals, proposals, contracts, goals)
CREATE TABLE public.enterprise_commercial_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('client', 'lead', 'deal', 'proposal', 'contract', 'goal')),
  title TEXT NOT NULL,
  account_name TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'novo',
  status TEXT NOT NULL DEFAULT 'ativo',
  value_cents BIGINT NOT NULL DEFAULT 0,
  probability_pct INTEGER NOT NULL DEFAULT 50,
  owner_name TEXT NOT NULL DEFAULT '',
  due_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_commercial_company_kind ON public.enterprise_commercial_items(company_id, kind);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_commercial_items TO authenticated;
GRANT ALL ON public.enterprise_commercial_items TO service_role;
ALTER TABLE public.enterprise_commercial_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Commercial module read"
  ON public.enterprise_commercial_items FOR SELECT TO authenticated
  USING (
    public.enterprise_has_module_access(auth.uid(), company_id, 'comercial')
    OR public.enterprise_has_module_access(auth.uid(), company_id, 'inteligencia')
  );

CREATE POLICY "Commercial module insert"
  ON public.enterprise_commercial_items FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.enterprise_has_module_access(auth.uid(), company_id, 'comercial')
  );

CREATE POLICY "Commercial module update"
  ON public.enterprise_commercial_items FOR UPDATE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'comercial'))
  WITH CHECK (public.enterprise_has_module_access(auth.uid(), company_id, 'comercial'));

CREATE POLICY "Commercial module delete"
  ON public.enterprise_commercial_items FOR DELETE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'comercial'));

-- 10. Business Operations table (marketing, support, post_sale, product, inventory, supplier, purchase)
CREATE TABLE public.enterprise_operations_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('marketing', 'support', 'post_sale', 'product', 'inventory', 'supplier', 'purchase')),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  partner_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ativo',
  quantity INTEGER NOT NULL DEFAULT 0,
  min_quantity INTEGER NOT NULL DEFAULT 0,
  unit_price_cents BIGINT NOT NULL DEFAULT 0,
  total_cents BIGINT NOT NULL DEFAULT 0,
  due_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_operations_company_kind ON public.enterprise_operations_items(company_id, kind);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_operations_items TO authenticated;
GRANT ALL ON public.enterprise_operations_items TO service_role;
ALTER TABLE public.enterprise_operations_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operations module read"
  ON public.enterprise_operations_items FOR SELECT TO authenticated
  USING (
    public.enterprise_has_module_access(auth.uid(), company_id, 'empresarial')
    OR public.enterprise_has_module_access(auth.uid(), company_id, 'inteligencia')
  );

CREATE POLICY "Operations module insert"
  ON public.enterprise_operations_items FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.enterprise_has_module_access(auth.uid(), company_id, 'empresarial')
  );

CREATE POLICY "Operations module update"
  ON public.enterprise_operations_items FOR UPDATE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'empresarial'))
  WITH CHECK (public.enterprise_has_module_access(auth.uid(), company_id, 'empresarial'));

CREATE POLICY "Operations module delete"
  ON public.enterprise_operations_items FOR DELETE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'empresarial'));

-- 11. Financial Management table (invoice, revenue, expense, charge)
CREATE TABLE public.enterprise_finance_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('invoice', 'revenue', 'expense', 'charge')),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  counterparty TEXT NOT NULL DEFAULT '',
  amount_cents BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago', 'atrasado', 'cancelado')),
  due_date DATE,
  paid_at DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_finance_company_kind ON public.enterprise_finance_entries(company_id, kind);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_finance_entries TO authenticated;
GRANT ALL ON public.enterprise_finance_entries TO service_role;
ALTER TABLE public.enterprise_finance_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Finance module read"
  ON public.enterprise_finance_entries FOR SELECT TO authenticated
  USING (
    public.enterprise_has_module_access(auth.uid(), company_id, 'financeiro')
    OR public.enterprise_has_module_access(auth.uid(), company_id, 'inteligencia')
  );

CREATE POLICY "Finance module insert"
  ON public.enterprise_finance_entries FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.enterprise_has_module_access(auth.uid(), company_id, 'financeiro')
  );

CREATE POLICY "Finance module update"
  ON public.enterprise_finance_entries FOR UPDATE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'financeiro'))
  WITH CHECK (public.enterprise_has_module_access(auth.uid(), company_id, 'financeiro'));

CREATE POLICY "Finance module delete"
  ON public.enterprise_finance_entries FOR DELETE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'financeiro'));

-- 12. Administrative Management table (department, employee, project, task, automation)
CREATE TABLE public.enterprise_admin_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.enterprise_companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('department', 'employee', 'project', 'task', 'automation')),
  title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  assignee_name TEXT NOT NULL DEFAULT '',
  assignee_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ativo',
  priority TEXT NOT NULL DEFAULT 'media',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  due_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enterprise_admin_company_kind ON public.enterprise_admin_items(company_id, kind);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_admin_items TO authenticated;
GRANT ALL ON public.enterprise_admin_items TO service_role;
ALTER TABLE public.enterprise_admin_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin module read"
  ON public.enterprise_admin_items FOR SELECT TO authenticated
  USING (
    public.enterprise_has_module_access(auth.uid(), company_id, 'administrativo')
    OR public.enterprise_has_module_access(auth.uid(), company_id, 'inteligencia')
  );

CREATE POLICY "Admin module insert"
  ON public.enterprise_admin_items FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.enterprise_has_module_access(auth.uid(), company_id, 'administrativo')
  );

CREATE POLICY "Admin module update"
  ON public.enterprise_admin_items FOR UPDATE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'administrativo'))
  WITH CHECK (public.enterprise_has_module_access(auth.uid(), company_id, 'administrativo'));

CREATE POLICY "Admin module delete"
  ON public.enterprise_admin_items FOR DELETE TO authenticated
  USING (public.enterprise_has_module_access(auth.uid(), company_id, 'administrativo'));

-- 13. Grant named project owner (Peterson Junior) explicit owner role and initial isolated company
DO $$
DECLARE
  v_owner_id UUID := '09edb4cd-7779-4b25-b4b9-c3ae3fc8952f';
  v_owner_email TEXT;
  v_company_id UUID;
BEGIN
  SELECT email INTO v_owner_email FROM auth.users WHERE id = v_owner_id;
  IF v_owner_email IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_owner_id, 'owner')
    ON CONFLICT (user_id, role) DO NOTHING;

    INSERT INTO public.enterprise_companies (name, slug, segment, owner_user_id)
    VALUES ('BRUCE Enterprise', 'bruce-enterprise', 'Gestão e Inteligência Empresarial', v_owner_id)
    ON CONFLICT (slug) DO UPDATE SET updated_at = now()
    RETURNING id INTO v_company_id;

    INSERT INTO public.enterprise_memberships (
      company_id, user_id, user_email, display_name, role, crm_access_enabled,
      department, job_title, module_permissions, is_active
    )
    VALUES (
      v_company_id,
      v_owner_id,
      v_owner_email,
      'Proprietário',
      'owner',
      true,
      'Diretoria',
      'Proprietário',
      '{"comercial":true,"empresarial":true,"financeiro":true,"administrativo":true,"inteligencia":true,"auditoria":true}'::jsonb,
      true
    )
    ON CONFLICT (company_id, user_id) DO NOTHING;
  END IF;
END $$;