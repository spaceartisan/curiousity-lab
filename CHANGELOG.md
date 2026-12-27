# v0.36.0 — Truer figures, complete backups, clearer privacy

**Publish `firebase/firestore.rules` again in the Firebase console.** Everything keeps working until then, but the server does not yet enforce “Stop sharing”.

- **Time played:** Killer Sudoku, Countdown, the word puzzles, the music room and the laboratory bench now count time as the older games do: not while idle for over a minute, paused, or in another app. Records made before this version keep their old times, which can be far too long.
- **Pause:** Countdown’s clock stops, and keys typed behind Pause no longer reach the board.
- **Backup:** a Play backup now holds the newer puzzles, the music room, the laboratory bench and their activity. Undo copies, restore and _Remove this app’s local data_ cover them too. Backups made earlier still restore, and leave those rooms as they are.
- **Privacy wording:** Settings, the welcome note and the sharing question now say what is sent, that past activity is included, and that stopping doesn’t take back what was shared. The unused “sharing preparation” panel is gone, along with any copies it left on the device.
- **Deleting shared records:** Insights → Raw records can delete one record, one area or everything.
- **Sharing:** one refused record no longer blocks the rest. Turning sharing off while offline reaches the family once back online, and the rules turn away activity while it is off.
- **Insights:** “First time” now means the first ever, not the first in the chosen range. When there are more shared records, notes or gifts than the app loads, the newest are the ones shown.
- **Word Ladder:** seven ladders said they needed more steps than they do.
- **Maintenance:** no known vulnerabilities remain in what the apps ship. Deployment actions are pinned to exact versions.

# v0.35.0 — Play, easier to see and use

Play is redesigned for someone with glaucoma. The puzzles are exactly as hard as before; Companion and Insights look the same.

