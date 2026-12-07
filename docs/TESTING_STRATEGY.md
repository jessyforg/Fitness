# Testing strategy

Status: tooling in place since Phase 2 (Jest 30 + jest-expo, React Native Testing Library 14). Current suite: design tokens and contrast, number parsing, shared components, navigation, unit and date conversion, migrations and schema constraints, seed catalogue validity, catalogue repository, session lifecycle and persistence, database provider and live queries, exercise library workflows, end-to-end workflows, a five-year performance check and an accessibility audit (Phase 8).

## Principles

- Test behaviour that protects data and numbers first: persistence, calculations, records, backup.
- Run the real SQL. Repository tests execute the actual migrations and queries, not mocks.
- A result is only reported as passing when the command was run and its output seen.
- Typecheck, lint and the full test suite run before every phase report.

## Layers

| Layer                        | What it covers                                                                                                                           | How                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Domain unit tests            | Unit conversion, pace, speed, volume, estimated one-rep max, streaks, completion rate, record detection, goal progress, date handling    | Jest, pure functions, table-driven cases                                                    |
| Repository integration tests | Migrations, constraints, foreign keys, session lifecycle, recovery, routine and program operations, analytics queries, backup round-trip | Jest against a Node SQLite engine through the same driver interface the app uses            |
| Component and flow tests     | Key flows: log a set, finish a session, resume an interrupted session, build a routine, adopt a program                                  | React Native Testing Library                                                                |
| End-to-end workflows         | Whole journeys across screens: first workout to history and records, a run reaching a goal, a planned routine, backup → reset → restore  | `src/features/workflows.test.tsx`: real routes and SQLite; only file sharing is mocked      |
| Performance                  | Every screen query, logging and finishing, backup and CSV on five years of generated data; hot queries use indexes                       | `src/features/performance.test.ts`; budgets are for Node, set well below what a phone needs |
| Accessibility audit          | On every screen, each pressable control has a role, a spoken name and a 48dp touch target; text and control contrast                     | `src/features/accessibility.test.tsx`, `src/design/tokens.test.ts`                          |
| Manual device checks         | Behaviour on the real Android phone: force-close recovery, keyboard handling, performance, notifications                                 | Checklist per phase, results recorded in the phase report                                   |

Repository tests use Node's built-in `node:sqlite` (no extra dependency) through `src/db/testing/`. `createTestDb()` returns a migrated in-memory database; pass a file path to test closing and reopening. In app-level tests, `jest.setup.ts` replaces the device driver with an empty `node:sqlite` database, which `DatabaseProvider` migrates as on a first launch.

## Required coverage

| Area               | Must verify                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Database integrity | Migrations apply from empty and are repeatable; constraints reject invalid values; foreign keys hold                 |
| Sessions           | Create, edit, finish, discard; one active session only; finishing twice does not duplicate                           |
| Recovery           | An in-progress session with partial sets is restored exactly after a simulated restart                               |
| Persistence        | Records are present after closing and reopening the database                                                         |
| Units              | kg ↔ lb and km ↔ mi round-trip at display precision; canonical storage is exact                                      |
| Cardio maths       | Pace and speed for typical and edge inputs, including zero distance or duration                                      |
| Strength maths     | Volume excludes warm-ups and incomplete sets; one-rep-max estimate only within its valid range                       |
| Records            | Detected on finish; recomputed on edit and discard; never created from discarded sessions                            |
| Routines           | Create, edit, delete, duplicate, reorder; edits do not change past sessions                                          |
| Programs           | Adoption creates an independent copy; the built-in is unchanged                                                      |
| Analytics          | Results match hand-calculated values on fixture data; empty data yields empty results, not zeros presented as facts  |
| Backup             | Export then restore reproduces identical rows; invalid files are rejected with no data change; older backups upgrade |
| Timezones          | `local_date` grouping is stable when the device timezone changes                                                     |

## Device checklists

### Phase 10 (pending, for the owner; versionCode 8)

