const { applySigning } = require('./withReleaseSigning');

// The shape of the SDK 58 template's android/app/build.gradle around signing.
const TEMPLATE = `
android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}`;

test('release builds use the owner key; debug builds keep the debug key', () => {
  const out = applySigning(TEMPLATE);
  expect(out).toMatch(/release \{ \/\/ fittrack-release-signing/);
  expect(out).toContain('storeFile file(FITTRACK_UPLOAD_STORE_FILE)');
  const [debugType, releaseType] = out.split('buildTypes')[1].split('release {');
  expect(debugType).toContain('signingConfig signingConfigs.debug');
  expect(releaseType).toContain('signingConfig signingConfigs.release');
  expect(releaseType).not.toContain('signingConfigs.debug');
});

test('applying twice changes nothing', () => {
  const once = applySigning(TEMPLATE);
  expect(applySigning(once)).toBe(once);
});

test('an unexpected template fails loudly instead of building with the debug key', () => {
  expect(() => applySigning('android { }')).toThrow(/no longer matches/);
});

test('native build pins CMake once', () => {
  const { applyCmakeVersion } = require('./withAndroidNativeBuild');
  const out = applyCmakeVersion('plugins\nandroid {\n    ndkVersion x\n}');
  expect(out).toContain('externalNativeBuild { cmake { version "4.1.2" } }');
  expect(applyCmakeVersion(out)).toBe(out);
});