- **Contrast and glare:** Play text is at least 7:1 in both themes (a test checks the palette). Backgrounds are matte, with no blur, gradients or shadows, and nothing is dimmed to show that it is unavailable. Selected things change fill, outline and weight, not just colour.
- **Size:** larger type throughout, 56px main buttons, and boards that fill the screen. The Larger text setting now also enlarges Killer Sudoku's clue numbers.
- **Controls next to the board:** number and letter keys stay in view under the puzzle, or beside it with an iPad on its side. A line above them says what is selected.
- **Home:** one column of large choices, with a button to continue the last activity.
- **Sudoku and Killer Sudoku:** the selected row, column, cage and matching numbers are shaded (Sudoku's can be switched off).
- **Cryptogram:** a letter is always ready to fill, arrows step between letters, a moved letter is announced, and a keyboard works.
- **Word Ladder:** tap the letter to change, then its replacement. Typing the whole word is still there.
- **Letter Hive:** works from a keyboard.
- **Music:** bigger notation that follows along, the next key fully lit and named, and playing a piece turns sound on.
- **Fixed:** unfinished blood counts and Countdown steps are kept when leaving. Pause, Finish and New activity appear only where they act on the game showing, so Countdown no longer counts as Sudoku.

# v0.34.0 — A new look, with light and dark themes

- **Themes:** Light, Dark, or Match this device (the new default). A sun/moon button in the header switches instantly; Settings → Theme has all three. Every text colour pair meets WCAG AA (most exceed 6:1) and control borders meet 3:1, in both themes.
- **Type:** body text in Atkinson Hyperlegible Next, designed by the Braille Institute for low-vision readers; headings in Newsreader. Both are self-hosted (SIL OFL) and work offline. Puzzle numerals use the device's own font so zeros have no slash.
- **Rooms have colours:** Music plum, Laboratory teal, Numbers indigo, Words terracotta, Creations ochre. The colour carries through the room's badge, tabs, chips and buttons.
- **Play home** greets her with the time of day and today's date, and the room cards describe what's actually inside.
- Section tabs are now a distinct tab track, separate from option chips; panels, cards, notices, forms and tables are restyled throughout; puzzle boards (Sudoku, Killer, Countdown, Cryptogram, Letter Hive) use theme colours.
- Layouts hold at 320px wide with text doubled.

# v0.33.0 — Companion and Insights, with family sharing

- **Sharing:** Play asks Mom once whether to share. If she says yes, every finished activity (music, lab, numbers, words) is shared with the family automatically as a small record. She can turn it off in Settings. Firestore rules are extended and emulator-tested. **Paste the new rules into the Firebase console.**
- **Companion:** this week at a glance, with a day-by-day list; highlights; conversation starters drawn from what she did; quick notes; and _Send something to Mom_ (a piece, a lab case, a quotation or a message). Gifts open the music room or the bench directly from her home screen.
- **Insights:** engagement (calendar, weekly minutes, time of day, activity mix); trends on comparable tasks with Play-update markers; descriptive memory signals (re-exposure, same-day repeats, repeated items); notes; raw records with CSV/JSON export.
- Both apps have a fictional example. The local Play export review and install links are kept.
- See docs/FAMILY_SHARING.md.

# v0.32.0 — Numbers and Words rooms

- **Numbers** now offers Sudoku, **Killer Sudoku** (34 puzzles with unique solutions, cage-combination helper, notes) and **Countdown** (150 rounds, each with a verified solution and an optional clock).
- **Words** now offers **Cryptograms** of 50 public-domain quotations, **Letter Hive** (60 spelling-bee-style hives of common words), **Word Ladder** (Lewis Carroll’s original Doublets plus 40 generated ladders) and the existing Connections.
- See docs/PUZZLE_ROOMS.md.

# v0.31.0 — Laboratory bench and hematology

- My Laboratory opens on a **microbiology bench**: 19 unknowns, mostly veterinary and agricultural. Read the requisition, the Gram stain and the plates, run any of 22 bench tests, and sign out an ID. Then see the reference ID, the key findings, and a note. Photos are CDC PHIL (public domain); labels that gave away the answer were cropped or masked.
- **Hematology**: seven 100-cell manual differentials on real, expert-labeled cells (PBC dataset, CC BY 4.0), with a counter, a bell at 100, a comparison with the reference, absolute counts, an interpretation, and a review of each disagreement.
- The existing microscope and notebook are kept on their own tab.
- Lab media (4 MB) is cached offline in Play only, and every file is hash-checked at build.

# v0.30.0 — Music room with real repertoire

- Music Studio opens on **Name that piece**: two-phrase excerpts of 65 public-domain works (classical, Scott Joplin, hymns and carols), played on a sampled grand piano. Answer from four titles or reveal; listen by ear or read the score first; optional clues, slower playback and tune-only playback.
- The reveal shows the engraved score, highlighted as it plays, with composer, date, work and a short note.
- **Play it yourself:** play the top line on a full keyboard with black keys while the piano supplies the accompaniment.
- **Piano:** three octaves with octave shift and sustain.
- The earlier exercises remain on their own tab. The old exercises' tones use the sampled piano once it has loaded.
- Piano samples are cached only in Play for offline use. Audio is still created only after a tap.
- Sources and the regeneration pipeline: see docs/MUSIC_ROOM.md.

# v0.19.0 — Chosen candidate-elimination challenges

- Add a 9×9 Challenging tier with three original frozen boards and deterministic seed variations. Singles and locked candidates alone cannot finish any board; naked pairs are required within the documented technique set. Unique solutions and logical completion are verified independently.
- Requested explanations rebuild locked-candidate and pair deductions from current entries, without using pencil notes as premises. Show a step preserves progress; Hint places an explained value and Undo restores cells/notes. No assistance appears automatically.
- Preserve all old puzzle generators, seed identities and saved progress. The new collection uses `sudoku-challenging-1`; replay retains its content and tier, while choosing a smaller grid explicitly starts Classic after confirmation.
- Shorten routine Sudoku/word guidance, put full controls/techniques in closed help panels, and use direct number/completion wording. Mathematical technique calibration does not establish human difficulty equivalence.
- Full document implementation, broader demanding word/music content, player preference feedback, content/device review, normalized context, private sync/shared reporting and production gates remain unfinished.

# v0.18.0 — Word Search undo

- Undo last word returns the latest found word during an unfinished puzzle, clearing pending selection and hint cues. Crossing letters remain marked when another found word still uses them.
- Original and current saves retain board identity and ordered progress. Necessary progress works without history; optional history counts each successful undo. Completed records remain immutable and replay starts a separate attempt with fresh counts.
- In-game help explains finding, hints, undo and unlimited replay. Tests cover legacy reload, crossing highlights, consent, completed records, keyboard use, offline resume and 320-pixel enlarged text.
- Full document implementation, content/device review, normalized identity/clock/task context, private sync/shared reports and production recovery remain unfinished.

# v0.15.0

## v0.17.0 — Larger Sudoku squares

- Optional large-grid view uses squares at least 48 pixels in each dimension, scaling with text size. Contained two-axis scrolling and selected-square reveal support keyboard and row/column navigation without scrolling the document to the grid.
- Save/resume, new grids and same-board replay preserve this necessary display choice. Entries, notes, move history, seed, difficulty and puzzle identity stay intact; completed session records remain immutable.
- Optional presentation context records from-start/partial and compact/large/mixed observations; old records stay unrecorded. Context review advances to `local-context-review-5` and plot export to `local-session-points-3` for this grouping dimension.
- Advanced Sudoku tiers, full document implementation, content expansion, private sync/reporting and production/device gates remain unfinished.

## v0.16.0 — Consented game input context

- Record bounded touch/mouse/pen/keyboard categories inside visible, unpaused game controls only with activity history enabled. No raw event, key, coordinate, gesture stream or device fingerprint is retained.
- Distinguish from-start/partial capture, no observed category and legacy unknown input in Insights; preserve methods through offline resume, validated exports and local sharing preparation. Completed attempts remain immutable; disabling/clearing history removes optional draft context.
- Bump derived context review to `local-context-review-4` and plot export to `local-session-points-2` for the additional grouping dimension. Source sessions and aggregate formulas remain unchanged.
- Full document implementation, normalized install/clock/task identity, private sync/shared reporting and production/device/content gates remain unfinished.

- Added genuine local Insights plots of individual sessions within one explicitly selected context, sorted by original end time in UTC. Plot active time, known foreground pauses or hints in completed puzzle sessions, with truthful denominators and exclusion reasons.
- Preserve overlapping observations, source offset timestamps, outcomes, first/repeat labels, hints and undo in keyboard-selectable details and a source table. Exploration has no performance plot; missing pause remains unknown.
- Keep full-context axes/units fixed across twenty-four-point pages, reflow controls at enlarged text sizes and scope horizontal scrolling to the chart/table. Preserve original values and surface existing time-consistency warnings.
- Export every eligible page's exact values with selected/plotted/excluded source IDs and plot version `local-session-points-1`. No imported-state persistence, activity upload, Firestore permission, fitted trend or clinical score is added.

# v0.14.0

- Correct active-time boundaries: drain before extending idle recency and before filing, changing attempts, navigation or visibility/pause transitions. Preserve final fractions instead of losing time between one-second samples. Clock slices carry the original attempt ID.
- With activity history enabled, record explicitly paused foreground time and optional versioned algorithm/coverage metadata. Hidden, idle and closed time remain excluded. Legacy resumes and mid-puzzle collection are partial; finalized sessions remain immutable.
- Preserve bounded timing in JSON, appended CSV and validated local Insights preparations; Companion receives no timing/raw metrics. Clear-history removes optional timing from current and recovery drafts. Existing schema-v1 backups remain valid.
- Local Insights separates unknown/partial/from-start timing contexts, shows known pause ranges and exact source values, and flags active-plus-pause inconsistencies without rewriting records. Derived exports use `local-context-review-3`. No upload permissions change.

# v0.13.0

- Added bounded, optional presentation observations to consented local attempts: theme/text sets and music sound setting, volume range, actual staff/pattern/by-ear/rhythm view, playback pace and rhythm flexibility. Changes accumulate rather than replacing earlier context.
- Preserve finalized session context; new attempts start fresh, resumed legacy and mid-puzzle collection starts are partial. History-off collects no optional context. Clearing history removes context/metrics from drafts and durable recovery copies while keeping game progress.
- Validate the additive schema-v1 fields; old backups remain valid. JSON preserves exact observations and CSV appends a quoted context column. Only validated context enters local Insights preparations; Companion receives no presentation or raw metrics.
- Insights separates missing, partial and mixed presentation contexts under `local-context-review-2`, retains raw settings and explicitly distinguishes a sound-on setting from audible playback. Input/pauses/clock/reference equivalence remain unrecorded. No cloud permissions or uploads change.

# v0.12.0

- Added local, memory-only Insights backup review with separate activity/mode/puzzle/app/content/source/exposure groups, inclusive UTC end-date filters and bounded summary/record pages.
- Show recorded-session/day counts, outcome denominators, active-time ranges and hints per completed session; exclude unfinished hints and exploration performance scoring. Flag sparse and inconsistent-clock records without rewriting source data or estimating trends.
- Preserve raw IDs, timestamps, milliseconds and values in full-source/filtered CSV; export a recomputable versioned summary with filters, source IDs and limitations. Missing play and unrecorded presentation context remain unknown.
- Verify actual offline imports/downloads, rejected/repeated imports, close/reload isolation, keyboard table scrolling and 320-pixel/200% text with fictional fixtures. No activity upload or Firebase permission changes.

# v0.11.0

- Added an optional 9×9 Hidden singles collection: three original frozen boards, deterministic variations, unique solutions and a documented solving-technique ceiling. Every board requires hidden singles and can finish without guessing.
- Preserved the original 4×4/6×6/9×9 Relaxed and Classic generator outputs, save identities and historical content versions. New challenges use `sudoku-hidden-singles-1` with canonical restore validation.
- Added Show a step without filling; Hint explains a real deduction or truthfully corrects an existing mismatched entry. Assistance stays local and records no activity with history off.
- Number placements prune peer pencil notes; Undo restores cells and notes together. Explanations add no undo move. Added unlimited same-board replay with separate immutable attempt records.
- Added larger selected-square context, explicit selector names, row-edge keyboard focus and Home/End navigation. Number trays and action buttons reflow with enlarged text; 9×9 digits stay within small cells.

# v0.10.0

- Added dedicated Lab Notebook/Melodies collection views with local search across titles, notes, observations and known source titles, saved-date ordering and bounded twelve-entry pages.
- Added notebook image previews with attribution links, preserved multiline notes and unavailable-source entries. Removal targets one entry after the existing in-app confirmation; pagination clamps after deletion.
- Added a direct laboratory notebook shortcut and truthful continuity based only on explicit notebook reopens. Original saved dates, IDs and notes remain unchanged; old schema-v1 entries need no migration.
- Added optional, validated last-viewed metadata to local notebook entries and JSON backups. Reopening does not enable activity collection or upload anything.
- Added inline melody sound/volume/Stop controls; toggles and browsing never autoplay, and leaving the collection stops audio.

# v0.9.0

- Expanded Word Connections from two to eight original themed packs; retained the original boards, legacy puzzle IDs and historical content versions.
- Added progressive category/one-word/four-word help, undo of the last solved group during play, optional deterministic shuffle, selected-word summary, keyboard Escape and same-board replay.
- Completed attempts are filed once and remain finished; replay creates another ID/attempt, while shuffling keeps selection and the current attempt. There are no lives, penalties or timed limits.
- Strengthened restore validation for actual group titles, remaining words, unique selections/solved groups and bounded presentation order. New packs use stable authored IDs and `connections-2` content metadata.

# v0.8.0

- Added two authored, versioned fictional laboratory specimen cards, direct microscope exploration and optional, skippable specimen/observation/comparison stages. Stories explicitly distinguish their fictional sample from the real CDC teaching image.
- Added a responsive comparison of separate credited source images; no claim of matching fields, calibrated magnification, identification or diagnosis.
- Preserved separate notes, observations and view settings when switching slides and reloading. Added “Not sure”, repeat exploration and one notebook save per finished attempt; changes to presentation do not create new attempts.
- Fixed notebook revisit IDs to match the actual asset, preserved legacy IDs/content versions, and attached workflow/free-exploration context to new notebook entries and session modes. Existing exports and restores remain schema-v1 compatible.
- The collection remains two images. Hematology, independent specialist review, family activity uploads/reporting and real-device launch checks are unfinished.

# v0.7.0

- Expanded Music Studio to four original phrase exercises, four melody comparisons and three rhythm patterns with stable puzzle IDs and content versions.
- Added staff/note-pattern/by-ear views, adjustable playback pace, in-game sound and live playback volume controls, candidate previews, actual-position phrase hints and explicit repeat/new-exercise controls.
- Fixed rhythm replay to create a new attempt; persisted beat-count progress without saving raw tap times. Relative-spacing feedback has gentle/extra-flexible options and no score or failure outcome.
- Preserved legacy music saves and piano recordings across mode changes. Display/pace changes do not restart a completed attempt. Added audio-unlock cancellation, zero-volume silence, reduced-motion visual playback and phone-size keyboard targets.

# v0.6.0

- Added three curated offline Word Search boards alongside the unchanged original garden board, with distinct puzzle IDs and content versions.
- Added durable found-letter markings, actual-position hints, arrow/Home/End keyboard navigation, selection cancellation, separate same-puzzle replay and new-puzzle cycling.
- Kept original garden save data and schema-v1 exports compatible; validated board-bound unique found words. Replay preserves separate attempt IDs and history-off behavior.
- Kept 48-pixel letter targets in a contained scrollable board and made headers/word lists wrap with larger text.

# v0.5.0

- Backup follow-up: prepared opt-in weekly encrypted private-release archives, twelve weekly/twelve monthly retention, checksum-gated publication, deletion audit and daily eight-day freshness failures. Added owner-only setup and narrowly restricted Google federation script. No production setup or real backup was performed.

- Added local JSON restore previews and durable copies of the three newest pre-restore saves, with undo, quota-failure handling and deletion coverage.
- Kept restored history out of automatic sharing preparation and preserved schema-v1 exports.
- Added typed canonical Firestore archive tooling, authenticated age encryption, checksum/count/grant validation and emulator-only recovery.
- Added an encrypted synthetic recovery drill to the deployment gate and a monthly synthetic workflow. Real backups and private uploads remain disabled.

# v0.4.0

- Added account-bound local sharing preparation with separate Insights and Companion payloads, explicit historical selection, optional future records and deletion controls.
- Connected home-screen status to the role-specific family connection.

# v0.3.0

- Added owner Google setup, code-only anonymous parent pairing, expiring single-use invitations and device revocation.
- Fixed Companion and Insights header line breaks.

# v0.2.1

- Connected the owner-provided public `curiousity-lab` web configuration by default across all three apps.
- Kept Analytics, Storage, messaging and activity uploads disabled.
- Preserved optional configuration overrides and added explicit `local-only` mode.

# v0.2.0

- Corrected selected-tab contrast in light and dark themes and hidden skip-link capture positioning.
- Added optional Google account setup with per-role login keys, trusted-device persistence choice, server-confirmed approval, revocation and wrong-role handling.
- Added account-directory/member read rules; all private activity reads and browser writes remain denied.
- Added trusted provisioning CLI, Firebase setup guide, optional CI web config, and emulator security gate.
- Preserved v0.1.0 local saves and kept uploads disabled.

# Changelog

## 0.1.0 — 2026-10-10

First local prototype: three dedicated PWA entries with their own manifests, icons, and service-worker scopes. Added Sudoku, Word Connections, Word Search, synthesized music and melody saving, a two-image offline microscopy workbench and Lab Notebook, local progress/creations, optional activity summaries, light/dark themes, text-size controls, backup/restore and CSV export. Companion and Insights have honest disconnected states and opt-in fictional examples. Insights can review a selected Play backup in memory.

Added unique-solution Sudoku and interaction/persistence/privacy tests, strict build/provenance checks, production CSP, deny-all Firestore placeholder, and GitHub Pages CI with Chromium desktop/phone tests and screenshot artifacts. Cloud sync, family authorization, full content packs, actual-device review and automatic encrypted backups remain on the staged roadmap.
