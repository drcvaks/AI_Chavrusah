# Shared edition index

December 24, 2026.

## Review uses stored matches

Apply edition across books now reads the shared, authoritative edition catalog in Supabase. Opening a scope no longer runs a browser loop requesting each book's edition metadata. Existing exact identity, current source-policy checks, book/edition approvals, default selection and atomic bulk-save rules remain in place.

The review displays index coverage and background progress. Missing/stale work is queued separately, and newly indexed matches appear every five seconds until the administrator selects books. Once a selection exists, polling pauses to preserve the reviewed snapshot. Reload index matches clears the selection and obtains a new snapshot. Refresh scope in background explicitly requests updated metadata without blocking review. Source Library also has a compact shared-index status and update control.

Verified metadata remains usable during refresh for up to 30 days; older or never-indexed targets cannot be applied. The refresher queues metadata older than seven days. Current policy and exact edition availability are still checked by the existing retrieval/publication paths. Inspecting a work reuses edition metadata verified within seven days while loading its chapter structure separately.

## Discovery and verification

The [official export index](https://github.com/Sefaria/Sefaria-Export) supplies discovery hints. Its filenames are sanitized and do not reliably preserve exact edition identity, language family or license. Import therefore stores only discovery records in a private table and uses them to prioritize refreshes. Merged files and blank sanitized filenames are skipped. Discovery never creates an authoritative edition, book approval or edition approval.

The background worker uses the [official Versions metadata endpoint](https://developers.sefaria.org/reference/get-versions) to populate the existing canonical edition records, preserving provider language, family, attribution and license. Export absence never proves an edition unavailable: every canonical catalog work is queued for authoritative metadata, including editions omitted from the export. Passage bodies are not downloaded by this process. A failed provider request retains the previous metadata. Successful empty catalogs are recorded as checked. Edition changes use the existing registration rules, including removing access to an edition that the provider no longer supplies.

Initial import loaded **11,762 discovery records** from the December 2 export. The first warm-up completed ten batches of 12 verified works without failures; coverage then stood at **811 of 6,677 works**, including **671 of 672 Tanakh works**. The remaining initial build continues independently in the background; it is not necessary to keep a browser or PowerShell window open. Books still waiting for metadata are identified in the review rather than assumed to have no matching edition. Coverage counts will change as work completes; unavailable provider records may need a retry.

## Background operation

The deployed edition-index-worker claims at most 12 works per call, with two provider requests in parallel and a global cap of 20 active leases. A private scheduler dispatches ready work every minute; daily maintenance queues missing or seven-day-old metadata. Invalid credentials are rejected before any provider access. A private random worker credential, service-only RPC grants, recoverable leases, bounded retries and backoff protect the queue. Late results from a replaced lease cannot publish. Indexing never grants learner access or changes source approval decisions.

The three `2026122501/02/03...` migrations are applied, the worker and cache-aware source-library function are deployed, and generated client types are refreshed. No new direct client table access is granted. Vercel needs the frontend commit to show the new status and refresh controls.

For developer maintenance, `npm.cmd run edition-index:sync` reloads the official discovery export and warms ten batches using existing authorized CLI access. `-- --batches 0` imports/queues only; another bounded batch count can be supplied. This utility keeps privileged credentials in memory and prints only counts. The automatic worker refreshes authoritative metadata independently of this optional discovery import.

## Validation

TypeScript, ESLint, **96 unit tests**, **246 database assertions**, database lint, and web/Android exports pass. Database tests cover private worker credentials, administrator boundaries, export hints not authorizing editions, recoverable/exclusive leases, stale-cache limits, failure retention/backoff, and unchanged book/edition approval rules.

The live acceptance run read **671 Tanakh targets in 566 ms**, and opened the full Tanakh review in **872 ms**, with **zero foreground per-book metadata requests**, including an eight-day-old cached target. These are observations from one run, not a latency guarantee. The eight acceptance checks also cover canonical trees, prior-edition hints, desktop/mobile bulk selection, explicit save/default assignment, preserved unsaved drafts on account revalidation, and role downgrade denial. Desktop and phone screenshots were inspected. Temporary accounts and review selections were cleaned up/restored after testing; independent Docs and Material remain untouched. Physical Android interaction remains an owner check.
