CREATE TABLE public.pix_payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  txid TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL,
  plan_key TEXT NOT NULL CHECK (plan_key IN ('pro', 'enterprise')),
  cycle TEXT NOT NULL CHECK (cycle IN ('month', 'year')),
  amount_brl NUMERIC(10, 2) NOT NULL CHECK (amount_brl > 0),
  pix_key TEXT NOT NULL,
  brcode TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'live' CHECK (environment IN ('live', 'sandbox')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reported_paid', 'approved', 'rejected', 'canceled')),
  payer_note TEXT,
  reported_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pix_payment_orders_user_id ON public.pix_payment_orders (user_id, created_at DESC);
CREATE INDEX idx_pix_payment_orders_env_status ON public.pix_payment_orders (environment, status, created_at DESC);

GRANT SELECT ON public.pix_payment_orders TO authenticated;
GRANT ALL ON public.pix_payment_orders TO service_role;

ALTER TABLE public.pix_payment_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own pix orders"
  ON public.pix_payment_orders
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins and owners can read all pix orders"
  ON public.pix_payment_orders
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin'));