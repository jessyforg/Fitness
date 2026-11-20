# Phase 8 — Testing, optimisation, bug fixing (record)

Goal: the roadmap's Phase 8 acceptance: all tests pass, lists and charts stay responsive on years of data, no known data-loss bugs.

## Tasks and outcome

1. **Five years of test data.** `src/db/testing/generateHistory.ts` fills a migrated database deterministically: about 1,180 sessions (strength days with warm-ups and working sets, runs and rides with distances), 18,000 sets, 1,500 weigh-ins and some planned days.
2. **Performance check.** `src/features/performance.test.ts` times every screen query, logging and finishing a session, backup, restore and CSV on that data, and checks query plans. Finding: history pages and exercise history sorted every finished session (44 ms and 59 ms). Fix: migration 008, index `sessions(status, started_at, id)` (now 1 ms and 3 ms). The Body screen rendered every measurement; it now lists 30 at a time.
3. **Older backups.** Adding migration 008 would have made Phase 7 backups unrestorable. Restore now rebuilds the database at the backup's version, loads it, and runs the newer migrations, in one transaction.
4. **Data-loss review.** Number fields that commit on blur lost an edit if the screen closed first, and could not be cleared; the profile name saved only on blur. Both fixed (`useDebouncedCommit`, shared with session notes). All hard deletes were reviewed: none remove rows a finished session references.
5. **Accessibility.** `src/features/accessibility.test.tsx` renders 19 screens with data and requires every pressable element to have a role, a spoken name and a 48dp touch target. Findings fixed: goal rows (no minimum height; read twice). Contrast: muted text raised to 4.5:1+, and a 3:1 `controlBorder` for inputs, chips and steppers.
6. **End-to-end workflows.** `src/features/workflows.test.tsx`: first workout through history, records and home after a restart; a run reaching a distance goal; a planned routine started from Today; backup → reset → restore.
7. **Docs.** FEATURE_STATUS, ROADMAP, ARCHITECTURE (backup), DATABASE_SCHEMA (008), TESTING_STRATEGY (layers and the Phase 8 device checklist).

Not done here: TalkBack and real-phone timing, which need the device (checklist in TESTING_STRATEGY.md).
