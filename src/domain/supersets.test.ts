import { restsAfter, supersetPlaces } from './supersets';

test('exercises on their own have no superset', () => {
  expect(supersetPlaces([false, false])).toEqual([
    { label: null, index: null, first: true, last: true },
    { label: null, index: null, first: true, last: true },
  ]);
});

test('a run of joined exercises is one superset, lettered in order', () => {
  // A+B, then C alone, then D+E+F.
  const places = supersetPlaces([true, false, false, true, true, false]);
  expect(places.map((p) => p.label)).toEqual(['A', 'A', null, 'B', 'B', 'B']);
  expect(places.map((p) => [p.first, p.last])).toEqual([
    [true, false],
    [false, true],
    [true, true],
    [true, false],
    [false, false],
    [false, true],
  ]);
  expect(places.map((p) => p.index)).toEqual([0, 0, null, 1, 1, 1]);
});

test('the last exercise cannot join a next one', () => {
  expect(supersetPlaces([false, true]).map((p) => p.label)).toEqual([null, null]);
  expect(supersetPlaces([true, true]).map((p) => p.label)).toEqual(['A', 'A']);
});

test('rest comes only after the last exercise of a superset', () => {
  const joined = [true, true, false, false];
  expect([0, 1, 2, 3].map((i) => restsAfter(joined, i))).toEqual([false, false, true, true]);
});
