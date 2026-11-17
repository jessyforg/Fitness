import { parseDecimal } from './parseDecimal';

describe('parseDecimal', () => {
  test.each([
    ['62.5', 62.5],
    ['62,5', 62.5],
    [' 10 ', 10],
    ['-2', -2],
    ['0', 0],
    ['.5', 0.5],
    [',5', 0.5],
    ['62,', 62],
    ['62.', 62],
  ])('parses %p as %p', (text, expected) => {
    expect(parseDecimal(text)).toBe(expected);
  });

  test.each([
    '',
    ' ',
    '.',
    ',',
    '-',
    'abc',
    '1.2.3',
    '1,2,3',
    '1.2,3',
    '1e5',
    '--1',
    '1-',
    'Infinity',
    'NaN',
  ])('rejects %p', (text) => {
    expect(parseDecimal(text)).toBeNull();
  });
});
