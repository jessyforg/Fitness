import { formatWeight, fromGrams, fromMetres, toGrams, toMetres, type WeightUnit } from './units';

describe('weight conversion', () => {
  test.each<WeightUnit>(['kg', 'lb'])(
    'every 0.5 %s step from 0 to 1000 round-trips at one decimal',
    (unit) => {
      for (let x = 0; x <= 1000; x += 0.5) {
        expect(fromGrams(toGrams(x, unit), unit).toFixed(1)).toBe(x.toFixed(1));
      }
    },
  );

  test('stores whole grams', () => {
    expect(toGrams(225, 'lb')).toBe(102058);
    expect(toGrams(102.5, 'kg')).toBe(102500);
    expect(Number.isInteger(toGrams(0.3, 'lb'))).toBe(true);
  });

  test('converts grams back without rounding', () => {
    expect(fromGrams(1000, 'kg')).toBe(1);
    expect(fromGrams(453.59237, 'lb')).toBeCloseTo(1, 10);
  });
});

describe('distance conversion', () => {
  test('stores whole metres', () => {
    expect(toMetres(5, 'km')).toBe(5000);
    expect(toMetres(1, 'mi')).toBe(1609);
    expect(toMetres(0.4, 'km')).toBe(400);
  });

  test('converts metres back', () => {
    expect(fromMetres(5000, 'km')).toBe(5);
    expect(fromMetres(1609.344, 'mi')).toBeCloseTo(1, 10);
  });

  test('every 0.01 km step up to 50 km round-trips at two decimals', () => {
    for (let i = 0; i <= 5000; i++) {
      const km = i / 100;
      expect(fromMetres(toMetres(km, 'km'), 'km').toFixed(2)).toBe(km.toFixed(2));
    }
  });
});

describe('formatWeight', () => {
  test('shows one decimal and the unit', () => {
    expect(formatWeight(102500, 'kg')).toBe('102.5 kg');
    expect(formatWeight(102058, 'lb')).toBe('225 lb');
  });

  test('drops a trailing .0', () => {
    expect(formatWeight(100000, 'kg')).toBe('100 kg');
  });

  test('respects requested decimals', () => {
    expect(formatWeight(1234, 'kg', 2)).toBe('1.23 kg');
  });
});
