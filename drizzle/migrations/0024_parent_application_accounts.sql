-- Link applications to the parent account created during the application flow.
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS parent_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS applications_parent_user_id_idx
  ON public.applications (parent_user_id);

GRANT SELECT ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
