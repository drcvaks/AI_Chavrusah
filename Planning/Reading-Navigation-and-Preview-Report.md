# Reading navigation and sheet preview

December 30, 2026.

## 1. Keep the learning workspace visible

The source chooser is embedded below the learning header and tabs instead of opening a full-screen modal. Choosing Rashi, browsing another approved work, or changing editions keeps the existing source tabs accessible. The chooser has its own scrolling area. Mobile source sheets and preview also stay below the same tab strip. Selecting a tab returns directly to its reading area.

The compact passage bar uses previous/next arrows, the current reading reference and an expandable navigation menu. Long commentary titles stay in their tabs; on phones the passage bar shows the shorter chapter/verse address. Active and expanded states are supplied to web accessibility attributes as well as native accessibility state.

## 2. Organize commentaries by chapter

The chapter chooser retains Sefaria's actual ContentSection tree. Rashi on Genesis appears as expandable chapter groups with the available verse sections underneath. It preserves original order and omissions rather than inventing entries for verses without commentary. Searching for a later passage keeps its ancestor chapter visible. The same component handles ordinary chapter lists, Talmud daf sides and complex section trees.

The source chooser selects a section and editions before opening. The reading-bar menu jumps directly to a section or to an exact addressed passage already loaded in the current reading section.

## 3. Ten tabs

The former six-tab limit was an initial interface limit, not a source-policy restriction. The limit is now ten, shared by UI controls and persisted-state parsing. Tabs have independent editions, reading windows and positions. Duplicate stored tab identities are rejected. Closing the active tab selects a neighboring tab.

Open for later in the chooser and New tab beside a passage add an inactive tab without moving the active reading position. The selected tab scrolls into view when activated. An eleventh tab requires closing an existing tab.

## 4. Continuous reading and navigation

An exact reference opens the containing provider section and places the learner at the selected passage. This lets a learner scroll through adjacent pesukim or comments instead of repeatedly opening single quotations. Short sections automatically fill the viewport with adjacent approved sections so there is room to scroll. Scrolling near the bottom requests the next section through the same approved-source gateway. Scrolling back to the top after moving down can prepend the previous section; a Load previous section above control is also available.

The active reading window holds at most eight sections. Neighbor references come from actual catalog sections, so commentary gaps are skipped without making up verse addresses. When a section leaves the window, scroll compensation keeps the learner's visible passage in place. A selection in a section that would be removed pauses further window advancement until the selection is collected or cleared. Font, language, evidence, inline commentary and source-sheet collection controls remain available. Previous/next passage arrows and the expandable menu provide direct navigation without replacing the tab bar.

Only references, source-hit IDs and reading positions are stored locally. Restoring a window reopens its source records through current permissions. New sections are fetched with the exact editions selected for that tab. Stale replies cannot enter another tab, and an access failure clears the displayed source window. No new approval, edition fallback, local text cache or offline library is introduced.

## 5. Sheet preview and clean printing

Preview sheet opens a read-only view of the sheet's title, introduction, source passages, learner notes and expanded footnotes. It refreshes source access before displaying the preview. Draft title/note/order changes can be previewed; save them before printing. The preview uses the approved source records, with ordinary edit controls removed.

Show edition names controls preview and print. Turning it off removes repeated edition titles such as Metsudah or Chavel from the learning presentation. Exact canonical references remain, the print keeps compact provider/license credit, and the stored source IDs, edition attribution and provenance remain intact. Print rechecks access again; hiding names never bypasses a blocked source. Preview shows an unavailable-source message for revoked material.

Desktop preview uses the main workspace area so Hebrew and translation can be read side by side. Phone preview stacks the languages and keeps the learning tabs above it. Existing HTML escaping, footnote formatting, learner-note separation and source-sheet privacy are unchanged.

## Verification and owner checks

TypeScript checks, lint, 145 unit tests and all 22 live navigation/preview checks pass. Web and Android exports succeed. The browser harness creates temporary accounts, restores original Genesis/Rashi/Ramban approvals and edition selections, and deletes its accounts afterward. It verifies actual phone tab coordinates, not just DOM visibility.

Unit coverage includes provider section lookup, nested chapter filtering, ten independent tabs, duplicate identity rejection, bounded text-free reading-window persistence, clean print output and revoked-source refusal. Browser checks cover actual Genesis, Rashi and Ramban retrieval, fixed tabs, background opening, scrolling, reload, navigation and preview/print permissions.

To test manually, open Genesis, choose Rashi through Add source, expand a later chapter and use Open for later. Select that tab and scroll through the available comments. Use the passage-bar menu to jump, then collect a passage and open Preview sheet. Toggle Show edition names and check the print result. Repeat on a phone. Physical Android scrolling and the system print dialog remain device checks.

This increment needs a frontend rebuild. No SQL migration, changed Supabase credentials or Edge Function deployment is required.

The hosted test is `npm run test:navigation:hosted`, using the same local preview, linked CLI and separate Playwright setup documented in the [workspace report](Workspace-and-Source-Sheets-Report.md).
