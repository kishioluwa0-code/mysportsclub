# Buruj Parent Access and Admin Workspace Upgrade

## Direction

Create a calm, professional admissions workspace with a compact navy sidebar, clear application workflow, and responsive mobile navigation. The parent experience should feel like a secure family account rather than an email request queue.

## Outcomes

1. Parents create or sign in to an account at the beginning of an application, then continue the multi-step application while authenticated.
2. Submitted applications are linked to the parent account and are immediately available in the parent portal without waiting for a manual access request. Existing email/reference access remains as a compatibility fallback.
3. Staff can browse, search, open, edit, review, update status, assign a reviewer, add notes, inspect uploaded documents, and run the completeness checklist for any application.
4. The authenticated staff shell uses a professional responsive sidebar on desktop and a compact mobile header/navigation on small screens.

## Implementation

- Add a nullable `parent_user_id` foreign key and index to `public.applications`.
- Extend the server functions to validate parent-account ownership, list/detail/update applications for staff, and resolve parent portal records by account first, email second.
- Add account setup/sign-in to the first application step and pass the authenticated user association at submission.
- Add an `/applications` staff route with a table, filters, detail editor, status controls, reviewer/notes fields, document links, and checklist panel.
- Add Applications to staff navigation and polish the authenticated shell/dashboard styling.
- Keep `.env` ignored and validate with formatting, tests, and production build.

## Project structure

- `src/routes/apply.tsx`: parent account setup and application wizard.
- `src/routes/portal.tsx`: account-linked parent portal.
- `src/lib/applications.functions.ts`: parent/application server functions.
- `src/lib/staff.functions.ts`: staff application list/detail/update functions.
- `src/routes/_authenticated/applications.tsx`: staff application workspace.
- `src/routes/_authenticated/route.tsx`: responsive staff shell.
- `drizzle/migrations/0023_parent_application_accounts.sql`: additive database change.
