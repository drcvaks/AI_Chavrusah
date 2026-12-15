# Sefaria catalog and approval delivery

This records the December 8 delivery. Current browser, administrator samples and mandatory edition/default selection are documented in [the December 14 follow-up](Library-Browser-and-Editions-Report.md).

December 8, 2026. Catalog-first Milestone 4 increment delivered for owner review. Existing authentication, sessions, notes, mock policies and private saved evidence are preserved. No AI, voice or full citation-verification engine was added.

## What you can use

Source Library appears on the admin Home screen and in Admin workspace. It browses the cached real Sefaria catalog: **6,677 works and 1,275 category nodes** at the successful synchronization. Expand actual Sefaria categories, search Hebrew or English titles, filter approved/unapproved/needs-review works, inspect a work's authors, description, structural sections and title variants, and page through matching works. Results are limited to 40 rendered works per page; only expanded tree branches render.

Individual checkboxes stage choices. Category checkboxes stage all current descendant work IDs, with partial indicators and counts. Save applies the explicit IDs together. A selected category is not an ongoing grant to future works. New works stay unapproved; Needs review finds them. Mark reviewed without approval records an explicit negative decision. Changes remain a local draft until Save; Discard draft and reload clears it. A concurrent sync/policy/selection change produces a conflict rather than silently overwriting another administrator's work.

Synchronization is explicit, authenticated and server-side; opening the screen reads Supabase rather than downloading the full catalog again. Bounded staging batches avoid API payload limits; one transaction publishes the whole snapshot. Failure retains the previous visible catalog. Existing UUIDs and approval events survive ordinary metadata refreshes. Removed works become unavailable; reappearing or renamed works require review. New-work summaries and timestamps are retained. Cached detailed index metadata refreshes on inspection after seven days.

No real work is preapproved by the developer. Tests temporarily selected real works, then restored their previous selections. The first usable library is for the owner to choose.

## Approved source viewing

Open a learning session and choose Sefaria sources. Search selected works, choose an edition (searchable, paginated edition choices), enter an exact segment or section reference in Hebrew or English, and retrieve. The server resolves the reference's canonical work, checks positive approval and legacy exclusion/version controls before fetching text, and atomically checks again before returning accepted evidence. A commentary cannot borrow its base work's approval. Unknown references, a mismatched work/edition and empty text fail without inventing a result.

Each accepted hit preserves canonical reference, original version text/markup in provenance, plain display text, edition/language, source URL, license, retrieval time and the exact approval event. The viewer renders text, never provider HTML. Reopening saved passages checks current selection, active catalog membership and exclusions in the original learner/session context. Direct client text-column access remains denied. Original approval events remain historical evidence; removing a work blocks old text even though that historical event remains.

The existing mock provider and 60-minute mock ON_REQUEST permissions still work. Sefaria uses the additional mandatory positive gate. An old broad APPROVED policy cannot make an unselected Sefaria work available. Existing EXCLUDED overlays win. A Sefaria ON_REQUEST overlay remains blocked; extending the explicit temporary permission UI to live editions is deferred rather than silently allowing it. Advanced exclusions use exact `sefaria:work:<UUID>` keys shown in metadata, `sefaria/<encoded category path>`, `sefaria:author:<slug>` and edition keys shown with accepted evidence.

## Research and implementation map

All seven supplied official Sefaria URLs were reached. Some API/MCP URLs did not render in the web reader, but direct HTTP requests succeeded. Both MCP services accepted initialization, tool listing and a documentation/metadata call. No permanent Codex MCP connector was installed, and the app does not require one. HTTP behind our own policy boundary avoids unrestricted MCP tools bypassing approvals.

The [research and implementation plan](Sefaria-Catalog-Plan.md) records API/MCP capabilities, exact official references, schema decisions, current codebase assessment, implementation sequence, licensing notes and the deferred verification proposal. Mekoros's public site supplies no implementation/API contract in the reviewed pages; its search automation restriction was respected. A likely Jude repository was found, but no license was identified and no code was reused.

Changed areas: `source-library` admin screen and session Sefaria viewer; Home/Admin/session navigation; library domain/client services; shared normalizer, bounded provider and authenticated server handler; `source-library` Edge Function; source evidence types; generated database types; real metadata fixtures and unit/database/live tests; README and planning reports. Package versions and lockfile were not changed. Supplied Docs/Material remain untouched.

Applied forward migrations on the existing development project `mmkbwjprujnrvmryeapi`:

