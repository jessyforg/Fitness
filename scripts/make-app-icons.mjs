/**
 * Draws FitTrack's app icon, Android adaptive-icon layers, splash image and favicon from one
 * vector mark: a rising line (progress) in the accent colour on the app background.
 *
 *   npm install --no-save sharp
 *   node scripts/make-app-icons.mjs
 *
 * Colours come from src/design/tokens.ts (dark bg #16181C, accent #7AA7FF).
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sharp = (await import('sharp')).default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (name) => path.join(ROOT, 'assets', name);

const BG = '#16181C';
const ACCENT = '#7AA7FF';

/**
 * The mark on a 100×100 grid, centred on (50, 50); its farthest point is 38 from the centre, so
 * at scale 0.78 it sits inside Android's adaptive-icon safe zone (a 66 dp circle of 108 dp).
 */
const mark = (color) => `
  <polyline points="21.25,66.5 37.25,50.5 49.25,60.5 69.25,38.5" fill="none" stroke="${color}"
    stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="71.25" cy="36.5" r="7.5" fill="${color}"/>`;

/** An SVG of `size` px with the mark scaled by `scale` around the centre. */
function svg({ size, color, background, scale = 1, radius = 0 }) {
  const t = 50 - 50 * scale;
  const bg = background
    ? `<rect width="100" height="100" rx="${radius}" fill="${background}"/>`
    : '';
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  ${bg}<g transform="translate(${t} ${t}) scale(${scale})">${mark(color)}</g></svg>`);
}

const png = (buffer, file) => sharp(buffer).png().toFile(out(file));

await mkdir(path.join(ROOT, 'assets'), { recursive: true });
await Promise.all([
  // Full icon (iOS, legacy Android, stores): opaque, no rounding (the OS masks it).
  png(svg({ size: 1024, color: ACCENT, background: BG, scale: 1.25 }), 'icon.png'),
  // Adaptive icon layers: the launcher crops and may animate them, so the mark stays small.
  png(svg({ size: 1024, color: ACCENT, scale: 0.78 }), 'android-icon-foreground.png'),
  png(svg({ size: 1024, color: ACCENT, background: BG, scale: 0 }), 'android-icon-background.png'),
  png(svg({ size: 1024, color: '#FFFFFF', scale: 0.78 }), 'android-icon-monochrome.png'),
  // Splash: transparent, drawn on the background colour by expo-splash-screen.
  png(svg({ size: 1024, color: ACCENT, scale: 1.4 }), 'splash-icon.png'),
  png(svg({ size: 48, color: ACCENT, background: BG, scale: 1.3, radius: 20 }), 'favicon.png'),
]);
console.log('Wrote icon.png, android-icon-*.png, splash-icon.png, favicon.png to assets/');
