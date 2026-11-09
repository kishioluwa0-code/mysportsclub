ALTER TABLE public.news_posts
  ADD COLUMN IF NOT EXISTS view_count bigint NOT NULL DEFAULT 0
  CHECK (view_count >= 0);

CREATE OR REPLACE FUNCTION public.increment_news_post_views(p_slug text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  next_view_count bigint;
BEGIN
  UPDATE public.news_posts
     SET view_count = view_count + 1
   WHERE slug = p_slug
     AND published IS TRUE
   RETURNING view_count INTO next_view_count;

  RETURN next_view_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_news_post_views(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_news_post_views(text) TO anon, authenticated, service_role;
