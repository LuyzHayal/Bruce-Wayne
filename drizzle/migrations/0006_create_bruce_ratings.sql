CREATE TABLE public.bruce_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  stars smallint NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment text CHECK (comment IS NULL OR char_length(btrim(comment)) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.bruce_ratings TO authenticated;
GRANT ALL ON public.bruce_ratings TO service_role;

ALTER TABLE public.bruce_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated can read ratings"
  ON public.bruce_ratings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "users can insert own rating"
  ON public.bruce_ratings FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "users can update own rating"
  ON public.bruce_ratings FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());