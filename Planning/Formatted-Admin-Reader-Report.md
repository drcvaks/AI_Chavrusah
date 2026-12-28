# Formatted administrator passage reader

December 28, 2026 (UTC).

## Reading presentation

The administrator section reader now preserves source italics, bold emphasis, paragraph/line breaks, underlines and ordinary superscripts. Hebrew keeps its vowel points and right alignment. Reading text uses serif fonts, more line spacing and wider internal padding; toolbar fonts and edition controls retain their existing appearance. The default reading size is 21, with the existing Smaller/Larger controls retained.

Sefaria footnote markers such as 65 and 66 appear as small blue **[65]** and **[66]** markers, separated from the prose. Their bodies are no longer concatenated into the surrounding sentence. Selecting a marker opens that exact note in an immediate reference panel; closing it returns to the same reading position. **Footnotes (N)** also expands the original notes beneath the passage. Nested emphasis and paragraphs inside notes are preserved. Markers without supplied bodies remain visible, and orphan note bodies are retained with a neutral Note label rather than an invented reference number.

This increment updates administrator section previews. It preserves original segment positions, translation gaps, selected editions, attribution and licenses. Formatting does not validate cited references or turn a preview into accepted learning evidence.

## Safe structured data

The server converts provider markup into bounded paragraph/run/note data. React Native renders text with a small allowlist of emphasis styles; provider HTML, URLs, scripts, event handlers and CSS are never inserted into the browser or a WebView. Hidden/executable content is removed; entities decode once. Size, nesting and node-count limits bound parsing. Literal angle brackets remain text.

The review retains a readable plain-text representation, including bracketed notes at the end, for older clients. Access checks still occur before and after retrieval. If a column becomes blocked, its entire segment collection, including rich formatting and notes, is removed. No database migration or source permission change is required. The source-library Edge Function is deployed; Vercel needs the frontend commit to display the new reader.

## Validation

TypeScript, ESLint, **108 unit tests**, and web/Android exports pass. New tests cover exact marker/body pairing, nested emphasis, Hebrew vowel points, paragraph boundaries, missing/duplicate/nonnumeric note labels, unsupported/executable markup, entity decoding, bounded parsing, and removing formatted prose and notes together on access revocation.

Six live API/browser checks use the exact Ramban on Genesis 1:3 editions shown by the owner. They verify preserved italic quotations and Hebrew bold, references [65] and [66] in their own note panels, an expandable notes appendix, desktop and phone-sized English reading, no horizontal overflow, reading-position preservation, and unchanged book/edition approval-event counts. Screenshots are inspected. Temporary administrator accounts are removed afterward. Independent Docs and Material are untouched; physical Android interaction remains an owner check.

## Owner check

Open Ramban on Genesis 1:3 with the Sefaria Vocalized Hebrew edition and Chavel translation. Check the italic quotation runs, paragraph breaks and blue note markers. Open [65] and [66], close the panels and continue reading. Use Footnotes to show all notes together. On a narrow screen, English only gives the translation the full reading width.
