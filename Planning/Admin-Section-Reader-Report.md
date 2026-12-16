# Administrator full-section reader

December 16, 2026. Builds on the selected-work catalog and edition controls. This increment serves administrator review; the learner's future multi-source workspace remains separate.

## Review workflow

Open Source Library, inspect one work, and choose **Section reader**. Select the Hebrew text and English translation independently. The initial Hebrew candidate is a saved default or an available review candidate; English starts at the saved default or remains unselected. Previewing a candidate does not allow it for learning.

The reader displays a complete bottom-level section with numbered, aligned rows: Hebrew on the left and English to its right. Each column names the exact edition. Missing translation positions remain empty, and another edition never fills gaps. Plain text removes provider markup and decodes spacing and numeric character entities.

Use the current reference button to open a searchable chapter/section menu, or move with Previous section / Next section. Named sections and daf references use the existing Sefaria Shape metadata. **Focus reader** expands the review into a dedicated screen. Menus share that screen's overlay so they remain usable inside focused mode. Both languages, Hebrew only, English only, and text size controls support different screen sizes. The text scrolls within the section with sticky edition headers.

Allow reviewed Hebrew/English editions, set their defaults, and save from beside the reader. Setting a default also allows that edition. Saving keeps the selected chapter and candidate editions. Switching inspector tabs preserves the chapter. Changing to another work begins that work's review. Choices are explicit drafts; save or discard them before selecting another work. Work approvals and edition permissions remain separate.

## Server and policy

The authenticated `review_section` action is administrator-only. It resolves a canonical whole-section reference belonging to the exact selected work, then fetches each exact edition through Sefaria's v3 Texts endpoint with `fill_in_missing_segments=0`. A wrong edition, wrong work, nested unexpected text structure, or unavailable column produces an error rather than a substitute translation. A failed column does not discard the other permitted column.

`20261216010000_admin_section_review.sql` adds a service-only batch permission function. Both editions are checked against the same policy snapshot before provider retrieval and again before the response. Global exclusions and current ON_REQUEST restrictions continue to block previews. `20261216020000_review_permission_json_type.sql` makes the JSON initializer explicit; database lint is clean. Both migrations are applied and the source-library function is deployed to the existing development project.

Review responses are labeled ADMIN_REVIEW_ONLY and are not accepted evidence. This path creates no SourceHit, stores no review text, and grants no learner or AI permission. Existing approved retrieval and reopening retain their edition-aware gates. Stale UI replies cannot replace a newer chapter or edition request. As with any text already delivered to a device, later policy changes cannot retract previously displayed bytes; reload checks access again.

Official API references used: [v3 Texts](https://developers.sefaria.org/reference/get-v3-texts) and [Shape](https://developers.sefaria.org/reference/get-shape).

## Validation

- 62 unit tests, including complete-section alignment, empty translation positions, provider errors, wrong work/language, and permission changes during fetching.
- 147 database assertions, including service-only access, administrator identity, and independent Hebrew/English policy outcomes.
- 31 hosted library assertions, including bilingual Genesis 1 (31 verses), Genesis 2 (25 verses), a complete Chullin section, and learner denial of administrator review.
- Headless desktop and mobile browser acceptance covers chapter search/navigation, Hebrew-left/English-right alignment, saved defaults without losing the chapter, inspector tabs, focused menus, language modes, and horizontal overflow.
- TypeScript, ESLint, and web/Android exports are checked. Temporary test accounts and test edition decisions are cleaned up; the owner's saved work and edition selections are restored.

## Owner check

Reload the app, open Genesis under Tanakh → Torah, and try Section reader. Choose the Hebrew and English editions you want to evaluate, jump among chapters, and try Focus reader. Allow/set defaults only after reviewing them, then Save edition choices. Repeat separately for each work; Genesis choices do not automatically apply to Exodus.

Physical Android Expo Go interaction still needs the owner's check. Very large provider sections remain subject to the existing bounded response limits; the reader reports an error instead of silently truncating. Alignment uses Sefaria segment positions, not sentence-level translation matching. AI, citation interpretation verification, and the learner multi-source interface are outside this increment.