1. Install versionCode 8 over the previous version: all workouts, routines and body entries are still there.
2. The tab bar labels are not cut off ("Track" used to show as "Trac").
3. Profile → Appearance: System, Light and Dark apply at once, and every screen is readable in both themes.
4. Home shows today's date, a week strip with a filled plate on each day trained, and larger figures.
5. Buttons are pill-shaped; history rows and Track categories carry their activity's colour; the selected tab sits on a soft pill.
6. The new app icon and splash screen look right.
7. In a strength workout, the calculator on a barbell exercise shows the plates per side and the warm-up sets.
8. "Add N warm-up sets" puts the warm-ups before the working sets, marked "W"; working sets stay numbered 1, 2, 3.
9. Change the bar weight or owned plates, then start another workout: they are kept.
10. "Superset" joins an exercise to the next: both get a coloured edge and a "Superset A" label.
11. In a superset the rest timer starts only after a set of the last exercise.
12. A routine with a superset carries it into a workout started from it; "Unlink" separates them.
13. Profile → Alert when rest ends: turn it on and allow notifications.
14. Finish a set and lock the phone: a notification and a vibration arrive when the rest ends.
15. Skip the rest, or tick another set before it ends: no notification arrives.
16. Body → Progress photos: take a photo (asks for the camera) and choose one from the gallery.
17. Tap two photos to compare them side by side with the days between; delete one.
18. Data → Back up photos, then Restore photos: missing photos come back.
19. Insights → Progress: sets per muscle group for week, month and year, with the front and back heatmap.
20. Monthly report: the figures match the month's training; previous and next month work.
21. Profile → Your data → Restore from a backup works in the release build (it fails in Expo Go).

### Phase 8 (pending, for the owner)

1. Turn on TalkBack (Settings → Accessibility). Swipe through Home, Track, a running session and Goals: every button says what it does; a goal is read once, with its progress.
2. Text fields, number boxes and chips have a visible outline on every screen.
3. Profile: type a new name and go straight to another tab without closing the keyboard; come back: the name is kept.
4. Edit a routine: change a target and press back right away without closing the keyboard; open the routine again: the change is kept. Clear a target and leave: it stays empty.
5. Restore the backup you saved in the Phase 7 checklist (made by the previous version): it restores and everything is there.
6. Body measurements with more than 30 entries: the list shows 30 and a "Show more" button.
7. With a few months of real use, Insights → History, an exercise page and Home open without a visible delay.

### Phase 7 (pending, for the owner)

1. Profile: enter your name, fitness level and height; leave and come back: they are kept. Switch Distance unit to mi: height shows in inches.
2. Profile → Week starts on Sunday: Insights "This week" and Home now count from Sunday.
3. Profile → Your data → Save a backup: the share sheet opens; save the file to Google Drive or Downloads.
4. Restore from a backup with that file: it shows the backup date and counts and asks first; after Restore, everything is as it was.
5. Restore with a file that is not a backup (any photo or text file): a clear message, and your data is unchanged.
6. Sessions (CSV): open the file in Google Sheets; notes with commas and line breaks stay in one cell; weights are in your unit.
7. Reset: the button stays disabled until you type RESET; after confirming, the app is like a fresh install. Then restore your backup to get everything back.

### Phase 6b (pending, for the owner)

1. Insights opens on Progress: "This week" shows your real sessions, active time and days; This month and This year change them; each says how it compares with the previous period.
2. "Sessions per week" draws 12 bars that fit the screen; "Show values" lists them.
3. After two bench sessions, "Barbell bench press: heaviest set" draws a line; Profile → lb shows it in pounds.
4. After two runs with distances, distance and pace charts appear; a run without a distance is left out, not drawn as zero.
5. Profile → Body measurements: log your weight for today and yesterday; the chart and list appear; deleting asks first; a typo like 8 kg is refused.
6. Profile → Goals → New goal "4 sessions a week": progress comes from this week's sessions. Delete a session from history: the progress goes down. Archive and restore the goal.
7. Home with history: this week's numbers, day streak, goals, recent activity and recent records. A fresh install still shows only the welcome message.

### Phase 6a (pending, for the owner)

1. Finish two bench press sessions on different days, the second heavier: its summary shows "New records"; the first one's records appear in its own summary too.
2. Insights: both sessions are listed, newest first, with sets, volume and the number of records. Search a word from a session's notes: only that session remains.
3. Calendar: days with sessions have a dot; tapping one lists its sessions; Previous month on an empty month says "No sessions in …".
4. Open the heavier session → Edit session: lower the weight, Done editing. The summary shows the new weight and no "New records"; the exercise page shows the first session's weight as "Heaviest weight".
5. Delete from history asks first; afterwards the session is gone from Insights, and a planned day it completed is planned again.
6. Library → Barbell bench press: "Your records" and "Recent sessions" appear; a never-logged exercise shows neither.
7. Profile → lb: records and history show pounds.

