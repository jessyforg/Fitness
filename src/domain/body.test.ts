import { bodyUnit, fromStored, isPlausible, toStored } from './body';

const metric = { weight: 'kg', distance: 'km' } as const;
const imperial = { weight: 'lb', distance: 'mi' } as const;

describe('body measurement units', () => {
  test.each([
    ['weight', 80, metric, 80_000, 'kg'],
    ['weight', 176.4, imperial, 80_014, 'lb'],
    ['body_fat', 18.5, metric, 1850, '%'],
    ['waist', 82.5, metric, 825, 'cm'],
    ['waist', 32, imperial, 813, 'in'],
  ] as const)('%p %p (%p) is stored as %p, shown in %p', (m, value, units, stored, unit) => {
    expect(toStored(m, value, units)).toBe(stored);
    expect(bodyUnit(m, units)).toBe(unit);
    expect(fromStored(m, stored, units)).toBeCloseTo(value, 1);
  });

  test('implausible values are rejected', () => {
    expect(isPlausible('weight', 80_000)).toBe(true);
    expect(isPlausible('weight', 8_000)).toBe(false);
    expect(isPlausible('body_fat', 9000)).toBe(false);
    expect(isPlausible('waist', 82.5)).toBe(false);
  });
});
