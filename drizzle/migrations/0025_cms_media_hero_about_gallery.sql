-- Explicitly managed media-page hero assets must not be inferred from gallery order.
ALTER TABLE public.gallery_media
  ADD COLUMN IF NOT EXISTS is_hero boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS gallery_media_category_sort_idx
  ON public.gallery_media (category, sort, created_at DESC);
CREATE INDEX IF NOT EXISTS gallery_media_hero_sort_idx
  ON public.gallery_media (is_hero, sort, created_at DESC);

-- About sections may have a primary image plus an ordered gallery of additional images.
CREATE TABLE IF NOT EXISTS public.about_section_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.about_sections(id) ON DELETE CASCADE,
  sort integer NOT NULL DEFAULT 0,
  storage_path text NOT NULL,
  image_alt text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.about_section_media TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_section_media TO authenticated;
GRANT ALL ON public.about_section_media TO service_role;
ALTER TABLE public.about_section_media ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='about_section_media' AND policyname='Anyone reads active about media') THEN
    CREATE POLICY "Anyone reads active about media" ON public.about_section_media FOR SELECT TO anon, authenticated USING (is_active OR public.is_admin(auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='about_section_media' AND policyname='Admins manage about media') THEN
    CREATE POLICY "Admins manage about media" ON public.about_section_media FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS about_section_media_section_sort_idx
  ON public.about_section_media (section_id, sort, created_at);
