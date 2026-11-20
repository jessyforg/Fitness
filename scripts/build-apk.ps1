# Builds a signed release APK of FitTrack on Windows: dist/fittrack-<version>-<versionCode>.apk
#
#   powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1
#
# Needs Android Studio (its bundled JDK and the Android SDK) and the release key described in
# docs/RELEASE.md. The android/ folder is regenerated from app.json every time (it is not committed).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not $env:JAVA_HOME) {
  $jbr = 'C:\Program Files\Android\Android Studio\jbr'
  if (-not (Test-Path "$jbr\bin\java.exe")) { throw "JDK not found. Install Android Studio, or set JAVA_HOME to a JDK 17+." }
  $env:JAVA_HOME = $jbr
}
if (-not $env:ANDROID_HOME) {
  $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
  if (-not (Test-Path $sdk)) { throw "Android SDK not found. Open Android Studio once and finish its setup wizard." }
  $env:ANDROID_HOME = $sdk
}
$props = Join-Path $env:USERPROFILE '.gradle\gradle.properties'
if (-not ((Test-Path $props) -and (Select-String -Path $props -Pattern '^FITTRACK_UPLOAD_STORE_FILE=' -Quiet))) {
  throw "Release key not configured in $props (see docs/RELEASE.md)."
}

$config = Get-Content app.json -Raw | ConvertFrom-Json
$version = $config.expo.version
$code = $config.expo.android.versionCode
Write-Host "Building FitTrack $version (versionCode $code)"

npx expo prebuild --platform android --clean --no-install
if ($LASTEXITCODE -ne 0) { throw 'expo prebuild failed' }

Push-Location android
try {
  .\gradlew.bat assembleRelease --no-daemon
  if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed' }
} finally {
  Pop-Location
}

New-Item -ItemType Directory -Force dist | Out-Null
$apk = "dist\fittrack-$version-$code.apk"
Copy-Item android\app\build\outputs\apk\release\app-release.apk $apk -Force
Write-Host "Built $apk"
