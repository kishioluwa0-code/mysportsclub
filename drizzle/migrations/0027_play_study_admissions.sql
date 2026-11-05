-- Distinct Play & Study admissions data and parent-linked child records.
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS application_type text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS desired_start_term text,
  ADD COLUMN IF NOT EXISTS academic_notes text,
  ADD COLUMN IF NOT EXISTS child_id uuid;

CREATE TABLE IF NOT EXISTS public.academy_children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  application_id uuid UNIQUE REFERENCES public.applications(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  date_of_birth date,
  programme text NOT NULL,
  current_school text,
  current_class text,
  status text NOT NULL DEFAULT 'applicant',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.child_academic_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES public.academy_children(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  school_name text NOT NULL,
  class_level text NOT NULL,
  subjects text,
  result_summary text,
  report_document_id uuid REFERENCES public.application_documents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (child_id, academic_year)
);

ALTER TABLE public.applications
  DROP CONSTRAINT IF EXISTS applications_child_id_fkey;
ALTER TABLE public.applications
  ADD CONSTRAINT applications_child_id_fkey FOREIGN KEY (child_id)
  REFERENCES public.academy_children(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS applications_application_type_idx
  ON public.applications (application_type);
CREATE INDEX IF NOT EXISTS academy_children_parent_user_id_idx
  ON public.academy_children (parent_user_id);
CREATE INDEX IF NOT EXISTS child_academic_records_child_id_idx
  ON public.child_academic_records (child_id);

ALTER TABLE public.academy_children ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_academic_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read academy children" ON public.academy_children;
CREATE POLICY "Staff read academy children" ON public.academy_children FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR parent_user_id = auth.uid());
DROP POLICY IF EXISTS "Staff manage academy children" ON public.academy_children;
CREATE POLICY "Staff manage academy children" ON public.academy_children FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff read child academic records" ON public.child_academic_records;
CREATE POLICY "Staff read child academic records" ON public.child_academic_records FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR EXISTS (
    SELECT 1 FROM public.academy_children c
    WHERE c.id = child_id AND c.parent_user_id = auth.uid()
  ));
DROP POLICY IF EXISTS "Staff manage child academic records" ON public.child_academic_records;
CREATE POLICY "Staff manage child academic records" ON public.child_academic_records FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

GRANT SELECT ON public.academy_children, public.child_academic_records TO authenticated;
GRANT ALL ON public.academy_children, public.child_academic_records TO service_role;
GRANT UPDATE (application_type, desired_start_term, academic_notes, child_id) ON public.applications TO authenticated;
