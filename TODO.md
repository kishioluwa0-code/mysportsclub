# Buruj Upgrade Outcomes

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
- [ ] Validate the change on a feature branch; do not replace production or merge to `main` until required review approvals are complete.

## Parent account at application start

- [ ] The first application step lets a parent create an account or sign in immediately.
- [ ] The parent account uses the guardian email and is linked to the submitted application.
- [ ] The application wizard continues after account setup and preserves the existing multi-step fields and document upload flow.
- [ ] Existing parent access requests remain compatible for older applications.

## Parent portal

- [ ] A signed-in parent sees applications linked to their account immediately.
- [ ] Parents can see status, outstanding requirements, uploaded documents, and update phone/address.
- [ ] Parent data remains limited to the signed-in account or verified guardian email.

## Staff application workspace

- [ ] Staff can open a dedicated Applications workspace from the admin navigation.
- [ ] Staff can browse and search submitted applications and open a full detail view.
- [ ] Admins/owners can edit application details, status, reviewer, and notes.
- [ ] Staff can access uploaded documents and the completeness checklist.

## Admin experience

- [ ] The authenticated shell has a professional responsive desktop sidebar and mobile navigation.
- [ ] The dashboard links clearly to application management and shows useful operational summaries.
- [ ] Formatting, type checks, and production build pass before publishing.
