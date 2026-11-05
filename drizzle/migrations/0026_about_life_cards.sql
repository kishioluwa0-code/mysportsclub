ALTER TABLE public.about_sections
  ADD COLUMN IF NOT EXISTS card_media_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS card_titles jsonb NOT NULL DEFAULT '[]'::jsonb;
