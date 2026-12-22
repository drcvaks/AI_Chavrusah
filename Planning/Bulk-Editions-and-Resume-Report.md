# Bulk edition selection and returning to Source Library

December 22, 2026.

## Apply a saved edition across books

Inspect an approved work with at least one saved allowed edition. **Apply an edition to other books** opens a three-step review:

1. Choose one saved Hebrew text or translation edition from the current work.
2. Choose a category, including its descendants. The current work's categories are suggested first; category search can find Tanakh, Bavli or any other branch.
3. Check individual books or use **Select all matching books**, optionally select **Also make this the default edition**, then use the persistent Apply button at the bottom.

The review initially checks no books. Matching requires the exact version title, language and language family, rather than a similar publisher name. Unavailable, unchecked and globally blocked targets cannot be selected. The optional unavailable-books view explains why a book is skipped. Work approval is a separate decision; applying an edition to an unapproved work does not make that work available to learners.

Allow-only preserves existing defaults. The explicit default option replaces the selected language's default in checked books while preserving other allowed editions. The server applies the checked snapshot in one transaction, rechecks source eligibility, category membership, policy and catalog freshness, and rejects a stale review. A bad target rolls back the entire apply. New books and editions added later are unaffected.

The first review of a large category can take time. The app checks missing/stale edition catalogs with two requests at a time, shows progress, and permits cancellation before saving. Fresh catalog results are reused for one day. Successful empty catalogs have an explicit completion timestamp. Discovery requests fetch edition metadata only; they do not load passage bodies or create approval events. Provider failures leave affected books unavailable for the apply, with a retry option.

## Keep the screen during account checks

Supabase emits a session event when the browser becomes visible again. The previous navigation guard briefly treated the administrator as a learner while refreshing their profile, removing the admin route and returning them to the home screen.

The app now preserves the same-account admin screen during that pending check. A modal blocks interaction until account verification finishes; action authorization remains separate from preserving navigation. Successful revalidation keeps the selected book, tabs, filters, scroll components and unsaved draft mounted. Sign-out, an identity change, a failed profile check or a verified role downgrade still removes admin access. This change addresses ordinary program/tab switching, rather than persisting unsaved drafts through a full browser reload or an operating-system process termination.

## Deployment and validation

Migrations `20261222020000_bulk_library_editions.sql` and `20261222030000_bulk_edition_catalog_checks.sql` are applied to the authorized development project. The metadata-only `edition_catalog` action is deployed in `source-library`; generated client database types are updated. No new public table access is granted. Vercel needs a rebuild with the frontend commit.

Validation: **87 unit tests**, **199 database assertions**, TypeScript, ESLint, database lint and web/Android exports pass. Eight live API/browser checks cover canonical ordering, source hints, an initially empty bulk selection, individual/all-matching selection, desktop/mobile layout, explicit application and default assignment to Exodus only, preservation of an unsaved edition draft through the actual visibility/session/profile refresh flow, and a real role downgrade removing the admin screen. Screenshots were inspected at desktop and 390-pixel phone widths. Temporary accounts are removed and original work/edition decisions restored after acceptance checks.

Independent Docs and Material are untouched. Physical Android Expo Go interaction remains an owner check.

## Owner check

Allow and save the desired edition for Genesis, open the bulk review, choose Torah or Tanakh, and inspect the exact matches before applying. Test the equivalent flow with a saved Bavli edition. While editing a book's editions, switch programs and return; the same book and any unsaved choices should remain open after the account check.
