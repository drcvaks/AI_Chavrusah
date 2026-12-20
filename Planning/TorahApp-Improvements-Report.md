# TorahApp-inspired source workspace

December 20, 2026. Implements the four improvements authorized after the [integration review](TorahApp-Integration-Review.md). The components are independently written for our Expo/React Native app; no unlicensed TorahApp UI code or experimental opinion-map annotations were copied.

## Administrator edition shortlist

Source Library → inspect a work → **TorahLM edition shortlist** imports only that exact work's edition metadata. The server records a snapshot, observation time, administrator, source URL and metadata digest. Subsequent opens reuse the snapshot; Refresh shortlist metadata explicitly obtains another one. Malformed responses fail without replacing saved selections.

Candidates match the current Sefaria work, language family and exact version title. A missing or ambiguous match is shown for manual review. Review opens the full-section reader with that candidate; it does not allow it or change a default. Shortlisted editions rise to the top of the reader's edition menu. The administrator still uses Allow / Set default / Save. Works and editions remain separate decisions. Absence from TorahLM is not presented as religious rejection.

Text continues to come from the selected exact Sefaria edition. TorahLM text is not ingested, avoiding the unresolved attribution discrepancy found during research. Current-policy exclusions still apply to all retrieval.

## Learner reading workspace

Open a learning session → **Sefaria sources** → **Add source**. Choose an approved work, a chapter/section or exact reference, and allowed Hebrew/English editions. Chapter search and a manual exact-reference field support both browsing and precise citations. Previous section / Next section use the provider's actual navigation metadata.

Up to six source tabs stay open, each with its own reference, editions and scroll position. Navigation metadata is stored on this device, scoped to the signed-in account and learning session; it is not cloud-synchronized. Retrieved passage bodies are never written into this tab store. Every tab reopening reauthorizes its saved SourceHits on the server. Rechecks, screen refocus and app resume clear displayed text while access is checked again. Failed access keeps the tab available for changing its source settings, but does not display the blocked passage. Out-of-order responses cannot populate another tab.

The reading toolbar keeps chapter navigation close and places font/language/edition settings under **Aa · Options**. Desktop places Hebrew left and English right. Narrow screens stack the two languages for legibility, with Hebrew-only and English-only modes available. Saved passages are in a separate panel rather than occupying the bottom of every reading session.

## Inline approved commentaries

Each verse/segment has a collapsed **Commentaries** control. Expanding it requests only connected-reference metadata from Sefaria (`with_text=0`, no sheets). The server resolves actual canonical work titles and returns only commentaries with their own current work approval and permitted editions. A base text's approval never authorizes its commentators.

Expand a commentator to retrieve exact approved text inline, with attribution and evidence controls. Two linked references load initially; More loads additional references. Open in a tab keeps the commentary available beside the base text's tab. Revoking a commentary edition removes it from linked choices and blocks reopening its saved passages. A short bounded retry handles transport failures for read operations; denials and source publication are never automatically retried.

Canonical segment references are preserved with newly retrieved flat sections, retaining empty translation positions. Unexpected nested/offset addressing and older saved text use a whole-reference block rather than invented verse addresses. A source without exact segment metadata is not presented as a verse-specific quotation in the evidence panel.

## Source and evidence panel

**Source & evidence** opens the selected reference's exact retrieved quotation, edition, language, license, retrieval time and provenance. Original Hebrew/Aramaic and translation are identified separately. The panel states what was checked—retrieval of that source/edition under permissions—and distinguishes it from interpretation, disputed meaning or a practical conclusion.

**Write a learning note** opens the existing human-authored note flow linked to the session. It does not insert an AI claim, upgrade an interpretation to verified, or rewrite the learner's thesis. The full citation/interpretation verifier and automated opinion maps remain future work.

## Deployment and validation

`20261220010000_reader_workspace_support.sql` adds administrator-only metadata snapshots and a service-only connected-work policy function. No direct learner access to these privileged tables/RPCs is granted. The migration is applied and the source-library function is deployed on the existing development project. Database types are regenerated.

Validation passed: **79 unit tests, 159 database assertions, and 22 live API/browser acceptance checks**. These cover metadata identity, ambiguous matches, approval isolation, reference alignment, tab persistence without passage bodies, safe read retries, administrator boundaries, independent commentary editions, session ownership and revocation. Browser checks against real Genesis/Rashi data cover bilingual layout, inline commentary, evidence details, tab switching, actual scroll restoration after reload, chapter selection on mobile and revoked-tab denial. TypeScript, ESLint, database lint and web/Android exports pass. Physical Android Expo Go interaction remains for the owner to assess.

Tests use temporary accounts and restore the owner's prior work/edition decisions. Final cleanup confirmed zero temporary reader accounts, five owner-approved works, and zero allowed editions, matching the prior selection state. Independent Docs and Material remain untouched. No source is automatically approved by this increment.

## Owner check

1. In Source Library, inspect Genesis and open the TorahLM shortlist. Preview the editions and explicitly save the ones you want learners to use.
2. Approve any desired commentary work separately, inspect its editions, and save at least one allowed edition. An approved Genesis alone will not expose Rashi or Ramban.
3. In a learning session, open Sefaria sources. Add a chapter, expand Commentaries under a verse, and open a commentator in another tab.
4. Switch tabs, navigate chapters, refresh, and check that each tab keeps its place. Open Source & evidence to inspect the quotation and attribution.
5. Try the same flow on Android with Expo Go. Reading positions are device-local; after a permission change, use Recheck approved library under Aa · Options.
