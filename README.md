# AI Chavrusah

AI Chavrusah is a planned voice-first Torah-learning workspace for conversational learning, approved source retrieval, and durable notes that preserve the learner's authorship.

## Project status

The app supports private learning sessions, versioned notes, facets and unverified anchors. Global source policy and the synthetic gateway are preserved. The owner authorized the catalog-first Sefaria increment: Source Library now browses the real cached catalog, saves administrator work/category selections, and controls exact-reference Sefaria viewing. AI, voice and full citation verification remain deferred.

The development Supabase project is linked, catalog migrations are applied, and the source-gateway and source-library Edge Functions are deployed. Client configuration is saved in an ignored local `.env`, with `.env.example` as the tracked template. The latest [source workspace report](Planning/TorahApp-Improvements-Report.md) covers TorahLM edition shortlists, learner tabs, inline commentaries and evidence panels. The [admin section reader report](Planning/Admin-Section-Reader-Report.md) and [library browser report](Planning/Library-Browser-and-Editions-Report.md) record earlier increments. The [research plan](Planning/Sefaria-Catalog-Plan.md) documents API/MCP investigation and the verification proposal.

The [library and sheet usability report](Planning/Library-and-Sheet-Usability-Report.md) covers the stable responsive library, compact chapter/verse grids, explicit collection destinations, preview return, and edition-name checkbox.

The earlier [reading navigation report](Planning/Reading-Navigation-and-Preview-Report.md) covers the persistent tab bar, chapter/verse accordion, continuous scrolling, ten tabs and clean sheet preview/printing.

The redesigned learning workspace adds an approved-library browser, direct commentary tabs, passage selection, and private source sheets available from My Learning. Sheets collect exact passages with their approved Hebrew/translation editions, editable learner notes and ordering, and a printable bilingual layout. Source text is reauthorized whenever a sheet opens or prints; saved sheets store pointers rather than copied quotations. See the [workspace and source-sheet report](Planning/Workspace-and-Source-Sheets-Report.md) for behavior, security boundaries and testing.

The section picker has no pagination at any level: chapters, nested commentary sections, verses, and Talmud daf sides remain directly available in their original order. Lists over 80 choices use a bounded scrollable grid, with filtering, Clear filter, and Show current selection shortcuts. See the [universal section picker report](Planning/Universal-Section-Picker-Report.md).

The [Antigravity UI integration report](Planning/Antigravity-UI-Integration-Report.md) records the comparison against the Antigravity branch, the new responsive navigation/dashboard, integration fixes, and approval-boundary checks.

## Run the app

Use Node 24 LTS and npm. The lockfile records exact dependency versions; the official starter uses Expo SDK 57, React Native 0.86, and React 19.2.3.

```powershell
Set-Location -LiteralPath 'C:\Users\Family\ws\AI Chavrusah'
npm.cmd ci
# If .env is missing, copy .env.example to .env and fill in the client values.
npm.cmd start
```

