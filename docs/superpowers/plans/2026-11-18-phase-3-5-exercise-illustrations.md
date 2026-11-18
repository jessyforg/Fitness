# Phase 3.5 — Exercise Illustrations and Larger Catalogue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Every exercise that has an open-licensed drawing shows it (thumbnail in the library list, three movement frames on the detail page), the catalogue grows from 46 to 295 exercises with our own descriptions and instructions, and the app credits the artwork as its licence requires.

**Architecture:** A committed import script converts the workout-guide drawings (CC BY-SA 4.0) to 256 px WebP files under `assets/exercises/workout-guide/` and generates a static `require()` map (Metro needs static requires). Exercises reference drawings through `exercises.media_uri = 'workout-guide:<slug>'`, set by seed migration `003`. Screens resolve the key through the generated map; no SQL changes beyond the migration.

**Spec:** Owner's choice of "option 1" (2026-11-18); docs/PRODUCT_REQUIREMENTS.md Module C ("illustrations supported architecturally"); docs/DATABASE_SCHEMA.md (`media_uri`); CLAUDE.md.

## Global Constraints

- Source: `bryllim/workout-guide`, commit `aac5992`, drawings CC BY-SA 4.0 (Bryl Lim, adapted in part from Everkinetic, CC BY-SA 4.0). Text metadata (names, muscles) is used only as a starting point; all descriptions and instructions are our own.
- Not used: exercises-dataset media (Gym visual, not licensed to us); exercises-dataset text (unclear provenance).
- Credit must appear in the app: creator, source links, licence name and link, and the change made ("resized to 256 px and converted to WebP"). Our converted drawings stay CC BY-SA 4.0.
- No new runtime dependency. `sharp` is used only by the import script and installed with `npm install --no-save sharp`.
- Total added image size ≤ 6 MB. Shipped seed ids never change; new data arrives in migration `003`.
- Cardio entries from the source (running, rowing, swimming, …) are activity types, not exercises: not imported.

## Decisions

| Decision                                                                                                             | Why                                                              |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 256 px WebP, quality 60 (~4.4 MB for 867 frames)                                                                     | Crisp on phone screens; SVG strings would be ~26 MB              |
| White line art kept as-is                                                                                            | Matches the dark theme; a future light theme can use `tintColor` |
| 40 existing exercises get drawings (31 exact name matches, 9 aliases e.g. "Bench Press" → our "Barbell bench press") | No duplicate entries                                             |
| Assisted machine exercises use `reps_weight` and say "record the assistance weight"                                  | The machine's weight is the useful number                        |

## Review Focus

1. **An exercise without a drawing** (custom exercises, 6 seeded ones) → no empty box or broken image; layout unchanged. Test in Task 3.
2. **A `media_uri` that is not in the generated map** (e.g. a later data change) → treated as "no drawing", never a crash. Test in Task 3.
3. **Screen readers** → list thumbnails are decorative (hidden); detail frames are labelled "<name>, position 1 of 3". Test in Task 3.
4. **Upgrading an existing install** (database already at version 2 with user custom exercises) → migration 3 adds the new exercises without touching custom ones; a custom exercise whose name now matches a new built-in still exists. Test in Task 2.
5. **Large font scale** → the frames row wraps rather than overflowing. Manual device check.

---

### Task 1: Import script, converted drawings, media map

**Files:** Create `scripts/import-workout-guide.mjs`, `assets/exercises/workout-guide/**` (WebP, `ATTRIBUTION.md`, `LICENSE-ASSETS`), `src/features/catalog/exerciseMedia.generated.ts`, `src/features/catalog/exerciseMedia.ts`, `src/features/catalog/exerciseMedia.test.ts`.

**Produces:**

- `node scripts/import-workout-guide.mjs <path-to-workout-guide-clone> <slug-list-file>` writes the frames for the listed slugs and regenerates the map.
- `EXERCISE_MEDIA: Record<string, readonly [number, number, number]>` (generated; keys are workout-guide slugs).
- `exerciseFrames(mediaUri: string | null): readonly ImageSourcePropType[] | null` — `null` for null, unknown scheme or unknown slug.
- `MEDIA_CREDIT` constant: credit text and links shown in the app.

Tests: known key returns 3 frames; `null`, `'other:x'`, `'workout-guide:missing'` return `null`.

- [ ] TDD cycle → commit `feat(catalog): exercise drawings from workout-guide (CC BY-SA 4.0)`

### Task 2: Seed migration 003

**Files:** Create `src/db/seed/workoutGuide.ts` (`SEED_EXERCISES_V3: SeedExercise[]`, `SEED_MEDIA_V3: Record<existingExerciseId, slug>`), `src/db/migrations/003_seed_illustrated_exercises.ts`; modify `src/db/seed/catalog.ts` (`SeedExercise.mediaSlug?: string`), `src/db/migrations/index.ts`, `src/db/seed/catalog.test.ts`.

Tests: all seed exercises (v2 + v3) pass the existing validity checks and have unique names; every `mediaSlug` and every `SEED_MEDIA_V3` slug resolves in `EXERCISE_MEDIA`; after migrating, exercise count = 46 + 249 and 40 existing rows have `media_uri`; upgrading a version-2 database that holds a custom exercise keeps it unchanged; re-running `003` changes nothing.

- [ ] TDD cycle → commit `feat(db): 249 more exercises with drawings (migration 003)`

### Task 3: Show drawings

**Files:** Modify `src/features/catalog/types.ts` (`mediaUri: string | null` on summary and detail), `catalogRepository.ts`, `LibraryScreen.tsx`, `ExerciseDetailScreen.tsx`; create `src/features/catalog/ExerciseFrames.tsx`, tests in `library.test.tsx`.

- List rows show frame 1 as a 48 dp thumbnail (decorative, hidden from screen readers); rows without a drawing keep the current layout.
- Detail shows the three frames in a wrapping row, each labelled "<name>, position N of 3", with a small credit line "Illustration: Bryl Lim, after Everkinetic · CC BY-SA 4.0" linking to the credits screen.

Tests: bench press detail has three labelled frames and the credit link; a custom exercise detail has no frames; list rows include an image only when a drawing exists.

- [ ] TDD cycle → commit `feat(catalog): show exercise drawings`

### Task 4: Credits screen

**Files:** Create `app/about.tsx`, `src/features/profile/AboutScreen.tsx`, test; modify `ProfileScreen.tsx`.

Profile gets an "About and credits" row (all builds). The screen lists: app name and version (from `expo-constants`), the illustration credit (creator, Everkinetic source, licence with link, changes made), and the statement that FitTrack keeps all data on the device. Links open with `Linking.openURL`.

Tests: Profile → About and credits shows the credit text and a "CC BY-SA 4.0" link.

- [ ] TDD cycle → commit `feat(profile): about and credits screen`

### Task 5: Docs and verification

Update DATABASE_SCHEMA (media_uri format, migration 003), ARCHITECTURE (assets pipeline), PRODUCT_REQUIREMENTS / FEATURE_STATUS / ROADMAP (Phase 3.5), TESTING_STRATEGY (device checklist: drawings visible, large font), README (credits). Run typecheck, lint, tests, format check, Android export (record bundle and asset size), expo-doctor. Commit `docs: record Phase 3.5 results`.
