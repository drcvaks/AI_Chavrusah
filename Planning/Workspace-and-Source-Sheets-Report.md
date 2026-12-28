# Learning workspace and private source sheets

December 28, 2026.

## Learning flow

The desktop workspace has a collapsible approved-library browser, source tabs and a reading area. On large screens, a source sheet can stay beside the reading area. On smaller screens the library chooser and sheet editor use the full screen. Reading remains bilingual side by side when there is enough room; narrower layouts stack the languages. Font size, language selection, formatted footnotes, evidence, saved passage history, chapter navigation and device-local reading positions remain available.

The browser navigates the approved catalog by category and subcategory, preserves canonical work order, and searches English or Hebrew titles and categories. Primary / Commentaries filters help narrow the view. The chooser has chapter/section chips, a search for distant sections, an exact-reference field, and only the editions allowed for that work. Approved works whose metadata names the selected work as a base appear as commentary choices. This same relationship supports commentaries on commentaries. A passage's linked commentaries can open directly in independent tabs, or expand for inline reading and collection; linked metadata still goes through the server's independent work and edition gates. No author or commentary is automatically approved by association.

Six simultaneous tabs remain the current limit. A learner can close tabs without removing sheet passages. Source selection does not create new permissions or change administrator choices.

## Collecting and printing

Each addressed passage has Select and Add to sheet controls. Several selected pesukim can be collected together; an inline commentary can also be collected with its own exact reference. Blank or unaddressed positions are not converted into invented quotations. Older or complex snapshots retain their whole canonical reference.

Source sheets are private account-level records, reachable from the reading workspace and My Learning. They are reusable across learning sessions. A sheet has a title, introduction, ordered source entries and separate learner notes. Entries can be moved or removed; explicit Save and revision checking prevent silent overwrites from another window. Switching sheets or closing through the editor prompts before discarding an unsaved draft. There is a practical limit of 150 entries per sheet. Duplicate collection of the same reference and the same exact source-hit IDs is skipped within that sheet.

Print / Save PDF reopens the saved sheet through the permission gate immediately before constructing the print document. Save edits first. Print supports both languages, Hebrew or English, includes exact references, edition/license attribution, emphasis and footnotes, and separates learner notes from quotations. Desktop uses a dedicated print frame without workspace controls; Android uses the SDK-compatible Expo Print module. The browser/native print dialog can produce paper or a PDF where the operating system provides it. The implementation follows [Expo Print documentation](https://docs.expo.dev/versions/latest/sdk/print/).

Group use in this increment means learning from the sheet or distributing a print/PDF. Live sharing, group editing and AI operations are deferred. Downloaded or printed copies are external snapshots and cannot be recalled after a future permission change.

## Authorization and storage

The two additive migrations create private source-sheet storage and owner-scoped RPCs, and extend approved catalog metadata with paths, base-work relationships and provider category positions. Existing work and edition approval logic is unchanged. They apply to the existing linked development project; no replacement Supabase project or source-library Edge deployment is required.

Only the authenticated owner can list, open or save a sheet. Direct table access is revoked and RLS is enabled. The server normalizes saved entries to UUID, reference, source-hit IDs and learner note, dropping any injected source text or arbitrary fields. Each new pointer must reference the owner's accepted Sefaria SourceHit, pass the current gateway, and identify either its actual canonical reference or a segment present in reliable aligned provenance. Hebrew and translation must belong to the same work and have different languages. Foreign-owner hits, fabricated segment addresses, repeated IDs and malformed inputs are rejected.

Sheets retain their pointers after a source is revoked so the learner can still organize their own work. Opening a blocked bilingual entry returns no source text in either language. The sheet shows an unavailable-source message. Printing refuses an incomplete sheet with blocked entries until those entries are removed or the administrator restores approval. An existing pointer does not authorize a new source or a new sheet. Authorization uses the original learning session associated with each source hit, preserving existing permission scope.

The sheet table contains no copied source text. Device storage remains limited to tab/navigation and edition metadata. Source sheet bodies and learner notes are not persisted in local browser storage. Views clear on backgrounding, focus changes and permission rechecks, and stale asynchronous responses are discarded. Original SourceHit quotations, provenance and source identities remain unchanged.

Formatted passages are indexed once per distinct authorized source hit in a sheet. Selection, display and print reuse that index instead of reparsing a complete section for every selected pasuk or every note edit.

## Verification

- TypeScript and ESLint checks pass.
- 130 unit tests pass, including exact-address collection, missing translations, metadata-only serialization, immutable reordering, safe print HTML, formatting/footnotes, revoked-source print refusal, and canonical multi-level browsing.
- The complete hosted database suite passes 272 assertions, including 26 new source-sheet assertions for ownership, revisions, forged references, foreign records, malformed data, revocation, and text-free storage. Every SQL fixture rolls back.
- The browser acceptance script passes 16 live checks on the exported app at desktop and 390 × 844 phone sizes. These cover real approved Genesis/Ramban retrieval, bilingual selection, notes/order, commentary tabs, footnotes, print-document contents, local-storage privacy, reload, unsaved-draft protection, mobile chapter navigation, revocation and My Learning access. Temporary accounts are deleted and original real-book/edition selections are conditionally restored afterward.
- Web and Android exports pass with the pinned dependencies and SDK-compatible Expo Print module. Physical Android printing remains an owner device check.

`scripts/test-hosted-workspace.mjs` requires an already linked development CLI, the existing `.env`, and `PLAYWRIGHT_PACKAGE` pointing to an independently installed Playwright package.json with Edge available. Build web, then serve it locally with `node scripts/serve-workspace-preview.mjs` in another terminal before running `npm run test:workspace:hosted`. `READER_PREVIEW_URL` can override the default local preview URL. The test explicitly targets the existing development Supabase project and temporarily uses its approved edition controls; do not point it at an unrelated production project.

## Owner checks

1. In Learning Sources, browse Tanakh → Torah and open Genesis. On a phone use Add source to open the full-screen browser.
2. Select two pesukim, Add selected to sheet, create a sheet and add the selection. Edit a learner note, move a source and Save sheet.
3. Open a linked Rashi or Ramban passage in its own tab, follow its available approved commentaries, and add an exact passage to the same sheet.
4. Print / Save PDF, checking Hebrew/English, emphasis, footnotes and reference attribution. Test the physical Android print dialog in Expo Go.
5. Return through My Learning → Source sheets. Check that the saved sheet remains across sessions and screen sizes.
6. Revoke a test edition in admin, reopen the sheet and confirm the source is hidden and printing is blocked. Restore the edition afterward if appropriate.

The frontend needs a new Vercel build after pushing the implementation. Existing environment variable names and publishable credentials remain in use.
