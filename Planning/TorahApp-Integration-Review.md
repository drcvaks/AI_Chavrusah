# TorahApp integration review

December 16, 2026. Research only: no application code, source approvals, database settings, or permanent MCP connections changed.

The strongest immediate opportunity is a TorahApp/TorahLM edition shortlist inside our existing administrator reader. Their live reader also provides useful patterns for the future learner workspace. Directly importing the entire corpus or copying the main app UI is not the recommended first step.

## Repository inventory and access

The live [GitHub organization API](https://api.github.com/orgs/TorahApp/repos?per_page=100) returned these four public repositories. The search-indexed organization page was stale: it listed TorahApp-Daf instead of eilu-veilu.

| Repository | Inspected contents | Fit for AI Chavrusah |
|---|---|---|
| [TorahLM-download](https://github.com/TorahApp/TorahLM-download) | Generated book Markdown, split files, NotebookLM bundles and source/license metadata. Complete recursive tree: 7,209 entries, including 6,117 per-book Markdown paths. No JS/TS/Dart/Python/CSS/HTML app source in that tree. | Work/edition metadata can seed a review shortlist. Licensed, validated texts could support later offline/search work. This is a data export, not a reader component library. |
| [Sefaria-Export](https://github.com/TorahApp/Sefaria-Export) | Fork of Sefaria's export: JSON/TXT texts, schemas, links and catalog metadata. | Potential future offline/indexing input. Do not treat the fork's contents as TorahApp's curated allowlist. The inspected Genesis English directory includes many versions outside the TorahLM shortlist, including the gender-sensitive JPS edition. |
| [eilu-veilu](https://github.com/TorahApp/eilu-veilu) | Static HTML/CSS/JS opinion-map viewer, JSON annotations and Python audit/checking tools. Five principle folders in the inspected tree. | Valuable design ideas for comparison and future evidence review. Its annotations are experimental and unreviewed. No explicit project-wide code license was found in the tree or README; GitHub reports no detected license. Seek permission/license before copying code. |
| [.github](https://github.com/TorahApp/.github) | Organization profile and project description. | Useful documentation and links; no app UI implementation. |

`TorahApp-Daf` returned 404 through the GitHub API despite its indexed listing. `TorahLM-dicta`, linked from the download README, also returned 404. They may be private, removed or renamed; their contents and reuse rights could not be assessed. The main TorahApp mobile/web app source and TorahLM server implementation were not among the accessible repositories.

## What supports the Orthodox-curation claim

The [RAA announcement](https://rabbinicalalliance.org/2024/02/07/new-torahapp-under-rabbinic-guidance/) independently describes TorahApp's Orthodox source selection and Rabbi Gil Student's guidance. The [current letter served by TorahLM](https://torahlm.org/torahapp_haskama), dated January 12, 2026, endorses TorahApp's texts/translations and expires January 31, 2027. It favors learning from the original Hebrew/Aramaic with translations as assistance.

That is meaningful evidence for their curation. It does not make AI Chavrusah approved, establish endorsement of every companion repository, or convert AI-generated annotations into verified source interpretations. The inspected opinion-map site explicitly identifies its content as AI-drafted and not checked by a talmid chacham. Our administrator's final decisions and exclusions should remain authoritative.

TorahLM describes its Sefaria corpus as both curated and technically incomplete. Presence is a useful review signal; absence is not proof that a source was rejected. I found exported edition headers, rather than a separately versioned, signed approval manifest recording individual rabbinic decisions.

## Concrete edition examples

Both the [Genesis export header](https://github.com/TorahApp/TorahLM-download/blob/main/books/Tanakh/Genesis.md) and a live Genesis API probe expose:

| Language | Edition | License shown in export |
|---|---|---|
| Hebrew | Miqra according to the Masorah | CC-BY-SA |
| English | Metsudah Chumash, Metsudah Publications, 2009 | CC-BY |
| English | The Koren Jerusalem Bible | CC-BY-NC |
| English | The Rashi chumash by Rabbi Shraga Silverstein | CC-BY |

The sampled Exodus header has the same shortlist. This narrows the owner's review substantially, but these choices should not automatically apply to every work. Rashi on Genesis and Mishnah Berurah have their own editions; the sampled Mishnah Berurah export also has incomplete/unknown licensing metadata, so a blanket import is unsuitable.

An edition-attribution spot-check needs resolution before using the exported text as exact evidence: TorahLM's live `Berakhot 2a:1` response names the A. Cohen 1921 translation, but its English body differs substantially from Sefaria's exact same-named edition with missing-segment filling disabled. Tag/whitespace-normalized lengths were 1,045 versus 196 characters, with different opening prose. This establishes a discrepancy in that sample, not a corpus-wide finding or a judgment about religious suitability. Retain direct exact-edition Sefaria retrieval until attribution is reconciled.

Reproduction endpoints: [TorahLM sample](https://torahlm.org/json/book/Berakhot/r/2a:1) and [exact Sefaria edition](https://www.sefaria.org/api/v3/texts/Berakhot%202a%3A1?version=english%7CTractate%20Berakot%20by%20A.%20Cohen%2C%20Cambridge%20University%20Press%2C%201921&fill_in_missing_segments=0).

## UI observations and recommendations

I inspected live TorahApp Genesis, expanded its inline Rashi, viewed TorahLM's stacked/side-by-side reader, and opened eilu-veilu's grid and By opinion views using the computer-use skill.

The useful reading patterns are compact chapter navigation, collapsible commentaries directly below a verse, and multiple text tabs that preserve position. In AI Chavrusah, an eventual learner workspace could retain the base text while opening approved Rashi, Ramban or another source beside it, with each tab retaining its reference and edition. The owner's requested Hebrew-left/English-right order should remain our default.

For the administrator, prioritize a concise toolbar with optional edition details, then enough space for continuous section reading. Keep candidate preview distinct from saved permission. A future translation-comparison toggle could show a second candidate temporarily, but the normal review should remain one Hebrew edition and one English edition rather than displaying every translation together.

The opinion-map project offers a different, later-stage interface: authorities versus cases, grouped positions, an evidence panel, explicit attribution of whose reading a claim represents, and distinctions among initial suggestions, conclusions and model inference. These fit future be'iyun learning and citation review. Its checker verifies reference/quotation structure, not whether the interpretation follows. Its annotations should not enter our trusted corpus automatically.

The fonts used for TorahLM's daf display have [published OFL notices](https://torahlm.org/licenses), but its [daf page](https://torahlm.org/daf) says layout-data reuse approval is still planned. Font licensing is not permission to copy that layout data. Our immediate UI work should use independently implemented React Native components; public visibility alone is not a code reuse license. See [GitHub's licensing explanation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

## API/MCP feasibility and additional sources

The [API guide](https://torahlm.org/skill.md) and [JSON reference](https://torahlm.org/reference.md) document text, search, linked material, dictionary, Halachipedia and shiurim access. Direct probes of `/json/book/Genesis` and `/json/book/Genesis/r/1:1` succeeded. JSON currently identifies itself as `0.1-beta`; book metadata and segment arrays have different shapes. Text translations are aligned by index with their version-name list, so an adapter must preserve that association and empty entries.

An ephemeral public MCP probe successfully initialized and listed `get_text`, `get_links`, `lookup_word`, `get_halachipedia`, `search`, calendar/zmanim tools, `lookup`, `show_text`, and an optional personal-activity tool. No personal tool was called, account connected or configuration installed. For our app, a server adapter around selected documented endpoints is preferable to giving a model unrestricted provider access.

Sefaria is their main text source and is already integrated here. Additional possibilities are Halachipedia articles, Dicta books, and shiurim metadata from YUTorah, OU/AllTorah, Chabad, TorahAnytime, Torahcasts and podcast feeds. These need separate provider/author/edition controls. A lecture listing or link is not a transcript, permission to redistribute recordings, or verified interpretation. Dictionary endpoints also combine lexicons; each lexicon requires its own policy decision.

The [download repository license notice](https://github.com/TorahApp/TorahLM-download/blob/main/LICENSE) defers to upstream text rights and expressly says TorahApp's shiurim permissions do not transfer to others. The [Sefaria fork's license](https://github.com/TorahApp/Sefaria-Export/blob/master/LICENSE.md) is per text. The [TorahLM terms](https://torahlm.org/terms) describe personal, educational and research use and require compliance with source licenses. Approval, access, and permission to redistribute are separate checks.

## Proposed next increment

1. Add a **TorahLM edition shortlist** option to the administrator's existing inspector. Import metadata only, with the source URL, snapshot/commit and observed date. Show included, not found, and ambiguous matches separately; do not label absence as religious rejection.
2. Match exact canonical work + language + version title to our registered editions. Missing or ambiguous identities stay for manual review. Never substitute a merged edition.
3. Show the shortlisted candidates first. Let the administrator preview complete sections and explicitly save chosen defaults/alternatives through the existing audited policy path. Preserve current approvals; later upstream additions never gain automatic approval.
4. Continue fetching approved exact text through the existing Sefaria gateway. A future TorahLM provider must pass current policy before use, validate edition attribution, filter every returned column/snippet/link, and recheck before publication or reopening.
5. Add learner tabs and collapsible approved commentaries as a separate increment. Keep experimental opinion mapping and the full verifier for their later milestones.

Before direct code/data reuse beyond these metadata examples, useful maintainer questions are whether there is a current machine-readable work/edition approval manifest, how export attribution is generated, whether the main reader components can be licensed, and when daf-layout data will be released. No messages were sent to the maintainer.
