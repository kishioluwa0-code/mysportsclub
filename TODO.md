# Buruj Upgrade Outcomes

## Live-site follow-up (2026-11-08)

- [ ] Refreshing the site or opening a direct article link does not show the full-screen “Welcome to Buruj” splash as a loading state.
- [ ] Each story's displayed reading time is calculated from its actual article text, including rich-text HTML, instead of defaulting to one minute.
- [ ] Each story shows a real view counter that increases when a reader opens a published story, and the “Most read” list uses the counter values.
- [ ] The PWA installation information appears on supported devices even if the browser does not raise its native install event; use the native install action when available and show platform-appropriate installation instructions otherwise.
- [ ] The Recent activity / Latest applications section and public-intake lists are internally scrollable on mobile instead of stretching into static long panels.
- [x] Published article pages render article-specific Open Graph and Twitter thumbnail metadata, and the configured public image URL is fetchable as an image.
- [ ] Social networks display the thumbnail when sharing article links. This remains open until the domain's HTTPS certificate validates; cPanel currently reports no SSL providers available during Namecheap maintenance.
- [ ] Push the validated source changes to the authorized private GitHub repository and deploy them to the existing Namecheap cPanel application using the existing repository connection or a rollback-safe build replacement.

## Requested content controls and sharing fixes

- [x] About Us hero background can be configured as a single image, an autoplay image slider using uploaded About images, a muted looping video background, or a colour-only background.
- [x] Media page hero imagery is selected explicitly by staff using the Media library's hero flag and no longer falls back to the first media-bucket item.
- [x] News article sharing metadata prefers the configured social image, includes title/description/image Open Graph and Twitter metadata, and passes the thumbnail into the copy/native share actions.
- [x] News and blog layouts use tighter mobile-safe padding, wrapping share controls, and smaller mobile headlines to prevent overflow and cramped spacing.

## Media page controls and gallery layout

- [x] The dashboard has a clearly labelled Media hero banner editor where staff can change the hero eyebrow, heading, description, CTA label, and selected/uploaded hero image.
- [x] The public Media page uses the saved hero banner text and selected image instead of hardcoded copy or an automatic media-bucket fallback.
- [x] Media cards display three to four cards per row on larger screens with compact, consistent card proportions.
- [x] Media filtering supports progressive loading with a Load more button, and the page provides a visible back-to-top control after scrolling.

## Media, admin dashboard, and social preview refinement (2026-11-08)

- [x] Media gallery cards keep the photo clean, with title and caption separated below it and consistent responsive spacing.
- [x] Admin dashboard margins and padding are consistent across the page header, metric cards, activity panels, and intake sections.
- [x] News social previews use stable, public image URLs with matching MIME metadata, and article metadata remains article-specific after hydration.
- [x] The changes were validated on feature branch `fix/media-admin-social-preview-2026-11-08`, merged via PR #1 into `main` after approval, and deployed to cPanel with a rollback copy preserved.

## Parent account at application start

- [ ] The first application step lets a parent create an account or sign in immediately.
- [ ] The parent account uses the guardian email and is linked to the submitted application.
- [ ] The application wizard continues after account setup and preserves the existing multi-step fields and document upload flow.
- [ ] Existing parent access requests remain compatible for older applications.
- [x] A guardian email with an application in `submitted`, `under_review`, or `shortlisted` cannot create another application; the application page directs the guardian back to the existing Parent portal record.

## Parent portal

- [ ] A signed-in parent sees applications linked to their account immediately.
- [ ] Parents can see status, outstanding requirements, uploaded documents, and update phone/address.
- [ ] Parent data remains limited to the signed-in account or verified guardian email.
- [x] When an admin approves or declines an application, the signed-in parent receives an unread in-app notification and sees a popup on returning to the Parent portal/dashboard.

## Staff application workspace

- [ ] Staff can open a dedicated Applications workspace from the admin navigation.
- [ ] Staff can browse and search submitted applications and open a full detail view.
- [ ] Admins/owners can edit application details, status, reviewer, and notes.
- [ ] Staff can access uploaded documents and the completeness checklist.

## Admin experience

- [ ] The authenticated shell has a professional responsive desktop sidebar and mobile navigation.
- [ ] The dashboard links clearly to application management and shows useful operational summaries.
- [ ] Formatting, type checks, and production build pass before publishing.
- [x] The application confirmation, progress steps, document list, upload controls, and parent portal cards use mobile-safe margins, padding, wrapping, and contained overflow.
- [x] The Recent Activity / Latest applications card keeps corrected mobile margins and padding, and its table remains horizontally scrollable within the card instead of stretching the page.
