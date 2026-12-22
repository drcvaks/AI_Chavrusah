# Canonical book order and edition review hints

December 22, 2026.

## Browse library

Direct works inside a category now follow Sefaria's catalog positions before pagination. Torah appears as Genesis, Exodus, Leviticus, Numbers and Deuteronomy. Prophets follows the provider's canonical sequence, starting with Joshua and Judges. Existing category headings and their sequence are preserved.

The cached catalog currently supplies scalar numeric `order` values. The database also supports numeric arrays for hierarchical ordering. Missing or malformed positions fall back to title and stable identity; they do not break browsing. No catalog resync is needed.

## Previously allowed editions

The Hebrew & translations list and the section reader's edition menu put matching editions already allowed for another approved book first. A compact badge names the origin, such as **Allowed for Genesis**. At most three book names appear, followed by a remaining count. The selected edition's reader control also shows the badge.

A match requires the exact version title, language and language family. The origin must be an active approved work with an active allowed edition; excluded or on-request origins do not contribute hints. Among equally familiar candidates, the current book's saved default and allowed alternatives retain priority, followed by TorahLM shortlist candidates and title.

These are review hints. Opening a book, sorting choices, previewing text or selecting a suggested edition never allows it or assigns a default for the current book. The administrator must explicitly allow/set default and save. Unsaved choices in another book do not generate hints.

## Deployment and checks

Migration `20261222010000_canonical_browser_and_edition_hints.sql` is applied to the existing development project. It changes browser ordering and enriches the service-only edition configuration; no new public table access or client grants are added. Existing Edge Functions pass through the added metadata without redeployment. Vercel needs a frontend rebuild to show the new badges.

TypeScript, ESLint, **84 unit tests**, **177 database assertions**, database lint and web/Android exports pass. Database tests cover canonical sorting, fallback positions, administrator boundaries, exact edition matching, origin revocation/exclusion and the absence of automatic target approvals. Eight live API/browser checks also pass: Torah and Prophets ordering, exact cross-book hints, browser book order, unchecked first-choice suggestions, section menu priority, mobile layout, and unchanged approval-event counts after preview. Screenshots were inspected at desktop and 390-pixel phone widths. Hosted checks use temporary accounts and restore the owner's prior selections. Independent Docs and Material are untouched. Physical Android interaction remains an owner check.

## Owner check

1. Expand Tanakh → Torah, then Prophets; verify the book sequence.
2. Explicitly allow and save a Hebrew or English edition for Genesis.
3. Inspect Exodus → Hebrew & translations, or open its section reader's edition menu. The matching edition should appear first with **Allowed for Genesis** while Exodus remains unchecked unless previously approved independently.
4. Preview the edition, then explicitly allow and save it if appropriate. Check the same menu on Android.
