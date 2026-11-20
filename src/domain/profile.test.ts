import { heightFromMm, heightToMm, isPlausibleHeight } from './profile';

test('height converts between cm, inches and millimetres', () => {
  expect(heightToMm(178, 'km')).toBe(1780);
  expect(heightToMm(70, 'mi')).toBe(1778);
  expect(heightFromMm(1780, 'km')).toBe(178);
  expect(heightFromMm(1778, 'mi')).toBeCloseTo(70, 5);
  expect(isPlausibleHeight(1780)).toBe(true);
  expect(isPlausibleHeight(178)).toBe(false);
  expect(isPlausibleHeight(3000)).toBe(false);
});
