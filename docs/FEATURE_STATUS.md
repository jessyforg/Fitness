# Feature status

Last updated: 2026-12-08. Phase status lives in [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md); Phase 10 is built and on `main`, awaiting the owner's check on the phone.

Legend:

- **Planned** — designed, no code.
- **In progress** — partly built.
- **Implemented** — built and manually checked.
- **Tested** — implemented and covered by passing automated tests.

Phase 2 to 8 items are covered by automated tests and the Android bundle builds, but they have not yet been checked on the owner's phone (see the device checklists in [TESTING_STRATEGY.md](TESTING_STRATEGY.md)). They are marked "Tested (device check pending)".

| Area       | Feature                                              | Status                                                           | Phase        |
| ---------- | ---------------------------------------------------- | ---------------------------------------------------------------- | ------------ |
| Foundation | Project scaffold, linting, test runner               | Tested (device check pending)                                    | 2            |
| Foundation | Design tokens and shared components                  | Tested (device check pending)                                    | 2            |
| Foundation | Five-tab navigation                                  | Tested (device check pending)                                    | 2            |
| Data       | Database driver and migrations                       | Tested (device check pending)                                    | 3            |
| Data       | Schema and seed catalogue                            | Tested (device check pending)                                    | 3            |
| Library    | Browse, search, filter, detail                       | Tested (device check pending)                                    | 3            |
| Library    | Exercise drawings and library credit line            | Tested (device check pending)                                    | 3.5          |
| Library    | Custom exercises and activity types                  | Tested (device check pending)                                    | 3, 4b        |
| Tracking   | Shared session lifecycle and recovery                | Tested (device check pending)                                    | 3, 4a        |
| Tracking   | Active-session bar                                   | Tested (device check pending)                                    | 4a           |
| Tracking   | Strength                                             | Tested (device check pending)                                    | 4a           |
| Tracking   | Bodyweight and calisthenics                          | Tested (device check pending)                                    | 4a           |
| Tracking   | Running, walking, cycling, cardio                    | Tested (device check pending)                                    | 4a           |
| Tracking   | HIIT and circuits                                    | Tested (device check pending)                                    | 4b           |
| Tracking   | Yoga, mobility, flexibility                          | Tested (device check pending)                                    | 4b           |
| Tracking   | Sports and other, custom metrics                     | Tested (device check pending; built-in results only)             | 4b           |
| Plans      | Built-in programs and adoption                       | Tested (device check pending)                                    | 5            |
| Plans      | Routine builder                                      | Tested (device check pending)                                    | 5            |
| Plans      | Scheduling                                           | Tested (device check pending; calendar view in 6)                | 5            |
| Insights   | History list, calendar, search, filters              | Tested (device check pending)                                    | 6a           |
| Insights   | Session detail, edit and delete                      | Tested (device check pending; interval timer not re-run)         | 6a           |
| Insights   | Personal records                                     | Tested (device check pending)                                    | 6a           |
| Insights   | Activity, strength, cardio, consistency analytics    | Tested (device check pending)                                    | 6b           |
| Insights   | Body metrics                                         | Tested (device check pending; profile fields in 7)               | 6b, 7        |
| Goals      | Goal creation and progress                           | Tested (device check pending)                                    | 6b           |
| Home       | Dashboard                                            | Tested (device check pending)                                    | 2, 4a, 5, 6b |
| Profile    | Profile, preferences, units                          | Tested (device check pending)                                    | 4a, 7        |
| Data       | Backup, restore, CSV export                          | Tested (device check pending; reset too)                         | 7, 8         |
| Quality    | End-to-end workflows, five-year performance check    | Tested (device check pending)                                    | 8            |
| Quality    | Accessibility audit (names, touch targets, contrast) | Tested (device check pending; TalkBack not yet run)              | 8            |
| Release    | App icon, splash, identifiers, permissions           | Implemented (shown only in the standalone build)                 | 9            |
| Release    | Signed release APK build (local)                     | Installed on the owner's phone; updates keep data (v1 → v3 → v4) | 9            |
| Release    | Public release checklist                             | Written (docs/RELEASE.md)                                        | 9            |
| Design     | Light and dark themes, Appearance setting            | Tested (device check pending)                                    | 10c          |
| Design     | "Iron & plates" redesign (docs/DESIGN.md)            | Tested (device check pending; not yet seen on a phone)           | 10c          |
| Tracking   | Plate calculator and warm-up sets                    | Tested (device check pending)                                    | 10a          |
| Insights   | Sets per muscle group                                | Tested (device check pending)                                    | 10a          |
| Insights   | Monthly report                                       | Tested (device check pending)                                    | 10a          |
| Tracking   | Supersets (workouts and routines)                    | Tested (device check pending)                                    | 10b          |
| Tracking   | Rest-ends alert when locked                          | Tested with a mock (device check pending: needs a real phone)    | 10d          |
| Body       | Progress photos, compare, separate photo backup      | Tested with mocks (device check pending: camera and files)       | 10d          |
| Insights   | Muscle heatmap (front and back)                      | Tested (device check pending)                                    | 10e          |

