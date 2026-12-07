# Galaw

A personal fitness tracking app for Android and iOS: plan activities, log workouts, and analyse progress across strength, bodyweight, cardio, HIIT, mobility and sports. Local-first and fully usable offline.

**Status:** Phases 1–9 complete; Phase 10 (supersets, plate calculator, progress photos, muscle heatmap, redesign) is built and awaiting review on a phone. Phase-by-phase status: [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md); feature-by-feature: [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md).

## Stack

React Native, Expo, TypeScript (strict), Expo Router, Expo SQLite, Zustand, Lucide icons.

## Documentation

| Document                                             | Contents                                           |
| ---------------------------------------------------- | -------------------------------------------------- |
| [Project overview](docs/PROJECT_OVERVIEW.md)         | Vision, audience, principles                       |
| [Product requirements](docs/PRODUCT_REQUIREMENTS.md) | What each module must do, and what is out of scope |
| [Architecture](docs/ARCHITECTURE.md)                 | Code structure, layering, key technical decisions  |
| [Database schema](docs/DATABASE_SCHEMA.md)           | Tables, conventions, integrity rules               |
| [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)   | Phases and acceptance criteria                     |
| [Feature status](docs/FEATURE_STATUS.md)             | Planned / in progress / implemented / tested       |
| [Testing strategy](docs/TESTING_STRATEGY.md)         | What is tested and how                             |

## Credits

Exercise drawings: Bryl Lim, [workout-guide](https://github.com/bryllim/workout-guide), partly adapted from [Everkinetic](https://github.com/everkinetic/data). Licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); resized to 256 px WebP for the app. The converted files in `assets/exercises/workout-guide/` remain CC BY-SA 4.0. In the app, the credit is the last line of the Exercise library.

## Getting started

Requirements: Node.js 22.13+ or 24+, and the **Expo Go** app (SDK 58) on your Android phone. The phone and computer must be on the same network.

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. In development builds, Profile → **Component gallery** shows every shared UI component.

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run typecheck` | TypeScript check (strict)                     |
| `npm run lint`      | ESLint (Expo config + Prettier compatibility) |
| `npm test`          | Jest test suite                               |
| `npm run format`    | Format all files with Prettier                |
