# Book approval and canonical filtered trees

December 24, 2026.

## Saving an edition approves its book

Saving at least one allowed Hebrew text or translation now also approves that book in the same database transaction. The rule applies to both an individual book's edition save and the bulk edition workflow. A single allowed language is sufficient; saving Hebrew does not authorize any English edition, or vice versa. Policy-blocked editions cannot grant book approval, and a failed save rolls back both decisions.

The top of the inspector now always shows book approval, the number of allowed editions, and **Approve book for learning** or **Remove book approval**. The control is available on every inspector tab, including mobile. Previously saved editions can be enabled by approving their book directly, without reselection. Existing saved decisions are not retroactively changed by the migration, preserving deliberate removals.

Removing book approval retains edition choices while blocking learner use. Explicitly saving allowed editions again approves the book again. Empty saves or removing all allowed editions do not grant book approval; a book with no allowed editions remains unavailable to learners even if its book approval is retained. Unselected/new editions remain unavailable, and previews still create no approval or accepted evidence.

This increment supersedes the earlier bulk workflow's rule that edition saves and book approvals required separate actions. The two server-side permission gates remain, but an explicit edition save now satisfies the book gate as well.

## Approved and Unapproved trees

All, Approved and Unapproved share the expandable category tree. Approved shows only approved works; Unapproved shows only unapproved works. Empty filtered categories are hidden. Expanded categories are retained when switching filters, with separate cached branches for each filter. Category checkboxes and counts reflect only the active filter, so they cannot silently stage changes to hidden books. Draft changes remain staged until Save work selections.

Filtering and canonical sorting happen before pagination. Free-text search and Needs review remain result lists, also sorted canonically. A selected work is refreshed directly by identity after saving, even when it leaves the active filter; its inspector remains open and shows its new approval.

Commentary works without their own order inherit the canonical position of the exact base book identified in Sefaria metadata. For example, Rashi on Genesis, Exodus, Leviticus, Numbers and Deuteronomy appear in that sequence. Numeric provider positions remain primary; unavailable ordering metadata falls back to title and stable identity.

## Deployment

Migration `20261223010000_book_approval_and_filtered_tree.sql` is applied to the existing authorized development project. It updates edition saves, adds base-aware ordering, adds a status argument to tree browsing, updates search ordering, and adds an admin-only selected-work summary. Generated database types are refreshed. Existing admin and service permissions are retained; no new direct learner access is granted. A frontend rebuild is required for the new controls and tree filters.

Validation passes: **88 unit tests**, **221 database assertions**, TypeScript, ESLint, database lint, and web/Android exports. Eight live API/browser checks cover canonical All/Approved/Unapproved commentary trees, the visible filtered hierarchy, saving Hebrew and English together with book approval and learner availability, the selected inspector surviving a filter transition, filtered category draft boundaries, repairing previously saved editions through the direct book control, and phone layout without horizontal overflow. The book control uses the latest known library revision while edition metadata refreshes, preventing an avoidable conflict immediately after Reload. Desktop and 390-pixel phone screenshots were inspected. Temporary accounts were removed and prior work/edition decisions restored; independent Docs and Material are untouched. Physical Android interaction remains an owner check.

## Owner check

For Rashi on Genesis with already saved Hebrew/English selections, inspect the work and use **Approve book for learning**. For future books, saving an allowed edition also approves the book. Switch between Approved and Unapproved and expand Tanakh → Rishonim on Tanakh → Rashi → Torah to check the canonical sequence and saved status. Try the same flow on Android with Expo Go.
