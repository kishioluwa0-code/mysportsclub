# Buruj Parent Access and Admin Workspace Upgrade

## Direction

Create a calm, professional admissions workspace with a compact navy sidebar, clear application workflow, and responsive mobile navigation. The parent experience should feel like a secure family account rather than an email request queue.

## Outcomes

1. Parents create or sign in to an account at the beginning of an application, then continue the multi-step application while authenticated.
2. Submitted applications are linked to the parent account and are immediately available in the parent portal without waiting for a manual access request. Existing email/reference access remains as a compatibility fallback.
3. Staff can browse, search, open, edit, review, update status, assign a reviewer, add notes, inspect uploaded documents, and run the completeness checklist for any application.
4. The authenticated staff shell uses a professional responsive sidebar on desktop and a compact mobile header/navigation on small screens.
5. A guardian email cannot create a second active application while an earlier application is submitted, under review, or shortlisted; the application flow routes the guardian back to the existing portal record.
6. Admin status changes create an in-app applicant notification, and the parent portal displays unread approval or decline updates in a popup when the account returns.
7. The application confirmation and parent portal document areas remain contained on narrow mobile screens, with safe wrapping and consistent margins/padding.

## Implementation

- Add a nullable `parent_user_id` foreign key and index to `public.applications`.
- Extend the server functions to validate parent-account ownership, list/detail/update applications for staff, and resolve parent portal records by account first, email second.
- Add account setup/sign-in to the first application step and pass the authenticated user association at submission.
- Add an `/applications` staff route with a table, filters, detail editor, status controls, reviewer/notes fields, document links, and checklist panel.
- Add Applications to staff navigation and polish the authenticated shell/dashboard styling.
- Keep `.env` ignored and validate with formatting, tests, and production build.
- Add a user-scoped notification column/index and applicant notification helpers while preserving the existing public/admin push notification behavior.
- Add a server-side active-application guard plus a portal-aware guard in the application form; keep local unsent drafts resumable.
- Tighten mobile containers, uploader rows, long filename wrapping, and responsive progress labels without changing the desktop information architecture.

## Project structure

- `src/routes/apply.tsx`: parent account setup and application wizard.
- `src/routes/portal.tsx`: account-linked parent portal.
- `src/lib/applications.functions.ts`: parent/application server functions.
- `src/lib/staff.functions.ts`: staff application list/detail/update functions.
- `src/routes/_authenticated/applications.tsx`: staff application workspace.
- `src/routes/_authenticated/route.tsx`: responsive staff shell.
- `drizzle/migrations/0023_parent_application_accounts.sql`: additive database change.

## Current live-site maintenance extension (2026-11-08)

### Required outcomes

- Refreshing the site or opening a deep link must not cover the page with the full-screen “Welcome to Buruj” splash.
- Story reading times must use the actual article text, including rich-text HTML, instead of repeatedly showing a default one-minute label.
- Each story must display a real view count; counts should increase when a reader opens a published article, and the news list’s “Most read” section should use those counts.
- The PWA install information must be visible on supported devices even when the browser does not raise its native install event; use a native install action when available and explain the browser-menu steps otherwise.
- On mobile, the Recent activity / Latest applications and intake lists must have bounded, usable scrolling rather than stretching into a long static panel.
- Preserve article-specific Open Graph/Twitter image metadata. External social preview crawlers must also be able to reach the site over valid HTTPS.
- Build, verify, push through the enabled GitHub connector, and deploy the requested app corrections to the existing Namecheap cPanel Node application without replacing its current files until a validated build is ready.

### Implementation approach

- Reuse the existing navy/gold design and component conventions; remove the root-route launch overlay rather than replacing it with another blocking screen.
- Compute reading time from plain text or sanitized rich-text content at 220 words per minute, rounded up to the next minute.
- Add an additive `view_count` column and a narrowly scoped PostgreSQL RPC that increments only published stories by slug. Record a story view once per browser tab session, show the count on stories and cards, and avoid storing visitor identifiers.
- Register the existing push service worker during ordinary site visits. Show platform-specific installation instructions after a short delay when the app is not installed; retain the native prompt button when available.
- Give the mobile dashboard its own scrollable list presentation and keep desktop tables and intake lists inside bounded scroll regions.
- Continue using the existing stable public storage URL helper for story thumbnails. Do not claim social previews are fully fixed until the domain certificate validates.

### Current modules

- `src/routes/__root.tsx`: route shell and head metadata; the blocking launch overlay has been removed.
- `src/routes/news.$slug.tsx` and `src/routes/news.index.tsx`: article metadata, reading time, story views, and most-read ordering.
- `src/components/site/NewsExtras.tsx`: sharing controls.
- `src/components/app/InstallPrompt.tsx` and `public/sw.js`: install guidance and service worker registration.
- `src/routes/_authenticated/dashboard.tsx` and `src/lib/staff.functions.ts`: responsive recent-application and intake lists.
- `src/lib/content.functions.ts`, `src/integrations/supabase/types.ts`, and `drizzle/migrations/0029_news_post_view_counter.sql`: public story data and view counter.

### Live environment observations

- The production article route `https://burujsportsacademy.com/news/noah-abolaji-salaudeen-shines-as-o-g-kai-iadorys-crowned-cup-champions` returned HTTP 200 to a crawler-style request and included the expected article-specific `og:image`, `og:image:secure_url`, `og:image:type`, and `twitter:image` tags.
- Its public image `https://gcyfdnfvckkfakyhyxtm.supabase.co/storage/v1/object/public/site-media/news/news-buruj01.png` returned HTTP 200 as `image/png`.
- The article SSR response and the public same-origin JavaScript bundle both reference project `gcyfdnfvckkfakyhyxtm` (`buruj-skyport-staging` in Supabase), confirming that it is the active backing project for live production news.
- Migration `news_post_view_counter` was applied successfully as ledger version `20261108133534`. The `view_count` column is `bigint NOT NULL DEFAULT 0` with a nonnegative check. The public increment function is `SECURITY DEFINER`, owned by `postgres`, executable by `anon` and `authenticated`, and does not increment unpublished stories. Its no-match test returned null; both existing published posts remain at zero.
- Trusted TLS checks fail for both `burujsportsacademy.com` and `www.burujsportsacademy.com` because the presented certificate does not match either hostname. cPanel’s SSL/TLS page reports no providers available during Namecheap maintenance. No certificate changes have been attempted. The certificate remains a blocker for reliable third-party social previews and PWA installability until the hosting provider restores SSL management or issues a valid certificate.
