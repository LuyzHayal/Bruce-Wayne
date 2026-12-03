DROP POLICY IF EXISTS "authenticated can read ratings" ON public.bruce_ratings;

CREATE POLICY "users can read own rating"
  ON public.bruce_ratings FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());