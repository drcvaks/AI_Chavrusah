# Universal chapter, commentary and daf selection

The shared learner section picker now includes every choice at the current catalog level, with no Previous/Next choice pages. This applies to primary-book chapters, commentary chapters and their nested verse/section groups, Talmud daf sides, complex work nodes, and the passages already loaded in the reading navigator.

For up to 80 choices, the full grid appears together and uses the surrounding page's natural scrolling on a small screen. More than 80 choices use a bordered, scrollable grid capped at 420 pixels or roughly half the available screen height. Every choice remains in the grid; nothing is omitted or moved behind a page button. Native nested scrolling is enabled.

Search remains above the grid, with counts showing matching versus total choices. Clear filter restores the full current level. Show current selection narrows a long level to its selected chapter, daf or passage without opening it or fetching source text. Nested groups retain Back and All sections controls, so the learner can return to the book's root without repeatedly backing through levels.

Daf sides keep provider addresses and canonical order, including 2a/2b. The count and placeholder identify daf sides when that addressing appears in the supplied catalog. Commentary gaps are preserved. Complex works follow their real section tree; numeric ranges and missing sections are never invented.

The change is shared between the book chooser and the reader's chapter/passage navigator. It does not modify administrator approvals, allowed editions, the authenticated library services, source gateway, or database policies. Text remains available only through existing approval enforcement.

## Verification

Type checking, targeted ESLint, web and Android exports, and all 160 unit tests pass. Added coverage preserves long daf lists, large commentary chapters with gaps, and deep complex-work ancestry. The dedicated hosted browser check exercises actual Genesis, Rashi on Genesis, and Berakhot metadata, using temporary test approvals that are restored in cleanup. All 16 dedicated browser checks pass, including every supplied commentary section, the complete ordered 125-side Berakhot grid, filtering/current selection, and scrolling to the final daf on a phone. Physical Android scrolling and keyboard behavior still require device testing.

Run `npm run test:section-picker:hosted` with PLAYWRIGHT_PACKAGE pointing to a separately installed Playwright package and the web export served on port 8091.