## Renamed to Galaw (2026-12-05, owner request)

- "FitTrack" is a registered US trademark for health software, so the app is now **Galaw** (Filipino for "movement"). Every name users see, the database file (`galaw.db`), backup and CSV file names and the build output (`dist/galaw-<version>-<code>.apk`) changed.
- New package and iOS bundle id `io.github.jessyforg.galaw`, `versionCode` 7. Android treats it as a new app: it installs next to FitTrack. Move data with Profile → Your data → Save a backup in FitTrack, then Restore in Galaw.
- Backups now carry `app: "galaw"`; backups and photo backups made by FitTrack (`app: "fittrack"`) still restore (`LEGACY_BACKUP_APP` in `src/domain/backup.ts`, unit-tested).
- Unchanged on purpose: the release key, its folder and `FITTRACK_UPLOAD_*` property names (see [RELEASE.md](RELEASE.md)), and dated plans in `docs/superpowers/plans/`.

## Fixes (2026-12-08, versionCode 9)

- Buttons side by side were different sizes: a long label wrapped to two lines, and two rows let the second button drop to its own line. Shared `ButtonRow` (`src/design`) now gives each button an equal width, and `Button` keeps its label on one line, shrinking the font to fit. Used in confirm dialogs, the unfinished-session card, progress photos, the interval timer and strength exercise cards. Checked on an Android emulator at font size 1.0, 1.5 and 2.0: equal sizes, no clipped labels. Device check pending.

## Fixes (2026-12-05)

- Tab bar (ships as versionCode 8): the "Track" label was clipped to "Trac" on Android (seen on a 1080×2400 emulator). `adjustsFontSizeToFit` measured the label narrower than it drew; it is removed. The 1.3× font-scale cap already keeps the longest label ("Insights") inside its tab, checked at Android's largest font size (2.0×). `navigation.test.tsx` covers it.
- Flaky tests: the first screen test in a suite paid for loading the whole app (about 8 s, more on a cold Jest cache under load) inside its 15 s timeout, so a different test timed out on each slow run. `jest.setup.ts` now loads the routes in a `beforeAll` with its own budget, for suites that call `renderRouter`. A full cold-cache run under load passes (98 suites, 1158 tests).
- Known limitation, Expo Go only: Restore from a backup fails with "Missing 'READ' permission". Expo Go limits each project to its own folder, and the document picker copies the file outside it. The release build allows its own cache folder, so Restore is expected to work there; still to be checked on a device.

## Phase 8 changes

- Performance: migration 008 adds an index on `sessions(status, started_at, id)`. On five years of generated data (about 1,180 sessions and 18,000 sets), the first page of history went from 44 ms to 1 ms and an exercise's history from 59 ms to 3 ms (Node on a desktop). The Body screen lists 30 measurements at a time with "Show more", instead of every entry.
- Backups from an older app version now restore: the database is rebuilt at the backup's version, its rows are loaded, and the newer migrations run, all in one transaction. Before this, adding any migration would have made earlier backups unusable.
- Data loss fixed: a number field that saves when you leave it (routine targets, height) now also saves if the screen closes first, and clearing it saves "empty". The profile name saves as you type, like session notes, not only when the field loses focus.
- Accessibility: muted caption text raised to 5.3:1 contrast (was 4.45:1 on raised cards). Inputs, chips and stepper buttons have a 3:1 border (`controlBorder`). Goal rows are read once, as one button with the goal's full status, and are at least 48dp tall.

## Exercise picker (after Phase 9, owner request 2026-11-21)

- Adding exercises to a workout or a routine: search matches every word in any order ("bench barbell"); Muscle and Equipment filter chips; each row shows the drawing and "Chest · Barbell"; an info button opens how to do the exercise. Tick several exercises, then "Add N exercises" adds them in the order ticked, all in one write (nothing is added if one fails). The exercise library search uses the same word matching. Device check pending (ships as versionCode 3).
- The Exercise library card is now the first item on the Plans tab (it was below the program list). It is also on the Track tab.

## Visual consistency (2026-11-21, owner request)

