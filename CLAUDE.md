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

- `npm run typecheck`, `npm run lint`, `npm test` — all three must pass before reporting work done.
- `npm run format` — Prettier. `npx expo start` — dev server for Expo Go.
- `npx expo export --platform android --output-dir <scratch dir>` — confirms the Android bundle builds without a device.
- `npx expo-doctor` — dependency and config health.

## Exercise drawings

- The drawings in `assets/exercises/workout-guide/` are CC BY-SA 4.0: the app must keep the credit line at the end of the Exercise library (`DrawingCreditLine`: creator, source, "resized", licence link). The owner asked for no other credit UI; don't remove this one or `MEDIA_CREDIT`.
- Don't edit `exerciseMedia.generated.ts` by hand; re-run `scripts/import-workout-guide.mjs`.
- Do not use exercises-dataset images (Gym visual) — they are not licensed to this project.

## Database notes

- Inside `db.transaction(async (tx) => ...)` use only `tx`. The outer `db` queues behind the open transaction and would deadlock.
- Repositories call `notifyChange([...tables])` after a successful write so `useQuery` screens refresh.
- `node:sqlite` is for tests only (`src/db/testing/`); Metro cannot bundle it.
- Never edit a shipped migration or seed id; add a new migration.

## Expo and tooling notes

- Expo SDK 58 (React Native 0.88, React 19.3, TypeScript 6). Expo changes between SDKs: check the versioned docs at `https://docs.expo.dev/versions/v58.0.0/` rather than relying on memory.
- Add packages with `npx expo install <pkg>` (dev: `npx expo install -- --save-dev <pkg>`) so versions match the SDK. Only modules bundled in Expo Go may be used.
- Routes live in root `app/`. Never create `src/app/`: Expo Router would switch to it.
- `package.json` `overrides` pins `react-dom` to the installed React version (it is an unused optional peer). Do not reintroduce `legacy-peer-deps`: it stopped npm installing peers, which broke `expo start --tunnel` (`@expo/ws-tunnel` needs `ws` 8). Check with `npm ls` (no `invalid`/`UNMET`) and `npx expo-doctor`.
- React Native Testing Library 14 is async: `await render(...)`, `await fireEvent.press(...)`. Its guide is at `node_modules/@testing-library/react-native/docs/guides/llm-guidelines.md`.
- Router tests: `renderRouter(path.resolve(__dirname, '<to>/app'))`, never `'./app'`. On Windows a drive-letter case mismatch loads a second copy of React.
- Jest maps `lucide-react-native` to its CommonJS build (see `jest.config.js`).
- Typed routes (`.expo/types/router.d.ts`) regenerate when the dev server starts: after adding a route, run `CI=1 timeout 90 npx expo start --offline` once before `npm run typecheck`.
- The React Compiler lint rules are on: no `setState` inside effects.