### Phase 5 (pending, for the owner)

1. Plans → Programs: filter by level and days a week; open "Beginner Full Body" and read each day's exercises and targets.
2. Start this program → Next Monday. Plans shows "Active program" with the next planned days.
3. Start another program: it asks before replacing the current one.
4. My routines → New routine → name it, pick an activity, Create, add exercises, change sets and reps, move one up and down.
5. Open the routine → Start now: the session has the exercises with "Target: 3 × 8–12" and the sets ready.
6. Open a routine → Plan it → Today. Home shows "Today" with Start; finish it and Home shows it as done.
7. Edit the routine afterwards: the finished session in history keeps what you actually did.

### Phase 4b (pending, for the owner)

1. Track → HIIT: set 3 rounds, 20 s work, 10 s rest, Start timer. The countdown runs; the phone vibrates when work turns to rest.
2. Pause, then **force-close the app**, reopen and open the session: it is still paused at the same second. Resume, Skip.
3. Add an exercise to the circuit and tick it for the current round.
4. Finish early: the summary shows "Rounds 1 of 3" (or however many you completed).
5. Track → Yoga: "Add pose or exercise" shows stretches first; "Show all exercises" shows the rest. Log a hold.
6. Track → Football: add "Goals", enter 0, finish: the summary shows Goals 0.
7. Track → Add an activity: "Padel" in Sports and other, Save and start. It starts and appears on Track afterwards.
8. With the largest font size, the big interval countdown shrinks to fit instead of clipping.

### Phase 4a (pending, for the owner)

1. Track: tap "Weight training". The session opens and a green bar appears above the tabs on every tab.
2. Add "Barbell bench press", enter a weight and reps, tick the set: a rest countdown appears; "+30 s" and "Skip" work.
3. **Force-close the app mid-workout** (swipe it away), reopen: Home shows "Unfinished session"; Resume shows every set exactly as entered.
4. Add a set: it starts with the previous set's values. Remove a set: it asks first.
5. Finish: a summary shows sets and volume. Start the same exercise next time: "Last time: …" appears.
6. Profile → Weight unit lb: the tracker shows pounds; switching back shows the same weights in kg.
7. Track → Running: enter distance and duration; pace and speed appear. Finish and check the summary.
8. Track → Yoga: intensity and notes save. Discard asks first and returns to Track.
9. With the keyboard open on a weight field, the field stays visible.

### Phase 3.5 (pending, for the owner)

1. Exercise library: most rows show a small drawing; scrolling the long list stays smooth.
2. Open "Barbell bench press": three drawings show the movement, with no credit text on the page.
3. Scroll to the end of the Exercise library: one grey credit line; tapping it opens the licence in the browser.
4. With Android's largest font size, the three drawings wrap onto more rows instead of overflowing.
5. Existing install: your custom exercises from Phase 3 are still there after updating.

### Phase 3 (pending, for the owner)

1. First launch shows "Preparing your data…" briefly, then the app.
2. Track → Exercise library: built-in exercises are listed; searching "bench" narrows the list; tapping a muscle chip filters it; "zzz" shows "No exercises match", and Clear filters resets.
3. Open an exercise: its muscles and numbered steps show.
4. New exercise: Save with nothing filled in shows what is missing. Create one, then find it by search.
5. Force-close the app (swipe it away) and reopen it: your custom exercise is still there.
6. Archive the custom exercise: it disappears from the list.

### Phase 2 (pending, for the owner)

Run `npx expo start`, open in Expo Go on Android, and check:

1. The app opens on a dark background with a light status bar.
2. All five tabs switch. From Profile → Component gallery, Android Back returns to Profile.
3. Gallery number field: typing `62,5` shows value 62.5; − and + stop at 0 and 500; typing `9999` then tapping elsewhere changes it to 500; the keyboard does not cover the field.
4. Gallery confirm dialog: Back and tapping outside the dialog both cancel ("Last pressed: cancelled discard").
5. Android Settings → largest font size: tab labels and buttons stay readable and nothing is clipped.

## Known limits

- The Node SQLite engine is not identical to the one on the device. Device checks cover that gap.
- iOS is not tested until public-release preparation.
- No automated end-to-end tests on a device in the MVP; the manual checklist stands in for them.
