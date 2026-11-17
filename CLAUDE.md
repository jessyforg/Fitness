# FitTrack — working rules

FitTrack is a local-first fitness tracking app (React Native, Expo, strict TypeScript, Expo Router, Expo SQLite, Zustand). The owner develops on Windows and tests on an Android phone. iOS is kept compatible but is not verified until public release.

Read these before changing anything substantial:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layering and where code goes
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — tables and data conventions
- [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) — current phase and its acceptance criteria
- [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md) — what actually exists

## Process

- Work one roadmap phase at a time. Report results and get the owner's approval before starting the next phase.
- Do not expand the MVP. The exclusion list is in [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md).
- Do not add a dependency, backend, or paid service without approval. Justify every new dependency.
- Before reporting a phase as done, run typecheck, lint and tests, and report the real output. Never claim something is tested that was not run.
- Update `docs/FEATURE_STATUS.md` and any affected doc in the same change as the code.

## Code rules

- Route files in `app/` stay thin: they render a screen from `src/features`.
- UI never touches the database. All SQL lives in feature repositories, which go through the driver in `src/db`.
- `src/domain` is pure TypeScript: no React, React Native, Expo or database imports. All calculations (units, pace, volume, records, streaks) live there and have unit tests.
- SQLite is the source of truth. Zustand holds UI state and the active session id only; do not mirror database rows in stores.
- Use design tokens and shared components from `src/design`. No hardcoded colours, spacing or font sizes in screens.
- No fake or placeholder statistics. Every number shown is computed from stored rows; otherwise show an empty state.

## Data rules

- Store weight in grams, distance in metres, duration in seconds, all as integers. Convert only for display and input.
- Store instants as UTC epoch milliseconds. Sessions and dated records also store `local_date` (`YYYY-MM-DD`).
- Schema changes go in a new numbered migration. Never edit a migration that has shipped.
- Write active-session data to SQLite as it is entered, never only on finish.
- Do not hard-delete anything a completed session references. Archive it.
- Multi-row writes run inside a transaction.

## Commands

To be filled in during Phase 2 (`typecheck`, `lint`, `test`, `start`).
