# Database migrations

This repository contains two kinds of migration files in `drizzle/migrations`:

- `0000` and `0001` are recorded in `drizzle/migrations/meta/_journal.json`.
- `0002` onward are hand-maintained Supabase/PostgreSQL SQL scripts and are not in the Drizzle journal.

Do not add the hand-maintained scripts to the Drizzle journal or run them blindly through a second migration runner. The Supabase migration ledger may already contain scripts applied outside Drizzle. Compare the applied migration names with the numbered files; do not infer that a migration is outstanding merely because its filename changed during conflict resolution.

## Applying changes

1. Back up the target Supabase project and inspect its schema, policies, and migration ledger.
2. Compare the database with the numbered SQL files and identify which scripts have not been applied.
3. Apply only outstanding SQL files in filename order, using the project's established Supabase migration process (or the SQL Editor if that is how the project is managed).
4. Record the applied filenames and verification result in the deployment record. Never paste secrets into committed files.

`0009_published_news_media_policy.sql` is a required corrective migration for article-media read access. `0010`–`0013` contain the applicants-view security correction, RLS/index improvements, public-write and parent-request hardening, and atomic CMS gallery replacement. `0014` adds server-issued document upload tickets, a unique document path, and bucket size/MIME restrictions; `0015` makes the campus seed idempotent; `0016` installs the service-role-only shared rate-limit counter; `0017` binds role checks to the caller's `auth.uid()` and indexes upload-ticket application lookups; and `0018` moves privileged role-check helpers into the non-exposed `private` schema. The local post-`0022` sequence now has unique prefixes: `0023_notification_user_fk_indexes.sql`, `0024_parent_application_accounts.sql`, `0025_cms_media_hero_about_gallery.sql`, `0026_about_life_cards.sql`, `0027_play_study_admissions.sql`, `0028_about_hero_media.sql`, `0029_gallery_hero_copy.sql`, `0030_news_post_view_counter.sql`, `0031_applicant_notifications.sql`, and `0032_remove_parent_magic_link_flow.sql`. These files retain their original SQL contents and migration names; the numeric prefixes are local ordering labels, not deployed Supabase version IDs.

## Deployed-history verification (2026-11-11)

The active live-site backing project is `gcyfdnfvckkfakyhyxtm`, named `buruj-skyport-staging` in Supabase. Its deployed migration ledger was read directly. The relevant applied entries are:

| Supabase version | Deployed name | Local script |
|---|---|---|
| `20261031120252` | `notification_user_fk_indexes` | `0023_notification_user_fk_indexes.sql` |
| `20261102120226` | `parent_application_accounts` | `0024_parent_application_accounts.sql` |
| `20261104072801` | `cms_media_hero_about_gallery` | `0025_cms_media_hero_about_gallery.sql` |
| `20261105070258` | `about_life_cards` | `0026_about_life_cards.sql` |
| `20261105071557` | `play_study_admissions` | `0027_play_study_admissions.sql` |
| `20261105080202` | `about_hero_media` | `0028_about_hero_media.sql` |
| `20261105083110` | `gallery_hero_copy` | `0029_gallery_hero_copy.sql` |
| `20261106225157` | `about_hero_media` | same local migration name appears again in deployed history |
| `20261106225253` | `about_hero_media_kind` | no separately named local script |
| `20261108133534` | `news_post_view_counter` | `0030_news_post_view_counter.sql` |
| `20261109051325` | `applicant_notifications` | `0031_applicant_notifications.sql` |

This confirms the original duplicate local prefixes (`0023`, `0027`, and `0029`) belonged to distinct migration names already represented in deployed history. Their local filenames were made unique and sorted to reflect the verified applied order; no SQL was applied or replayed during this repository repair. The active ledger contains two `about_hero_media` entries and an `about_hero_media_kind` entry, so retain this note and compare by deployed name/version rather than assuming one local filename maps one-to-one to every history row.

`0032_remove_parent_magic_link_flow.sql` is **not present** in the active project's migration ledger. It was moved to the end of the local sequence so it cannot run ahead of the already-applied schema changes. It remains pending and was not applied; review its `DROP FUNCTION`/`DROP TABLE` statements and the target project's dependencies before any future execution. Do not treat the filename renumbering as evidence that this or any other migration is safe to apply.

The production article route and its public JavaScript bundle both use project `gcyfdnfvckkfakyhyxtm` (named `buruj-skyport-staging` in Supabase), so this is the active live-site backing project. Migration `news_post_view_counter` was applied successfully as version `20261108133534`. Verification confirmed `news_posts.view_count` is `bigint NOT NULL DEFAULT 0`, the public increment function is security-definer and granted to `anon` and `authenticated`, and existing published posts remain at zero views. The counter RPC was exercised using a deliberately nonexistent slug, avoiding any change to real article counts.

The checked-in `src/integrations/supabase/types.ts` is generated from the target Supabase schema and must be refreshed after database migrations, then type-checked before release. Drizzle's journal does not track the hand-maintained SQL scripts.

Before applying `0014` to another database, check for duplicate `application_documents.storage_path` values; before `0015`, check for duplicate normalized contact-location names (`lower(btrim(name))`). Resolve any duplicates deliberately before adding the unique indexes. The migrations do not delete or rewrite existing records to force uniqueness.

The application, CV, parent-access, document-upload, contact-enquiry, and trial-registration endpoints also require trusted-proxy IP rate limits at the production edge/CDN/WAF. The shared database counter limits repeated normalized identities but does not stop distributed requests or spoofed email addresses; do not expose these endpoints until edge rate limiting is configured. Do not trust client-supplied forwarding headers unless the origin only accepts traffic from the configured proxy.

There is currently no in-app cron route or cleanup task; expired upload-ticket and rate-limit rows are pruned opportunistically by requests. Admin user deletion removes the target's application roles before deleting the Supabase Auth account, while migration `0022` makes role and active-account helpers fail closed if the Auth row no longer exists.

The staging `site-media` bucket is public for public-facing website imagery; do not place private documents there. The `application-documents` and `player-documents` buckets must remain private. Confirm the same visibility and size/MIME restrictions explicitly for any production project.

Notification history, reads, and push-subscription tables have RLS enabled and no client-facing policies. The application accesses them through server functions using the server-only service-role client; preserve the `PUBLIC`/`anon`/`authenticated` revocations in `0021_push_notifications.sql`.
