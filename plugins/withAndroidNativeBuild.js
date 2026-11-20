// Local config plugin: native (C++) build settings for building on Windows.
//
// - CMake: the SDK's default 3.22.1 ships ninja 1.10, which cannot open paths over 260
//   characters, and react-native-gesture-handler's codegen produces longer ones. CMake 4.1.2
//   ships ninja 1.12.1, which handles long paths when Windows has LongPathsEnabled = 1.
//   Install it from Android Studio → SDK Manager → SDK Tools → CMake (Show Package Details).
// - Architectures: only arm64-v8a (64-bit ARM, every current Android phone), so a release
//   build compiles one set of native libraries instead of four.
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

const CMAKE_VERSION = '4.1.2';
const ARCHITECTURES = 'arm64-v8a';
const MARKER = '// fittrack-cmake-version';

function applyCmakeVersion(gradle) {
  if (gradle.includes(MARKER)) return gradle;
  const out = gradle.replace(
    /\nandroid\s*\{/,
    (m) => `${m}\n    externalNativeBuild { cmake { version "${CMAKE_VERSION}" } } ${MARKER}`,
  );
  if (out === gradle) throw new Error('withAndroidNativeBuild: no android { } block found');
  return out;
}

function withNativeBuild(config) {
  config = withAppBuildGradle(config, (c) => {
    c.modResults.contents = applyCmakeVersion(c.modResults.contents);
    return c;
  });
  return withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter(
      (item) => !(item.type === 'property' && item.key === 'reactNativeArchitectures'),
    );
    c.modResults.push({ type: 'property', key: 'reactNativeArchitectures', value: ARCHITECTURES });
    return c;
  });
}

module.exports = withNativeBuild;
module.exports.applyCmakeVersion = applyCmakeVersion;
