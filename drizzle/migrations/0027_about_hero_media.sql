ALTER TABLE public.about_sections
  ADD COLUMN IF NOT EXISTS hero_media_kind text NOT NULL DEFAULT 'image',
  ADD COLUMN IF NOT EXISTS hero_video_path text,
  ADD COLUMN IF NOT EXISTS hero_autoplay boolean NOT NULL DEFAULT true;

ALTER TABLE public.about_sections
  DROP CONSTRAINT IF EXISTS about_sections_hero_media_kind_check;

ALTER TABLE public.about_sections
  ADD CONSTRAINT about_sections_hero_media_kind_check
  CHECK (hero_media_kind = ANY (ARRAY['image'::text, 'slider'::text, 'video'::text, 'none'::text]));
