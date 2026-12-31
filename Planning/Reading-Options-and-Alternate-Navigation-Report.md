# Reading options and alternate navigation

## Delivered behavior

The learning reader defaults to Hebrew on the right and English on the left. Reading options offer Hebrew left / English right and Hebrew above / English below. The chosen layout applies on phones as well as desktop; stacked mode is available when two columns feel narrow. Main passages and expanded inline commentaries share the settings. Tabs remain independent.

Font size, layout, vowel visibility, cantillation visibility and aliyah labels are remembered per learner on the device. Vowels and cantillation initially retain the markings supplied by the approved edition; aliyah labels initially stay off. Changes update the existing display without another text-retrieval request and preserve the current reading reference, including on window resize.

Vowel and cantillation controls only hide existing Unicode markings. They cannot add missing vocalization or accents. Consonants and punctuation remain, while the original source record, emphasis, footnotes and provenance are preserved. Controls are disabled when the loaded Hebrew does not supply the corresponding markings. Cantillation is relevant throughout Tanakh where supplied, not only Torah. Administrator previews, source-sheet output and source/evidence quotations retain their existing presentation and original text.

## Torah and Talmud navigation

The normal unpaged chapter/daf selector remains the initial view. Torah books with official alternate structures also offer **Torah portions & aliyot**, with bilingual portion names, ranges and direct aliyah buttons. The optional **Show aliyah boundaries** setting labels the supplied start verses in the reader.

Talmud works with official chapter structures offer **Named perakim**, with bilingual chapter headings and expandable grids of actual supplied dapim. A shared boundary daf appears in both relevant perakim. Selecting the first daf of a perek opens the exact starting segment; for example, Berakhot's second perek begins at 13a:16. Selecting a portion, aliyah or perek opens its beginning in the continuous reader; it does not restrict subsequent scrolling to that range.

English/Hebrew name filtering helps with long lists. Existing chapter and daf navigation remains available if alternate metadata is absent or fails to load, with a separate retry control. Alternate metadata does not automatically apply a primary work's structure or permissions to a commentary.

## Official metadata and authorization

The authenticated `source-library` endpoint now supports a read-only `navigation` action. It reads Sefaria's raw index `alt_structs.Parasha` and `alt_structs.Chapters`, resolving shared term titles through the official terms endpoint. The non-raw index did not contain these alternate structures in the inspected responses.

Only well-formed, same-work ranges are accepted. Abbreviated range ends are expanded; reversed, malformed or cross-work ranges are omitted. Missing names or ranges are not invented. A bounded cache holds at most 100 metadata entries for 24 hours, without passage bodies or cached authorization. Work authorization and the presence of an allowed edition are checked before metadata access and again before publication, including cache hits. Removing the last allowed edition therefore also blocks this navigation response.

No SQL migration, schema, RLS or approval-rule changes are required. The updated `source-library` function has been deployed to the existing development project, `mmkbwjprujnrvmryeapi`. The web UI reaches Vercel after the corresponding Git commit is pushed and built.

## Validation

- 179 unit tests passed, including real metadata fixtures, exact perek boundaries, display transforms, source immutability and authorization/revocation cases.
- TypeScript and ESLint passed. Web and Android exports passed.
- All 22 new hosted browser checks passed: layout direction, stacked mode, font sizing, marking toggles, local preference persistence, aliyah selection/labels, named perakim, exact mid-daf starts, phone fit, reading anchors and revocation. Appearance changes are checked to make no new text-retrieval requests.
- All 28 existing usability checks and 23 navigation/preview checks passed, covering commentary selection, continuous scrolling/prepending, saved positions, ten tabs, source-sheet draft/scroll restoration, clean printing and authorization revocation.
- Physical Android usability still needs the owner's Expo Go review.

Hosted checks create temporary learner/admin accounts and restore original book/edition selections in cleanup. They use the existing development project, not a separate production fixture.

## Official references

- [Alternate structures](https://developers.sefaria.org/docs/alternate-structures)
- [Raw index API](https://developers.sefaria.org/reference/get-v2-index)
- [Terms API](https://developers.sefaria.org/reference/get-terms)
- [Hebrew vowels and cantillation controls](https://help.sefaria.org/hc/en-us/articles/18613829394204-How-to-View-a-Hebrew-Text-With-or-Without-Vowels-Cantillation-Markings-and-Punctuation)
- [Library display and aliyot menu](https://help.sefaria.org/hc/en-us/articles/18472614956956-Quick-Guide-Meet-the-Sefaria-Library-A-%D7%90-Menu)

All referenced official resources were reachable during this implementation.
