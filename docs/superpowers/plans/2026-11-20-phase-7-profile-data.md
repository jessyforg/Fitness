# Phase 7 — Profile, Settings, Export, Backup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** The owner controls their profile, preferences and data: a profile screen, a JSON backup that restores exactly, CSV exports, and a confirmed reset.

**Architecture:** Validation and CSV formatting are pure (`src/domain/backup.ts`, `src/domain/csv.ts`). `src/features/data/dataRepository.ts` reads and writes whole tables inside one transaction. File access goes through `src/features/data/files.ts` (the only module importing `expo-file-system`, `expo-sharing`, `expo-document-picker`), mocked in tests. Profile fields use the existing `user_profile` and `profile_preferences` tables: no migration.

**Spec:** docs/PRODUCT_REQUIREMENTS.md Modules F, H; docs/DEVELOPMENT_ROADMAP.md Phase 7; CLAUDE.md.

## Decisions

| Decision                                                                                                                                                                                                                                                                 | Why                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Dependencies (owner approved 2026-11-20): `expo-file-system`, `expo-sharing`, `expo-document-picker`. No `zod`: the backup check is hand-written and tested                                                                                                              | File access needs native modules; fewer dependencies                                                      |
| Backup = every table, every row, plus `schemaVersion` (`PRAGMA user_version`), `format: 1`, `app: 'fittrack'`, `exportedAt`                                                                                                                                              | Restoring every row is the only way "identical data" holds, including built-ins the user's rows reference |
| Restore: validate the whole file first (shape, app marker, format, schema version, known tables and columns, value types), then in one transaction delete all rows and insert the backup's, with foreign keys deferred to commit. Any failure rolls back: no data change | Module H: validated before anything is written                                                            |
| A backup from another schema version is refused with a clear message. A future migration that changes tables must add an upgrade step for older backups                                                                                                                  | Honest now; documented for later                                                                          |
| Backups and CSVs are written to the app cache and handed to Android's share sheet (save to Drive, Downloads, send)                                                                                                                                                       | No storage permission; the user chooses where it goes                                                     |
| CSV exports: sessions, sets, body measurements; one file each; values in the user's units with the unit in the header (`weight_kg`)                                                                                                                                      | Readable in a spreadsheet                                                                                 |
| Reset: type RESET to confirm; drops every table and re-runs the migrations, giving a fresh install                                                                                                                                                                       | Simple and complete                                                                                       |
| Profile: name, fitness level, height, week starts on, preferred categories, objectives, available equipment. Body weight and measurements stay in Body measurements; weekly targets are goals                                                                            | No duplicate places for the same data                                                                     |

## Review Focus

1. Backup → restore on an empty install reproduces every table exactly.
2. A corrupt, foreign, newer- or older-version file is rejected with a message and no data change; a file that passes the check but violates a constraint also changes nothing.
3. Restoring or resetting while a session is in progress.
4. CSV escaping (commas, quotes, new lines in notes) and units.

---

### Task 1: Domain — backup validation and CSV

### Task 2: Data repository — export, restore, reset, CSV rows

### Task 3: Profile repository and screen

### Task 4: Data screen (backup, restore, CSV, reset) with the files adapter

### Task 5: Docs, verification, review, merge
