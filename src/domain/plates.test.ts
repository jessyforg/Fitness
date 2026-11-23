import {
  DEFAULT_BAR,
  DEFAULT_PLATES,
  formatHundredths,
  fromHundredths,
  loadBar,
  plateColour,
  toHundredths,
} from './plates';

describe('loadBar', () => {
  test('100 kg on a 20 kg bar is 25 + 15 a side', () => {
    expect(loadBar(10000, 2000, DEFAULT_PLATES.kg)).toEqual({
      perSide: [2500, 1500],
      total: 10000,
      shortBy: 0,
      belowBar: false,
    });
  });

  test('uses a plate more than once', () => {
    expect(loadBar(14000, 2000, DEFAULT_PLATES.kg).perSide).toEqual([2500, 2500, 1000]);
  });

  test('fractional plates: 62.5 kg is 20 + 1.25 a side', () => {
    expect(loadBar(6250, 2000, DEFAULT_PLATES.kg).perSide).toEqual([2000, 125]);
  });

  test('225 lb on a 45 lb bar is two 45s a side', () => {
    expect(loadBar(22500, DEFAULT_BAR.lb, DEFAULT_PLATES.lb)).toMatchObject({
      perSide: [4500, 4500],
      total: 22500,
      shortBy: 0,
    });
  });

  test('a weight the plates cannot make reports the closest lighter load', () => {
    // 61 kg: 20.5 a side is not possible with a 1.25 kg smallest plate; 20 a side is.
    expect(loadBar(6100, 2000, DEFAULT_PLATES.kg)).toEqual({
      perSide: [2000],
      total: 6000,
      shortBy: 100,
      belowBar: false,
    });
  });

  test('only the plates the user has', () => {
    expect(loadBar(10000, 2000, [2000, 1000, 500]).perSide).toEqual([2000, 2000]);
  });

  test('the empty bar, and a target below it', () => {
    expect(loadBar(2000, 2000, DEFAULT_PLATES.kg)).toEqual({
      perSide: [],
      total: 2000,
      shortBy: 0,
      belowBar: false,
    });
    expect(loadBar(1500, 2000, DEFAULT_PLATES.kg)).toMatchObject({ perSide: [], belowBar: true });
  });

  test('ignores zero, negative and duplicate plates', () => {
    expect(loadBar(6000, 2000, [0, -500, 2000, 2000]).perSide).toEqual([2000]);
  });
});

test('converts stored grams to hundredths of a unit and back', () => {
  expect(toHundredths(100_000, 'kg')).toBe(10000);
  expect(toHundredths(102_058, 'lb')).toBe(22500);
  expect(fromHundredths(6250, 'kg')).toBe(62_500);
  expect(toHundredths(fromHundredths(22500, 'lb'), 'lb')).toBe(22500);
});

test('formats plate weights without trailing zeros', () => {
  expect(formatHundredths(2500)).toBe('25');
  expect(formatHundredths(250)).toBe('2.5');
  expect(formatHundredths(125)).toBe('1.25');
});

test('plate colours follow the competition convention in either unit', () => {
  expect(DEFAULT_PLATES.kg.map((p) => plateColour(p, 'kg'))).toEqual([
    'red',
    'blue',
    'yellow',
    'green',
    'white',
    'small',
    'small',
  ]);
  expect(plateColour(4500, 'lb')).toBe('blue');
  expect(plateColour(3500, 'lb')).toBe('yellow');
  expect(plateColour(2500, 'lb')).toBe('green');
});
