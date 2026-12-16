# Library browser and edition controls

The December 16 [admin section reader report](Admin-Section-Reader-Report.md) describes the current full-section bilingual review UI. This report preserves the earlier quote-sampling implementation and its validation.

December 14–15, 2026. Follow-up to the owner's catalog review: show works inside categories, replace the long card list with a selected-work preview, expose actual contents/samples, and restrict Hebrew/translation editions independently of work approval.

## Behavior

The desktop Source Library uses a compact left browser and a right preview. Expanding Tanakh → Torah reveals Genesis, Exodus, Leviticus, Numbers and Deuteronomy with individual approval checkboxes. Other branches load direct work children on demand and page larger lists. Search and approval filters use compact rows; descriptions appear only for the selected work. Mobile uses the same browser and a selected-work detail view with a Back to library browser button.

The selected work has Overview, Chapters & sections, and Hebrew & translations tabs. Contents use Sefaria's actual Shape API: chapter/segment counts for Tanakh, retained daf offsets for Talmud, nested commentary sections and named sections for complex works. Selecting a section sets an exact sample reference; it does not invent a source or automatically retrieve text. Individual editions can have gaps even when work-level structure reports content.

## Edition policy

Work approval no longer approves all editions. The administrator chooses allowed editions for each work, with at most one default per language family. Hebrew and English have separate choices. Setting a default also allows that edition; alternatives may be allowed without being the default. Unselected and newly discovered editions remain unavailable. Refreshing metadata preserves selections; disappearing/reidentified editions fail closed.

Existing work/category approvals were preserved. No Hebrew text or translation was selected on the owner's behalf. Previously accepted passages now require current edition approval as well as current work approval before reopening.

The learner sees only allowed editions, starts with the chosen Hebrew default when available, and can switch directly to the English default. Forging a request for another edition is denied on the server before passage retrieval. Publication and reopening use the same edition-aware policy gate; removing an edition blocks its saved text without removing other allowed editions of the work.

Use edition notes, original source/license metadata and samples to decide which text to allow. The app does not recommend a publisher or infer the owner's preferred nusach/translation. Settings are per work: choosing editions for Genesis does not silently apply them to Exodus or future works.

## Administrator samples

An explicit authenticated administrator preview can inspect a not-yet-approved work/edition. This separate operation is labeled ADMIN PREVIEW / administrator review. It does not approve anything, create a SourceHit, grant learner permission or become accepted AI evidence. Learners cannot call this route. Global EXCLUDED and ON_REQUEST restrictions block samples as well. The server checks permission before fetching and before returning text.

Samples retain exact edition/reference attribution and render plain text rather than provider HTML. A sample is limited to 20,000 display characters; enter a smaller exact segment for a large section. Full citation-verification and AI milestones remain deferred.

## Implementation and deployment

- `20261214010000_explicit_library_editions.sql`: edition metadata and decision events, admin save/default validation, leaf work browsing RPC, selected-edition filtering, central policy gate and privileged preview authorization.
- `20261214020000_edition_selection_variable.sql`: corrects a SQL record/alias ambiguity found by database tests; applied migration history was preserved.
- `20261214030000_edition_evidence_guard.sql`: validates accepted evidence against the exact allowed edition and its decision event; an empty metadata-only version key cannot publish text.
- Updated the authenticated source-library Edge Function, bounded Sefaria provider, generated database types and client services.
- Added contents normalization, a selected-work inspector, responsive navigation and learner default selection. Web checkbox/default controls explicitly expose checked/disabled states to assistive technology. No dependencies or lockfile versions changed.
- Private notes, original work approvals, supplied Material and independent Docs were preserved.

Official references: [Shape API](https://developers.sefaria.org/reference/get-shape), [edition metadata](https://developers.sefaria.org/reference/get-versions), [exact v3 edition selection](https://developers.sefaria.org/reference/get-v3-texts). Actual Genesis, Chullin and Pesach Haggadah shape responses are test fixtures; commentary contents were checked against the live API too.

## Verification

- 51 local tests passed, including seven new contents/default/preview boundary tests.
- 143 hosted database assertions passed, including 24 new edition assertions; fixtures rolled back. Tests cover no automatic approval, separate defaults, stale/invalid saves, direct-write denial, new-edition denial, selection preservation, exclusion precedence and cached-text revocation.
- Updated live library suite passed 26 assertions using real Hebrew text, explicit samples, canonical references, approved edition filtering, forged edition denial and cached-text revocation. Temporary selections are restored and test users removed.
- Schema lint passed with no errors.
- Browser acceptance passed: Torah exposes its five work rows, selecting a name opens one right-hand preview, work approval changes refresh edition revisions, actual contents/samples load, separate Hebrew/English defaults save, the learner switches defaults, and edition-only revocation blocks saved text. No browser JavaScript errors or mobile horizontal overflow were reported. Desktop, sample, edition-selection and mobile screenshots were inspected.
- Final cleanup confirmed zero temporary test accounts, the original five approved works, and zero allowed editions left by tests. The owner chooses the real editions; no personal document was modified.
- Final typecheck, lint, 51 unit tests, web export and Android Hermes export passed. Physical Android acceptance remains with the owner.

## Owner checklist

1. Reload the app and open Source Library. Expand Tanakh, then Torah. Five books should appear below Torah; click Genesis to open its preview on the right.
2. Review the description, then Chapters & sections. Genesis should have 50 chapter entries with verse counts. Commentary and complex works show nested/named sections. On mobile, use Back to library browser to change works.
3. Open Hebrew & translations. In Hebrew, find the edition you want. Use About edition for notes/source details, or Sample to inspect it without approving it. Select a section or enter an exact reference, then Load sample.
4. Choose Use as default hebrew on your preferred text. Switch to English and choose your default english translation. Each default becomes allowed; leave unwanted editions unchecked. Save edition choices. Repeat for each work you want to configure.
5. If a work is not yet approved, first check it in the browser and Save work selections. Work and edition saves are separate. Save/discard edition changes before switching works; save/discard work changes before editing editions.
6. Open a session → Sefaria sources. The Hebrew default should be selected automatically, with a Default english switch when configured. Change edition should contain only allowed alternatives.
7. Remove one edition in Source Library and Save. Its saved passages should fail to reopen while another selected edition remains available. New editions found on later inspection must remain unselected.

Physical Android testing remains with the owner. Unsaved choices are local drafts. Already delivered bytes cannot be remotely erased, but all subsequent retrieval/reopening is rechecked. This delivery stops at catalog/content/edition review; it does not add AI, source sheets or interpretation verification.
