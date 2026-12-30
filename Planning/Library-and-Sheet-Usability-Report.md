# Library navigation and source sheet usability

## Stable learning workspace

The learner workspace keeps one approved-library browser mounted. Selecting a work updates the center chooser while preserving the browser's search, category path, filter, and position. The chooser no longer creates a second browser or moves the left column. Reading tabs and the passage bar stay in place; reading controls are disabled while the chooser or a full sheet is open.

At widths of 760 pixels and above, the library remains a left column unless explicitly hidden. Narrow screens have an always-available Library button opening the same browser as a drawer below the tab bar. Choosing a work closes the drawer. Resizing does not reset the browser filter. Commentary tabs remain independent; linked scrolling was deliberately left out at the owner's request.

## Compact chapter and verse selection

The source chooser shows the English and Hebrew work titles once. Chapters and sections appear in a boxed grid with at most 24 choices per page, in the original catalog order. Commentary chapters open a single level of available verse sections, with a Back control rather than nested long lists. Search operates on actual catalog sections. Missing commentary verses are not invented.

The passage bar uses the same selector, with separate chapter/section and current-section passage modes. Exact references, independent Hebrew/translation choices, Open source, and Open for later remain available. The continuous reading window and ten-tab limit are unchanged.

## Explicit collection destination

Adding one or several passages opens a destination picker every time. Sheets sort by most recent update, newest first; the latest is selected by default and marked Most recent. Confirmation waits for the fresh list. The learner can select another sheet or name a new one before saving.

Collecting to another sheet keeps an existing unsaved draft. Collecting to the current draft explicitly says Save changes and add passages. Cancel returns to the original editor. Duplicate exact passage/edition pointers are skipped, and the server still validates source identity, authorization, and expected revision.

## Preview and editor return

List, editor, preview, and destination selection are separate states. Close preview returns to the same sheet editor, retaining draft notes and scroll position. All sheets remains reachable; the workspace Source sheets button opens the menu instead of toggling the pane away. Return to current sheet keeps a draft intact, and switching to a different sheet still protects unsaved changes.

The sheet container stays mounted when changing between the docked editor and wider preview. Editor scroll tracking pauses during source permission refresh and restoration. Save, Preview, and Print stay in the pane header so they are reachable while reading a long sheet.

Show edition names is a visible checkbox, unchecked initially. Its choice applies to the editor, preview, and print. References and source formatting, including Hebrew styling, italics, and footnotes, remain. Hiding edition titles does not remove required attribution from the generated print document.

## Authorization and persistence

No database schema, policy, or Edge Function changes are required. Only administrator-approved works and editions are retrieved through the existing gateway. Sheet opens, previews, and printing recheck current permissions. Revoked entries have no source text or footnotes. Client entry pointers must match the authorized sheet snapshot before text renders. Sheets keep pointers and learner-authored notes rather than copied quotation bodies.

Drafts remain in memory during these navigation flows; they are not crash-recoverable until explicitly saved. Phone browser checks and an Android export verify layout and compilation; physical Android touch, keyboard, and printer behavior still need device testing.

## Verification

- TypeScript check and ESLint passed.
- All 147 unit tests passed, including newest-first ordering without mutating the input list.
- Web and Android exports passed.
- Hosted navigation acceptance passed 23 checks covering continuous scrolling, window bounds, restored positions, ten tabs, independent commentary, clean printing, phone layout, and source revocation.
- Hosted usability acceptance passed 28 checks covering stable layout/filter state, compact chapter selection, explicit sheet destinations, unsaved drafts when collecting elsewhere or canceling, default checkbox state, preview draft/scroll return, reachable sheet menus, phone resizing, footnotes, printing, and revoked-source removal.

The browser scripts use temporary development accounts and restore original book/edition selections in their cleanup. No real user's credentials or source sheets are changed. Run the new flow with `npm run test:usability:hosted` after setting PLAYWRIGHT_PACKAGE to the separately installed Playwright package path and serving the web export on port 8091.
