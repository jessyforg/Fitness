import { heatLevel, heatLevels } from './heatmap';

test('levels split the range into quarters of the most-trained muscle', () => {
  expect([0, 1, 2, 3, 5, 6, 8, 9, 12].map((s) => heatLevel(s, 12))).toEqual([
    0, 1, 1, 1, 2, 2, 3, 3, 4,
  ]);
});

test('nothing trained is level 0', () => {
  expect(heatLevel(0, 0)).toBe(0);
  expect(heatLevel(3, 0)).toBe(0);
});

test('full body is not a region and does not set the scale', () => {
  const levels = heatLevels([
    { muscle: 'full_body', sets: 40 },
    { muscle: 'chest', sets: 10 },
    { muscle: 'biceps', sets: 2 },
  ]);
  expect(levels.has('full_body')).toBe(false);
  expect(levels.get('chest')).toBe(4);
  expect(levels.get('biceps')).toBe(1);
});
