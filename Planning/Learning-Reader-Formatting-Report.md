# Shared formatting in Learning Sources

December 28, 2026.

## Reading experience

Learning Sources now uses the same FormattedPassage component as administrator section review. The main source tabs, expanded approved commentaries, and Source & evidence panel preserve source italics, bold Hebrew openings, paragraph breaks, serif reading fonts and blue bracketed footnote markers. Selecting a marker opens its original note; Footnotes expands the notes together beneath the passage.

The default reading size is 21, matching admin review. Aa controls continue to change size and language; the selected size also applies to inline commentaries and evidence. Desktop keeps Hebrew on the left and translation on the right. Narrow screens retain the existing stacked layout, with Hebrew-only and English-only choices available. Notes close without moving the reading position.

Tabs, separate chapter/reference state, device-local saved positions, chapter navigation, commentary expansion, opening a commentary in a tab, saved passage reopening, attribution and learning-note controls remain in place. The evidence panel still distinguishes source retrieval from interpretation; formatting does not add verification claims.

## Source integrity and compatibility

Formatting derives from the original markup already included in an authorized SourceHit's provenance, after existing retrieval/reopen permission checks succeed. No new provider call is needed for styling. The stored retrieved quotation, source key and provenance are not rewritten. Formatting is memoized per loaded hit rather than reparsed on every scroll update.

Existing canonical segment references and empty translation positions are retained. Exact commentary quotations, nested/offset-addressed text and snapshots without reliable segment addresses remain whole blocks at their existing canonical reference; no new verse addresses are invented. A request for evidence at a complete source's canonical reference can show that whole approved snapshot. An unrelated reference never borrows another segment's text.

Older passages without original markup retain readable plain text; missing italics or footnote structure is not guessed. Complex or unsupported markup falls back to plain text. Provider HTML is converted through the existing bounded, text-only formatter, with no injected HTML, provider CSS or executable attributes.

The tab store remains navigation/edition metadata only: it does not persist passage bodies, derived formatting or footnotes. Tab changes, access rechecks, screen lifecycle guards and failed authorization continue clearing displayed source content, including note panels. No database migration or backend deployment is required for this increment. Vercel needs a frontend rebuild.

## Validation

TypeScript, ESLint, **115 unit tests**, and web/Android exports pass. New tests cover immutable source/provenance data, formatted segment and whole-reference snapshots, preserved blank translations, canonical evidence lookup, legacy fallback, bounded markup handling, and excluding formatted text/notes from local storage.

Twelve live API/browser checks use real Genesis and Ramban editions with temporary administrator/learner fixtures. They cover authorized markup provenance, bilingual typography, note references 65/66, a longer footnote preserving actual scroll position, inline commentary formatting, nested evidence-note panels, independent commentary tabs, chapter navigation, scroll restoration after reload, navigation-only local storage, saved passage reopening, phone font/language controls, unchanged stored quotation/source identity, and revocation clearing text/notes and denying reopen. Desktop and phone screenshots were inspected. Temporary accounts and sessions were removed and the owner's book/edition selections restored. Independent Docs, Material and checking.txt remain untouched. Physical Android interaction remains an owner check.

## Owner check

Open Ramban on Genesis 1:3 in Learning Sources with the desired approved Hebrew and Chavel editions. Try [65] and [66], then switch tabs or open a related commentary. Source & evidence uses the same formatting and retains edition/license information. Use Aa for text size and language, and close Aa afterward for more reading space on a phone.
