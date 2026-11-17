import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
  test('black on white is 21:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  test('identical colours are 1:1', () => {
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });

  test('is symmetric', () => {
    expect(contrastRatio('#0B0D10', '#F2F4F7')).toBeCloseTo(
      contrastRatio('#F2F4F7', '#0B0D10'),
      10,
    );
  });

  test('rejects non #RRGGBB input', () => {
    expect(() => contrastRatio('red', '#000000')).toThrow();
    expect(() => contrastRatio('#FFF', '#000000')).toThrow();
  });
});
