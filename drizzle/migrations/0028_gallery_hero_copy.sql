ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS gallery_hero_eyebrow text NOT NULL DEFAULT 'Media',
  ADD COLUMN IF NOT EXISTS gallery_hero_title text NOT NULL DEFAULT 'Matchday & Campus Gallery',
  ADD COLUMN IF NOT EXISTS gallery_hero_body text NOT NULL DEFAULT 'Staff managed local images and videos, plus approved YouTube highlights. Select any item to open the lightbox.',
  ADD COLUMN IF NOT EXISTS gallery_hero_cta text NOT NULL DEFAULT 'Explore Gallery';
