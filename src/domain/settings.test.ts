import { DEFAULT_SETTINGS, parseSettings, plateSetup, serializeSetting } from './settings';

test('no rows gives the defaults', () => {
  expect(parseSettings([])).toEqual(DEFAULT_SETTINGS);
});

test('reads a stored theme', () => {
  expect(parseSettings([{ key: 'theme', value: 'light' }]).theme).toBe('light');
});

test('an unreadable value falls back to the default', () => {
  expect(parseSettings([{ key: 'theme', value: 'purple' }]).theme).toBe('system');
});

test('unknown keys are ignored', () => {
  expect(parseSettings([{ key: 'later', value: 'x' }])).toEqual(DEFAULT_SETTINGS);
});

test('round-trips through its stored text', () => {
  expect(parseSettings([{ key: 'theme', value: serializeSetting('theme', 'dark') }]).theme).toBe(
    'dark',
  );
});

describe('plate setup', () => {
  test('defaults to a 20 kg bar with competition plates, and a 45 lb bar', () => {
    expect(DEFAULT_SETTINGS.platesKg.bar).toBe(2000);
    expect(DEFAULT_SETTINGS.platesLb.bar).toBe(4500);
  });

  test('round-trips, sorting plates heaviest first and dropping repeats', () => {
    const text = serializeSetting('platesKg', { bar: 1500, plates: [500, 2000, 500, 125] });
    expect(parseSettings([{ key: 'platesKg', value: text }]).platesKg).toEqual({
      bar: 1500,
      plates: [2000, 500, 125],
    });
  });

  test('a bar alone (no plates owned) is allowed', () => {
    expect(parseSettings([{ key: 'platesLb', value: '3500|' }]).platesLb).toEqual({
      bar: 3500,
      plates: [],
    });
  });

  test.each(['', 'abc', '2000|10,x', '-5|100', '2000|0', '20.5|100'])(
    'unreadable plate text %p falls back to the default',
    (value) => {
      expect(parseSettings([{ key: 'platesKg', value }]).platesKg).toEqual(
        DEFAULT_SETTINGS.platesKg,
      );
    },
  );

  test('plateSetup picks the unit', () => {
    expect(plateSetup(DEFAULT_SETTINGS, 'lb')).toBe(DEFAULT_SETTINGS.platesLb);
  });
});

test('warm-up preset is read, and an unknown one falls back to standard', () => {
  expect(parseSettings([{ key: 'warmup', value: 'thorough' }]).warmup).toBe('thorough');
  expect(parseSettings([{ key: 'warmup', value: 'x' }]).warmup).toBe('standard');
});

test('the rest alert is off until turned on', () => {
  expect(DEFAULT_SETTINGS.restAlert).toBe(false);
  expect(
    parseSettings([{ key: 'restAlert', value: serializeSetting('restAlert', true) }]).restAlert,
  ).toBe(true);
  expect(parseSettings([{ key: 'restAlert', value: 'false' }]).restAlert).toBe(false);
});
