# Project overview

## What FitTrack is

A comprehensive personal fitness app for Android and iOS. It lets people of any fitness level plan activities, log workouts, and see how they are progressing. It covers many disciplines rather than gym training alone.

Product loop: **Plan → Perform → Track → Analyse → Improve.**

## Who it is for

Beginners through advanced lifters, runners and cyclists, home and bodyweight trainers, and people focused on mobility or general fitness. Different experience levels are served through flexible tracking screens, built-in programs and customisable goals.

## What sets it apart

1. Fast, intuitive workout logging.
2. Detailed, accurate analytics that mean something, without burying the user in numbers.

## Release strategy

Personal use first, public release later.

For the MVP:

- Free and open-source tooling wherever practical.
- Local-first: no backend, no account, no subscription, no mandatory paid service.
- Fully useful with no internet connection.

Public-release concerns (privacy, backup, accessibility, store requirements, optional cloud sync) shape the architecture but are not built early.

## Development environment

- Development machine: Windows 11.
- Test device: the owner's Android phone, via Expo Go.
- iOS: code stays cross-platform, but iOS is not verified until public-release preparation. Building for iOS needs macOS or a cloud build, and installing a standalone iOS build needs a paid Apple Developer account.

## Engineering priorities, in order

1. Accurate activity tracking.
2. Reliable local persistence.
3. Excellent mobile usability.
4. Extensible activity architecture.
5. Meaningful analytics.
6. Consistent design.
7. Thorough testing.
8. Maintainability.

Decisions are sized for a solo developer. Data integrity and architectural quality are not traded for speed.
