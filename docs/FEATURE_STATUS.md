# Feature status

Last updated: 2026-11-18 (end of Phase 4a).

Legend:

- **Planned** — designed, no code.
- **In progress** — partly built.
- **Implemented** — built and manually checked.
- **Tested** — implemented and covered by passing automated tests.

Phase 2 to 4a items are covered by automated tests and the Android bundle builds, but they have not yet been checked on the owner's phone (see the device checklists in [TESTING_STRATEGY.md](TESTING_STRATEGY.md)). They are marked "Tested (device check pending)".

| Area       | Feature                                           | Status                                                     | Phase               |
| ---------- | ------------------------------------------------- | ---------------------------------------------------------- | ------------------- |
| Foundation | Project scaffold, linting, test runner            | Tested (device check pending)                              | 2                   |
| Foundation | Design tokens and shared components               | Tested (device check pending)                              | 2                   |
| Foundation | Five-tab navigation                               | Tested (device check pending)                              | 2                   |
| Data       | Database driver and migrations                    | Tested (device check pending)                              | 3                   |
| Data       | Schema and seed catalogue                         | Tested (device check pending)                              | 3                   |
| Library    | Browse, search, filter, detail                    | Tested (device check pending)                              | 3                   |
| Library    | Exercise drawings and library credit line         | Tested (device check pending)                              | 3.5                 |
| Library    | Custom exercises and activity types               | In progress (exercises tested; activity-type screen in 4b) | 3, 4b               |
| Tracking   | Shared session lifecycle and recovery             | Tested (device check pending)                              | 3, 4a               |
| Tracking   | Active-session bar                                | Tested (device check pending)                              | 4a                  |
| Tracking   | Strength                                          | Tested (device check pending)                              | 4a                  |
| Tracking   | Bodyweight and calisthenics                       | Tested (device check pending)                              | 4a                  |
| Tracking   | Running, walking, cycling, cardio                 | Tested (device check pending)                              | 4a                  |
| Tracking   | HIIT and circuits                                 | In progress (simple tracker: timer, intensity, notes)      | 4b                  |
| Tracking   | Yoga, mobility, flexibility                       | In progress (simple tracker: timer, intensity, notes)      | 4b                  |
| Tracking   | Sports and other, custom metrics                  | In progress (simple tracker; no custom metrics yet)        | 4b                  |
| Plans      | Built-in programs and adoption                    | Planned                                                    | 5                   |
| Plans      | Routine builder                                   | Planned                                                    | 5                   |
| Plans      | Scheduling                                        | Planned                                                    | 5                   |
| Insights   | History list, calendar, search, filters           | Planned                                                    | 6                   |
| Insights   | Session detail and edit                           | Planned                                                    | 6                   |
| Insights   | Personal records                                  | Planned                                                    | 6                   |
| Insights   | Activity, strength, cardio, consistency analytics | Planned                                                    | 6                   |
| Insights   | Body metrics                                      | Planned                                                    | 6, 7                |
| Goals      | Goal creation and progress                        | Planned                                                    | 6                   |
| Home       | Dashboard                                         | In progress (empty-state shell only)                       | 2 (shell), 6 (data) |
| Profile    | Profile, preferences, units                       | In progress (units tested; rest in 7)                      | 4a, 7               |
| Data       | Backup, restore, CSV export                       | Planned                                                    | 7                   |
| Release    | Android standalone build                          | Planned                                                    | 9                   |