For Android, install/update Expo Go, connect the phone and computer to the same network, and scan the terminal QR code from Expo Go. The installed Expo Go must support SDK 57; Android can also use the matching build from [Expo Go downloads](https://expo.dev/go). Web testing uses `npm.cmd run web` or the `w` option in the running Expo terminal. Web and mobile share the hosted development database.

The app defaults to port 8083 to avoid another development server. Open `http://localhost:8083` for web testing. If Expo Go chooses a virtual network interface, use your current Wi-Fi address with `REACT_NATIVE_PACKAGER_HOSTNAME` when starting Expo. The Milestone 3 agent web preview uses `http://localhost:8086` without taking over your existing server.

Create an app account with your chosen password and confirm its email before signing in. Your Supabase dashboard login does not create an app account. After clicking the confirmation link, return to the app and sign in manually; automatic email deep-link login is not implemented. If the default confirmation redirect opens an unavailable localhost page, the email may still have been confirmed; return and try signing in. For a clean local web redirect, set Authentication > URL Configuration > Site URL to your running web URL, `http://localhost:8083`, in the development dashboard.

## Deploy the web app to Vercel

Import this repository with its root directory set to the repository root (the folder containing `package.json` and `vercel.json`). The checked-in Vercel configuration runs `npm ci`, builds with `npm run export:web`, serves `dist`, and rewrites application routes to the single-page entry point. Keep generated `dist` files out of Git; Vercel creates them during its build. This follows [Expo's Vercel configuration](https://docs.expo.dev/guides/publishing-websites#vercel).

In Vercel's environment settings, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` using the same public client values as the local app. Enable Production and, if used, Preview. Changes require a new build because Expo embeds these variables in the web bundle. Private service-role and provider credentials remain on Supabase.

Push the configuration to the connected GitHub branch, then deploy that new commit. Redeploying an older commit will not include the configuration. A successful build should show the Expo web export and `dist/index.html`. A Vercel `NOT_FOUND` at the root points to deployment/output configuration; an app configuration message after the page loads points to the client environment variables.

After deployment, set Supabase Authentication's Site URL to the chosen live URL and configure the intended email confirmation redirect URLs. Existing confirmed accounts can sign in through the app. This does not change the project's source approvals or database policies.

## Repository contents

- `Codex Instructions for Initial Prompt.txt`: original specification and milestone boundaries; `Codex Sefaria Integration.txt`: the owner's current catalog-first integration instructions.
- `Planning/`: architecture, implementation checklists, decisions, and milestone reports.
- `Material/`: supplied product-planning reference documents. Earlier proposals do not override the controlling specification.
- `Docs/`: the owner's independent learning documents for future comparisons; not automatically ingested, edited, or treated as verified Torah sources.
- `src/app/`: Expo Router screens and auth/admin route guards.
- `src/domain/`: product types, kept separate from screens.
- `src/services/auth/`: auth/profile operations and identity-transition controller.
- `src/providers/` and `src/lib/`: auth lifecycle, client configuration, and Supabase client.
- `supabase/migrations/` and `src/types/database.ts`: versioned schema and generated types.
- `tests/`, `supabase/tests/`, and `scripts/`: client/security tests and trusted developer administration helpers.

## Use Milestone 2

Open My Learning to create a session or a standalone note. A session records its learning context, depth and optional daf/sefer/parsha/topic. Open a session to write a linked note or end the learning period. Notes may link several sessions.

Write your author thesis/core idea explicitly. Add body text, an optional summary, comma-separated facets, and up to five discovery anchors. Anchor labels are UNVERIFIED; no source text is retrieved and nothing is presented as a verified citation. The body is not subject to the five-anchor limit.

Every save creates a version with a server timestamp, author ID/display-name snapshot, change reason and parent. View version history to preview old text. Restoring copies the selected title, thesis, summary and body into a new version. Organization facets, anchors and session links remain current rather than rolling back with text.

Save explicitly before leaving an editor; local drafts are not autosaved or crash-recoverable. Same-account refreshes keep the current screen mounted. Concurrent saves use an expected version: a stale editor gets a conflict and retains its draft for copying/merging. Changing accounts or signing out clears private state.

Search notes by title/thesis or filter a chosen facet dimension. The starter library uses Supabase's response limit; pagination and full-text body search are deferred.

## Use Milestone 3

In Admin workspace, create WORK rules for `mock:work-a` APPROVED, `mock:work-b` ON_REQUEST and `mock:work-c` EXCLUDED. These are synthetic fixtures, not real source approvals. Open a learning session and choose Mock source checks. A should return synthetic text; C should be blocked. B requires the learner's explicit 60-minute permission for that exact source/edition and session; revocation or expiry blocks subsequent access.

Any matching exclusion wins; otherwise version outranks work, author and category, with deeper categories preferred. No matching rule means deny. Editing a rule appends an audited replacement; retiring preserves history and applies remaining rules or default denial. Ordinary users cannot change global policy. Reopening a saved hit requires the original session and current authorization, even when the original decision allowed it. Use Recheck source access after policy changes; already delivered bytes cannot be retracted automatically.

## Architecture

The Sefaria Source Library caches catalog metadata in Supabase. Admins search Hebrew/English names and expand categories to reveal actual works. A compact left browser shows one selected work in a right preview on desktop, or a detail view on mobile. Work/category checkboxes require Save work selections. Category approval snapshots the current work IDs; new additions remain unapproved. Review metadata before selection and use Needs review to find unreviewed works. Synchronize explicitly; failed/incomplete imports never replace the visible catalog. The initial successful import contained 6,677 works across 1,275 category nodes.

All, Approved and Unapproved use the category tree, with filtering before pagination. Books follow canonical Sefaria positions; commentaries inherit their base books' order when no independent position is supplied. Editions allowed for another approved book appear first with a named hint, such as Allowed for Genesis; allowing them for the current book remains an explicit saved decision. See the [canonical browser and edition hints report](Planning/Canonical-Browser-and-Edition-Hints-Report.md).

**Apply an edition to other books** lets admins choose a saved allowed edition, review exact matches within a category such as Tanakh or Bavli, select books, and explicitly apply it. Making it the default is optional; applying an edition also approves the checked books. The Apply button stays available while scrolling the review. Source Library also keeps its book and unsaved draft mounted during successful same-account checks when returning from another program. See the [bulk editions and resume report](Planning/Bulk-Editions-and-Resume-Report.md).

Saving any allowed edition also approves its book. The inspector shows a direct Approve book for learning / Remove book approval control, including for previously saved editions. See the [book approval and filtered tree report](Planning/Book-Approval-and-Filtered-Tree-Report.md).

Bulk edition review reads a shared Supabase index immediately. Missing/stale metadata refreshes in the background, with coverage and progress shown in the review and library header. Fresh matches appear automatically until books are selected; Reload index matches starts a new selection snapshot. Exact identities and current approvals remain mandatory. See the [shared edition index report](Planning/Shared-Edition-Index-Report.md) for initial coverage, timing measurements, refresh intervals and developer maintenance.

Use Section reader to review complete chapters/sections with Hebrew on the left and English on the right. The TorahLM edition shortlist suggests exact candidates for review without granting permission. Pick editions independently, search chapters, use previous/next navigation, or expand Focus reader. Allow exact editions and set separate Hebrew/English defaults beside the reader or in Hebrew & translations. Saving preserves the review chapter. Unselected and newly added editions remain unavailable to learners. Administrator previews do not create accepted evidence.

Section previews preserve source italics, bold Hebrew openings and paragraph breaks, with serif reading fonts and clearly bracketed footnote markers. Select a blue marker to open its original note without losing your place, or expand Footnotes to read all notes together. See the [formatted administrator reader report](Planning/Formatted-Admin-Reader-Report.md).

Learning Sources uses that same formatting in its main tabs, inline approved commentaries and Source & evidence panel. Tabs, saved reading positions, chapter navigation, font/language choices and learning-note controls are retained; source quotations and provenance remain unchanged. See the [learning reader formatting report](Planning/Learning-Reader-Formatting-Report.md).

From a learning session, Sefaria sources opens a reading workspace with up to ten tabs, device-local reading positions, chapter navigation, collapsed approved commentaries and source/evidence details. Hebrew defaults to the right of English. Reading options also offer Hebrew on the left or above English, font sizing, and local vowel/cantillation visibility. Preferences are remembered per learner on the device; hiding markings preserves the original source and evidence. Torah portions/aliyot and named Talmud perakim supplement the standard chapter/daf grids when official metadata is available. See the [reading options and alternate navigation report](Planning/Reading-Options-and-Alternate-Navigation-Report.md).

Source text is reauthorized whenever a saved tab opens; the tab store contains navigation metadata, not passage bodies. Removing an edition blocks its saved text. The authenticated server verifies canonical work, positive approval and exclusions before retrieval and again at publication. Commentaries require separate approval. No real works are preapproved by the developer. Real ON_REQUEST overlays stay blocked; the earlier explicit temporary-permission flow currently applies to mock sources. Evidence panels show exact quotations and provenance but do not verify interpretations.

Use Expo, React Native, TypeScript, and Expo Router for the app, with Supabase Auth, Postgres, and Row Level Security (RLS) for private data. Keep domain types and services separate from screens. Run privileged source retrieval, source authorization, and AI calls on the server. Each later milestone adds only the interfaces and implementations it needs.

Global source-policy states are APPROVED, ON_REQUEST, and EXCLUDED. Users cannot weaken global exclusions. Notes use facets rather than exclusive folders, allow up to five discovery anchors independently of citations, and append immutable versions rather than overwrite durable work. The full human-first engine remains deferred to Milestone 8.

## Supabase development project setup

Create or designate a dedicated development project. For project creation, use:

- Enable Data API: on.
- Automatically expose new tables: off.
- Enable automatic RLS: on.

Migrations will explicitly grant the access each table needs and define its RLS policies. Automatic RLS does not replace those policies or the authorization tests. [Supabase table exposure guidance](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).

To connect the app, obtain the project URL and publishable key from the project's **Connect** dialog. The publishable key is designed for client applications; database permissions and RLS control the data accessible through it. [Supabase Expo setup](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native), [API key guidance](https://supabase.com/docs/guides/getting-started/api-keys).

During Milestone 1, store the client configuration in a local `.env` file:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

`.env` is ignored by Git. Never put a database password, secret/service-role key, personal access token, or AI-provider secret into `EXPO_PUBLIC_*` variables. A publishable key connects the app to its API; it does not authorize database administration or migrations.

For CLI access to the development project, authenticate through the Supabase CLI login flow on this computer. Once authenticated and after local Supabase configuration exists, link by project reference. The project reference is also visible in the dashboard URL `https://supabase.com/dashboard/project/PROJECT_REF`. [Supabase CLI workflow](https://supabase.com/docs/guides/local-development/cli-workflows).

```powershell
# Run in this repository when preparing Milestone 1.
npx.cmd supabase login
# After Supabase initialization, using the agreed development project:
npx.cmd supabase link --project-ref YOUR_PROJECT_REF
```

Complete any login verification or database-password prompt locally. Do not paste private credentials into chat or commit them. No Supabase connector is currently available in this chat; the CLI is the proposed administration route. Linking identifies the project; migrations are a separate step and will target only the agreed development environment.

The project connection details and testing choices have been supplied. For another development environment, identify:

1. The development project's dashboard link/project reference and its client project URL and publishable key.
2. Confirmation that it is the dedicated development project, rather than a production or shared database.
3. The email to use for the first app account and eventual GLOBAL_ADMIN. A Supabase dashboard account is separate from an app's Supabase Auth user. The admin role will be assigned by a trusted action after that app account exists; never through user-supplied signup metadata.
4. The first test device: Android or iPhone. Web can supplement device testing.

The owner selected Android with Expo Go for mobile testing, supplemented by web. Their verified app account has been assigned GLOBAL_ADMIN through the trusted developer helper. Email/password authentication uses email confirmation, and the display name is AI Chavrusah. AI and voice provider keys are not needed for Milestone 1.

## Database setup and admin assignment

For a new agreed development project, initialize/link the CLI, preview changes, and apply migrations:

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref YOUR_PROJECT_REF
npx.cmd supabase db push --dry-run
npx.cmd supabase db push
```

The configured project already has the profiles migration; do not reset it. Signup always provisions USER/READING defaults, irrespective of user metadata. Authenticated users can read their own profile and update only display_name/default_depth_mode. Global admins retain that same private-profile boundary.

After the owner signs up and confirms the intended app email, run this trusted developer command with the authorized CLI login:

```powershell
npm.cmd run admin:promote -- YOUR_VERIFIED_APP_ACCOUNT_EMAIL
```

The helper requires exactly one verified app account, identifies its UUID, then assigns GLOBAL_ADMIN. It never creates an account, sets a password, or trusts signup role metadata. Sign out and back in afterward to refresh the app's admin guard. This command uses your CLI's privileged project access and is not available inside the app.

To refresh generated database types after an approved schema change, use `npx.cmd supabase gen types typescript --linked` and save successful output to `src/types/database.ts`.

## Validation and milestone approvals

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --run
npx.cmd expo-doctor
npm.cmd run export:web
npm.cmd run export:android
npm.cmd run test:db:hosted
npm.cmd run test:auth:hosted
npm.cmd run test:learning:hosted
npm.cmd run test:sources:hosted
npm.cmd run test:library:hosted
npx.cmd supabase db lint --linked --level warning
```

Hosted database tests run all SQL test files (currently 246 pgTAP assertions), using real anon/authenticated roles inside rolled-back transactions. The harness raises a SQL error if an assertion fails. Hosted API tests obtain the admin API key only in process memory through the authorized CLI and remove their temporary accounts in cleanup. The learning suite checks private notes and concurrent editors; source suites check mock permissions and the real catalog's positive gate, canonical identities, approved passage retrieval and protected historical text. The library suite temporarily changes Genesis/Rashi selections and restores their prior state; run only in the agreed development project. Add `-- --sync` to `test:library:hosted` to test a full real catalog sync. Tests may advance the global revision; reload an open admin draft afterward. Secrets are not logged or written to disk.

Expo generates typed routes in .expo. If typecheck reports stale route names after adding screens, restart Expo to regenerate its route declarations before rechecking.

For local database tests, Docker or a compatible container runtime is required:

```powershell
npx.cmd supabase start
# Apply pending migrations to the local database, not the linked hosted database.
npx.cmd supabase migration up --local
npm.cmd run test:db
```

Docker was not available on the development computer during setup, so the hosted checks provide the database-security validation. No Docker installation is required to use the hosted app.

The [Sefaria catalog report](Planning/Sefaria-Catalog-Report.md) records current check results, changed areas and the owner checklist. Supabase developer administration now uses aichavrusah@gmail.com; the app's existing administrator login remains separate. Physical Android acceptance remains an owner test.

The Milestone 1 audit recorded 29 entries propagated from four underlying upstream advisories; compatible fixes did not clear them at that time. Dependencies were not upgraded or re-audited in Milestones 2 or 3. See that report and reassess compatible fixes before deployment.

Complete one milestone at a time. After each milestone, report changed files, check results, limitations, and manual tests, then wait for the owner's approval before proceeding.