1. `20261208010000_sefaria_source_library`: catalog, memberships, approval audit, RPCs, RLS and positive evidence gate.
2. `20261208020000_batched_catalog_sync`: bounded uploads and atomic publication.
3. `20261208030000_catalog_api_safe_updates`: explicit update filters required by the hosted API session.
4. `20261208040000_library_evidence_integrity`: same-work approval foreign keys and preserved mock error contracts.
5. `20261208050000_lintable_catalog_publication`: private transactional publication rows, allowing static database lint to verify the importer.

Both server functions are deployed. Function-level JWT checking remains off for current key compatibility; each handler verifies the bearer token with Auth.getUser before data operations. Privileged import, policy and publication RPCs are service-role only; ordinary users cannot forge the actor, catalog data or approval event. API secrets remain server-side/in process memory.

## Validation

- Typecheck, lint and all 44 local tests passed (12 new library tests).
- All 119 hosted database assertions passed, including 26 new library assertions; fixture changes rolled back.
- Live library acceptance passed 20 assertions with a real catalog sync: authentication/admin boundaries, Hebrew/English identity, commentary/complex metadata, denial before retrieval, real approved Genesis 1:1 and Chullin 57a, original provider text/edition attribution, commentary mismatch, revocation of saved text and stale-save conflict.
- Existing 25 learning API and 25 mock source gateway checks passed.
- Database lint: no schema errors.
- Browser checks passed for category expansion/bulk approval/save, Hebrew search, individual removal/reapproval, commentary metadata, repeat sync preserving selections and a mobile-width approved Hebrew passage. No browser JavaScript errors were reported; desktop/mobile screenshots were inspected.
- Web and Android Hermes exports passed (approximately 1.5 MB web and 3.5 MB Android).
- Final cleanup query confirmed zero temporary catalog accounts, zero real approved works and zero pending import/publication rows. Approval audit events retain clearly named test attribution. A transient management CLI timeout during the first browser cleanup was recovered by targeting only that exact test administrator's selections; no owner data was reset.

## Owner checklist

1. Start/reload Expo, sign into your existing **app** administrator account, and open Source Library from Home. The new Supabase dashboard owner account is separate from this app login. The agent web preview runs at http://localhost:8086; your normal `npm.cmd start` uses port 8083.
2. Expand Tanakh. Select the **Torah** category checkbox, then Save library selections. It should select five current works. The parent Tanakh shows a partial state; commentaries remain separate.
3. Click Browse Torah, or the Torah category label. Search `Genesis`, then `בראשית`; both identify the same work. Inspect its metadata. Search Rashi on Genesis separately to inspect its author and base work without fetching unapproved text.
4. Uncheck one work and Save. Use approved/unapproved filters, reload, and verify persistence. For an unselected new work, Mark reviewed without approval removes it from Needs review after Save while retaining denial.
5. Synchronize the catalog. Selections should remain, counts refresh, and newly discovered works remain unapproved. Save or discard a draft before synchronizing.
6. Open one of your learning sessions → Sefaria sources. Find an approved work, select an edition, enter a precise reference (e.g. `Genesis 1:1` or `בראשית א:א`) and retrieve. Inspect Hebrew text, exact edition and attribution. For Talmud use a daf reference such as `Chullin 57a`; complex works require their named section.
7. Remove that work's approval, Save, return to the session and Recheck approved library. Reopening its saved passage should fail. Check the same flow on physical Android with Expo Go, including Hebrew rendering, edition filtering, keyboard and scrolling.

## Limits and next work

This increment implements exact-reference viewing, not full-text passage search or automatic related-commentary retrieval. Future search/link/MCP adapters must filter candidates by canonical work ID and call the same policy/publication boundary before any passage enters AI context. AI and source-sheet generation remain deferred.

Retrieval verifies an existing reference and edition; it does not prove a quotation's interpretation, settle a disputed reading or establish a practical conclusion. The proposed verifier separates reference existence, quote alignment, support/dispute assessment and learner review. It must use reauthorized evidence and preserve the learner's thesis.

Catalog identity is Sefaria's exact canonical title mapped to a stable local UUID. Provider renames are not guessed. Author metadata may be unavailable; the UI says so. Edition licenses are preserved, not replaced by administrator approval. Original text is retained in private evidence, while plain display normalizes HTML formatting; segment-level quote alignment is future work.

Already delivered bytes cannot be retracted; Recheck clears displayed text and revalidates future opens. Selection drafts are not autosaved. Physical Android acceptance remains with the owner; no local Docker test run is claimed. Historical dependency advisories were not re-audited or fixed through framework upgrades.

Stop for catalog/approval review before implementing full verification or the next AI milestone.
