# Testing strategy

Status: tooling in place since Phase 2 (Jest 30 + jest-expo, React Native Testing Library 14). Current suite: design tokens and contrast, number parsing, shared components, tab navigation.

## Principles

- Test behaviour that protects data and numbers first: persistence, calculations, records, backup.
- Run the real SQL. Repository tests execute the actual migrations and queries, not mocks.
- A result is only reported as passing when the command was run and its output seen.
- Typecheck, lint and the full test suite run before every phase report.

## Layers

| Layer                        | What it covers                                                                                                                           | How                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Domain unit tests            | Unit conversion, pace, speed, volume, estimated one-rep max, streaks, completion rate, record detection, goal progress, date handling    | Jest, pure functions, table-driven cases                                         |
| Repository integration tests | Migrations, constraints, foreign keys, session lifecycle, recovery, routine and program operations, analytics queries, backup round-trip | Jest against a Node SQLite engine through the same driver interface the app uses |
| Component and flow tests     | Key flows: log a set, finish a session, resume an interrupted session, build a routine, adopt a program                                  | React Native Testing Library                                                     |
| Manual device checks         | Behaviour on the real Android phone: force-close recovery, keyboard handling, performance, notifications                                 | Checklist per phase, results recorded in the phase report                        |

The Node SQLite engine (built-in `node:sqlite` or `better-sqlite3`) is chosen in Phase 3, based on which works cleanly with Jest on this machine.

## Required coverage

| Area               | Must verify                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Database integrity | Migrations apply from empty and are repeatable; constraints reject invalid values; foreign keys hold                |
| Sessions           | Create, edit, finish, discard; one active session only; finishing twice does not duplicate                          |
| Recovery           | An in-progress session with partial sets is restored exactly after a simulated restart                              |
| Persistence        | Records are present after closing and reopening the database                                                        |
| Units              | kg ↔ lb and km ↔ mi round-trip at display precision; canonical storage is exact                                     |
| Cardio maths       | Pace and speed for typical and edge inputs, including zero distance or duration                                     |
| Strength maths     | Volume excludes warm-ups and incomplete sets; one-rep-max estimate only within its valid range                      |
| Records            | Detected on finish; recomputed on edit and discard; never created from discarded sessions                           |
| Routines           | Create, edit, delete, duplicate, reorder; edits do not change past sessions                                         |
| Programs           | Adoption creates an independent copy; the built-in is unchanged                                                     |
| Analytics          | Results match hand-calculated values on fixture data; empty data yields empty results, not zeros presented as facts |
| Backup             | Export then restore reproduces identical rows; invalid files are rejected with no data change                       |
| Timezones          | `local_date` grouping is stable when the device timezone changes                                                    |

## Device checklists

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
