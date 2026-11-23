import { DEFAULT_SETTINGS, parseSettings, serializeSetting } from './settings';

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