- One `IconButton` (48 dp square, 20 dp icon) for every icon-only control: removing sets and exercises, moving routine items, deleting measurements, calendar months, exercise info. One `CheckButton` for marking sets and interval rounds done.
- Icon sizes come from `iconSize` (16, 20, 24, 28) and pressed and disabled looks from `stateOpacity`; before, screens used five icon sizes and four pressed looks.
- The rest banner's "+30 s" and "Skip" are outlined pills, so they read as buttons.
- `src/design/consistency.test.ts` fails if a screen types its own icon size or opacity, or adds a hand-made icon button.

## Routine weights and total lifted (2026-11-21, owner request)

- Routine editor: a Weight field for each lifting exercise (kg or lb, saved in grams); starting the routine fills every set with it, and the routine shows "3 × 8–12 · 60 kg".
- During a strength workout: a "Total lifted" card at the top (reps × weight of done working sets with ordinary load, as in the summary; warm-ups, assisted and added-weight sets excluded) with the number of sets done, and "Lifted …" under each exercise. The summary calls it "Total lifted" (was "Volume").

## Compact type scale (2026-11-21, owner request)

- Smaller, more modern text after Material 3 sizes: body 14 (was 15), headings and buttons 15 (17), labels 12 (13), screen titles 20 (22), big numbers 28 (32), number fields 22 (28), interval timer 64 (72). Titles and big numbers have slightly tighter letter spacing. All text uses these tokens, so every screen changed together; the system font size setting still enlarges it.

## Workout set table (2026-11-21, owner request)

- Strength and mobility workouts show each exercise as a compact table, one row per set: SET · PREVIOUS · KG (or +KG / −KG / SEC) · REPS · ✓, in the style common to workout loggers. Inputs are small boxes with no −/+ buttons (`NumberField compact`). Tapping the previous value copies last time's set into the row; tapping the set number asks to remove it; ticking turns the row green (`doneSurface`) and gives a short vibration. Warm-up sets show "W". A Volume · Sets strip replaces the Total lifted card. The separate "Last time: …" line under each exercise was removed (2026-11-21); the PREVIOUS column shows it per set.

## Phase 10 (2026-11-23, owner request)

- **Theme (10c):** Profile → Appearance: System, Light or Dark, applied at once. Both palettes are contrast-tested. Titles and figures use Barlow Semi Condensed.
- **Redesign (10c):** pill-shaped buttons; section titles above cards with "All …" links; Home has today's date, a week strip (a filled plate for each day trained) and larger figures; history rows and Track categories carry their activity's plate colour; the selected tab sits on a soft pill; workout exercises show their drawing; new icon and splash colours. Not yet checked on the phone.
- **Plates and warm-up (10a):** a calculator button on every lifting exercise in a workout opens a sheet: the working weight (the heaviest set entered), the plates for each side drawn in competition colours (barbells only), and warm-up sets from a preset (Light, Standard, Thorough) that "Add N warm-up sets" puts before the working sets. Bar weight and owned plates are saved per unit. Warm-ups show "W"; working sets keep their own numbers 1, 2, 3.
- **Sets per muscle group (10a):** Insights → Progress, for this week, month or year: completed working sets per primary muscle.
- **Monthly report (10a):** Insights → Progress → Monthly report: sessions, active time, active days, lifted and distance with the change from the previous month, the month's records, most trained exercises and sets per muscle; previous and next month.
- **Supersets (10b):** "Superset" under an exercise joins it to the next one (in a workout or in the routine editor); "Unlink" separates them. A superset's exercises share a coloured edge and a "Superset A" label, and the rest timer starts only after a set of the last exercise in it. Routines carry their supersets into the workouts started from them, and duplicated or adopted routines keep them.
- **Rest alert (10d):** Profile → Alert when rest ends (off by default; asks for notification permission when turned on, and explains if Android refuses). Each rest schedules one local notification for when it ends, with a vibration on the "Rest timer" channel; Skip, ticking another set or finishing the session cancels or replaces it. While Galaw is open the banner is enough, so no notification is shown. Nothing leaves the phone.
- **Progress photos (10d):** Body → Progress photos: Take photo (asks for the camera) or Choose photo (Android's photo picker, no permission), cropped 3:4. Photos stay in Galaw's private folder. Tap two to compare side by side with the days between; delete one or two. Data → Back up photos saves them all in one file, separate from the data backup; Restore photos adds the photos that are missing. "Delete all data" also deletes the photos.
- **Muscle heatmap (10e):** above the sets-per-muscle bars (Insights and the monthly report), front and back figures shade each trained muscle in four steps of plate blue, relative to the most-trained muscle. Drawn for Galaw from simple shapes; screen readers hear the list of muscles worked, and the bars carry the numbers. "Full body" exercises appear in the bars only.
