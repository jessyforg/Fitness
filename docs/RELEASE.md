# Release and deployment

Status: Phase 9. The app is built on the owner's Windows PC as a signed release APK and installed on the owner's Android phone. Nothing is published.

## Identity

| Item                | Value                                 | Notes                                                                                                                                                                           |
| ------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App name            | Galaw                                 | `app.json` `name`                                                                                                                                                               |
| Android package     | `io.github.jessyforg.galaw`           | Permanent: updates only install over an app with the same package and key                                                                                                       |
| iOS bundle id       | `io.github.jessyforg.galaw`           | Not built yet                                                                                                                                                                   |
| Version             | `1.0.0`, Android `versionCode` 1      | Raise `versionCode` by 1 for every APK you install as an update                                                                                                                 |
| Icon and splash     | Drawn by `scripts/make-app-icons.mjs` | Lime rising line on the app background; adaptive icon with monochrome layer                                                                                                     |
| Android permissions | Internet, vibrate                     | Storage and "draw over apps" are blocked in `app.json`; the share sheet and file picker need no permission. Internet comes with React Native; the app makes no network requests |

## The release key

Android only installs an update over the app if it is signed with the same key. **If the key is lost, the app cannot be updated: you would have to uninstall it (deleting its data) and restore from a backup.**

- Key: `%USERPROFILE%\.fittrack-signing\fittrack-upload.keystore`, alias `fittrack`.
- Password: in `%USERPROFILE%\.fittrack-signing\README-password.txt` and in `%USERPROFILE%\.gradle\gradle.properties` (`FITTRACK_UPLOAD_*`), which Gradle reads.
- **Back up the whole `.fittrack-signing` folder** to somewhere other than this PC (a password manager, an encrypted USB drive). Never commit it.
- The key, its folder and the `FITTRACK_UPLOAD_*` property names keep the app's old name on purpose: they are never shown to users, and renaming the key's alias would mean a new key.
- `plugins/withReleaseSigning.js` adds the signing setup every time `android/` is generated. Without the properties, a release build fails instead of using the debug key.

## One-time setup on the PC

1. Install Android Studio from developer.android.com/studio. Open it once and finish the setup wizard (Standard), which installs the Android SDK. It also bundles the JDK that Gradle uses.
1. In Android Studio → SDK Manager → SDK Tools, tick Show Package Details and install **CMake 4.1.2** and **Android SDK Command-line Tools**. The default CMake 3.22.1 cannot build on Windows (its ninja fails on paths over 260 characters). `plugins/withAndroidNativeBuild.js` pins 4.1.2 and builds for arm64-v8a only. Windows long paths must be enabled (`LongPathsEnabled` = 1, already set on the owner's PC).
1. On the phone: Settings → About phone → tap "Build number" seven times, then Settings → System → Developer options → USB debugging (only needed to install over USB).

## Build

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1
```

It regenerates `android/` from `app.json`, builds the release with Gradle, and writes `dist/galaw-<version>-<versionCode>.apk`. The first build downloads Gradle and dependencies (about 15 minutes); later builds take about 6. First build, 2026-11-20: 39 MB APK, arm64-v8a, signed with the upload key (certificate SHA-256 `7d989e65…f71d7c53`).

Before building an update: raise `expo.android.versionCode` in `app.json` (and `version` if you like).

## Install

- **USB:** in PowerShell, from the project folder, install the newest APK in `dist\` (`-r` replaces the app and keeps its data):

  ```powershell
  $apk = Get-ChildItem dist\galaw-*.apk | Sort-Object LastWriteTime | Select-Object -Last 1
  & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r $apk.FullName
  ```

- **Without a cable:** copy the APK to the phone (Drive, USB file transfer), open it, and allow "Install unknown apps" for that app when asked.

### Moving your data from Expo Go

The installed app is a different app from Expo Go, with its own empty database. In Expo Go: Profile → Your data → Save a backup. In Galaw: Profile → Your data → Restore from a backup.

## Smoke test after installing (owner)

1. Turn off Wi-Fi and mobile data. Open Galaw: the splash shows the lime mark on dark, then Home, with no white flash and no development server.
2. The launcher icon is the lime line; with themed icons on (Android 13+), it follows the wallpaper colours.
3. Restore the Expo Go backup; history, records, goals and units are all there.
4. Log a short strength session with a set, finish it, close the app from Recents, reopen: it is in history.
5. Start an interval session: the screen stays on and the phone vibrates at phase changes.
6. Save a backup and a CSV: the share sheet opens; the app never asks for storage permission.
7. **Update test:** raise `versionCode` to 2, build, and install over the app (`adb install -r` or open the APK). Your data is still there.

## Public release checklist (not done; for later)

### Before any store

- [x] Choose the final package name: `io.github.jessyforg.galaw` (2026-12-05, with the rename from FitTrack). It is built on the owner's GitHub name, so it is unique; it must not change again.
- [ ] Publish the resized exercise drawings (`assets/exercises/workout-guide/`) somewhere public under CC BY-SA 4.0 and link it from the library credit line. App-store DRM (notably iOS) is only acceptable under CC BY-SA if that DRM-free copy exists.
- [ ] Privacy policy (a public URL): all data stays on the device in a local database; nothing is collected, sent or shared; backups and CSV files go only where the user saves them; no accounts, analytics, ads or tracking.
- [ ] Review every built-in program and exercise text once more; add a short "not medical advice" note to program descriptions or the store listing.
- [ ] App name and trademark search. Renamed from "FitTrack" (a registered US trademark for health software) to "Galaw" on 2026-12-05; a web search found no fitness app called Galaw. Still search the WIPO Global Brand Database and USPTO (classes 9 and 41) before a store release.
- [ ] Screenshots, a short and a full description, a feature graphic.

### Google Play

- [ ] Developer account (one-time fee) and identity verification.
- [ ] Build an Android App Bundle (`gradlew bundleRelease`) instead of an APK, and enrol in Play App Signing with the upload key above.
- [ ] Target the API level Play currently requires (set by the Expo SDK; check before submitting).
- [ ] Data safety form: no data collected or shared. Content rating questionnaire. Target audience (not for children).
- [ ] Internal testing track, then closed testing (new personal accounts must run a closed test with testers before production).

### iOS (documented, not performed)

- [ ] Apple Developer Program membership; a Mac with Xcode, or EAS Build in the cloud.
- [ ] Verify on a real iPhone: safe areas, keyboard handling, the file picker and share sheet (iOS Files), keep-awake during intervals, haptics instead of vibration patterns, dark status bar.
- [ ] App Store privacy "nutrition label" (no data collected), screenshots for the required device sizes, review notes.

### Optional later

- [ ] Cloud sync or multi-device: not built. The schema keeps it possible (UUID ids, `updated_at`, archive instead of delete) but it needs a backend and an account system, which the MVP excludes.
- [ ] Over-the-air updates (`expo-updates`): would need a hosting service; not used.
