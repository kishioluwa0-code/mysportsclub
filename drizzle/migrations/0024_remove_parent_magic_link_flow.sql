-- Parent accounts now authenticate with passwords created during application or by an
-- administrator. Remove the obsolete request-and-magic-link intake surface.
DROP FUNCTION IF EXISTS public.create_parent_access_request_limited(text, text, text);
DROP TABLE IF EXISTS public.parent_access_requests;
