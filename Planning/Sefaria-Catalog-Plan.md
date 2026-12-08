# Sefaria catalog implementation plan

December 8, 2026. Authorized scope: catalog import, administrator selection and filtering, and policy-controlled exact source viewing. Preserve existing notes/auth/mock controls. Stop before AI or full citation verification.

## Research and decisions

All seven supplied official links were reached using HTTP where the web reader could not open an API/MCP response. Both MCP endpoints accepted initialize, tools/list and metadata/documentation calls. These were temporary research clients, not a permanent Codex connector installation.

The Developers MCP describes and executes API requests. The Texts MCP exposes retrieval/search/link/metadata tools. The official server uses FastMCP, primary Streamable HTTP and a legacy SSE transport; its repository is MIT licensed. The app will call documented HTTP APIs behind its own authenticated gateway, never hand unrestricted MCP retrieval to an AI. [Official MCP repository](https://github.com/Sefaria/sefaria-mcp), [MCP guide](https://developers.sefaria.org/docs/the-sefaria-mcp).

The table of contents endpoint is intended to be cached. `include_authors=1` supplies available author metadata without thousands of index requests. Final validation found 6,677 distinct works and 1,275 categories, including four empty categories without a contents array. The earlier quick count mistook those empty categories for work entries; it did not establish duplicate actual works. The normalizer nevertheless preserves multiple placements of the same exact canonical title, as tested. Never merge by fuzzy English/Hebrew strings. Fetch `/api/v2/index/{title}` only for details, aliases and simple/complex schema inspection. Preserve the full schema tree for works such as Pesach Haggadah; commentaries are separate works requiring their own approval. [Catalog API](https://developers.sefaria.org/reference/get-index), [complex schemas](https://developers.sefaria.org/docs/the-structure-of-a-complex-text).

Sefaria's public read endpoints do not require a key. Texts v3 supports explicit edition and language. Version-level attribution/license metadata must accompany retrieved evidence; selecting a work is not a license grant. The frontend toolkit is experimental and primarily browser components; native Expo UI avoids automatic client fetches around our server policy. [API introduction](https://developers.sefaria.org/reference/getting-started), [texts v3](https://developers.sefaria.org/reference/get-v3-texts), [toolkit](https://sefaria.github.io/sefaria-frontend-toolkit/).

## Existing architecture

Reuse verified GLOBAL_ADMIN guards, authenticated Edge handlers, Supabase RPC permissions, policy revision locks, private accepted text and current-policy rechecks on reopening. Existing mock rules and tests remain operational. Positive Sefaria approval is an additional mandatory gate: an old broad APPROVED rule cannot expose an unselected work. EXCLUDED still wins; real ON_REQUEST overlays remain blocked unless a later explicit permission flow supports them.

## Schema

- `library_works`: stable local UUID per exact canonical title, Hebrew name, author metadata, descriptions, active/sync timestamps, cached index metadata, current approval-event ID.
- `library_categories` and `library_memberships`: actual hierarchy, bilingual category labels and ancestor memberships for indexed filtering and counts.
- `library_approval_events`: append-only per-work decisions, administrator attribution and selection batch/revision. Category selection materializes the current work IDs rather than creating an open-ended category grant.
- `library_sync_runs`: successful synchronization counts/timestamps, new-work summary and actor. Sync never grants approval. Removed works fail closed; renamed titles appear as new, requiring review rather than guessing identity.
- Extend accepted SourceHits with work and approval-event IDs. Existing policy-rule IDs remain for mock/legacy overlays; a Sefaria approval event can authorize a hit on its own. Reopening checks current approval, active catalog membership and exclusions.

## File map and execution

1. Shared Sefaria normalizer/provider modules and real-response fixtures/tests: strict catalog parsing, category deduplication, alias metadata, bounded official-only requests and reference/edition validation.
2. Forward Supabase catalog migration: RLS, immutable approval audit, atomic sync, admin paged browser/counts, explicit-ID selection save and service-only policy/publication RPCs.
3. `source-library` Edge Function: Auth verification, admin-only sync/details, policy-controlled exact retrieval; preserve `source-gateway` mock routes.
4. Domain/client services plus `source-library` admin screen: expandable tree, Hebrew/English search, approval/review filters, staged checkboxes, bulk current-category selection, Save/reload, sync summary and metadata inspection. Render only a page of works and expanded tree branches.
5. Session Sefaria source screen: approved work selection, exact reference, selected edition, accepted evidence and current-policy reopening.
6. Deploy to the existing authorized development project; refresh database types; run unit/database/live policy checks, browser acceptance, lint/typecheck and web/Android exports. Report limits and owner checklist.

## Verification architecture, deferred

A future verifier receives only reauthorized SourceHit IDs and exact editions through SourceGateway. Separate existence/reference resolution, quotation alignment, evidence/interpretation analysis and disputed/unsupported conclusions. A quotation match cannot establish an interpretation. Preserve USER/AI/SOURCE attribution and the learner's thesis; do not silently rewrite notes.

The official MCP's metadata/name/structure/link patterns inform adapters without copying its unrestricted search flow. A likely Jude candidate is [GilCaplan/JudeTheJudaicChatBot](https://github.com/GilCaplan/JudeTheJudaicChatBot); the supplied instructions do not identify its exact repository. Its public README describes retrieval, relevance filtering and cited synthesis, which does not itself establish claim verification. GitHub's license endpoint returned 404; no code or dataset was copied. Confirm the intended project and licensing before reuse.

[Mekoros's public homepage](https://www.mekoros.com/) describes checking results against primary texts, but does not publish a verification algorithm or integration API there. It explicitly prohibits automated/scripted searching, including by AI agents. Only public informational pages were read; no searches or private endpoints were exercised and no proprietary implementation is assumed reusable. The independent verifier proposed above needs no Mekoros dependency. Full verification implementation remains deferred until catalog acceptance.

## Risks/defaults

Canonical titles are Sefaria's public identities, not permanent immutable provider IDs. Local UUIDs survive updates of the same title; renames require manual review. A failed or suspiciously truncated sync leaves the previous catalog intact. Every new work starts unselected, including additions to previously selected categories. Existing approvals survive ordinary metadata syncs. No real works are preapproved by the developer. Search/filtering is metadata-only; unapproved Torah passages are not fetched into app context.
