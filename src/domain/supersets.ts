/**
 * Supersets: exercises done back to back, resting only after the last one. Each exercise in a
 * workout or routine stores whether it is joined to the next; a run of joined exercises is one
 * superset.
 */

export type SupersetPlace = {
  /** "A", "B", … in order of appearance; null when the exercise is on its own. */
  label: string | null;
  /** 0, 1, … for colouring; null when on its own. */
  index: number | null;
  first: boolean;
  last: boolean;
};

/**
 * Where each exercise sits, from each one's "joined to the next" flag. The last exercise's flag
 * has no next exercise to join, so it is ignored.
 */
export function supersetPlaces(joinedToNext: boolean[]): SupersetPlace[] {
  const places: SupersetPlace[] = [];
  let index = -1;
  for (let i = 0; i < joinedToNext.length; i++) {
    const joinsNext = joinedToNext[i]! && i < joinedToNext.length - 1;
    const joinedFromPrevious = i > 0 && joinedToNext[i - 1]!;
    if (!joinsNext && !joinedFromPrevious) {
      places.push({ label: null, index: null, first: true, last: true });
      continue;
    }
    if (!joinedFromPrevious) index += 1;
    places.push({
      label: String.fromCharCode(65 + (index % 26)),
      index,
      first: !joinedFromPrevious,
      last: !joinsNext,
    });
  }
  return places;
}

/** Rest follows a set unless the exercise leads straight into the next one of its superset. */
export function restsAfter(joinedToNext: boolean[], exerciseIndex: number): boolean {
  return supersetPlaces(joinedToNext)[exerciseIndex]?.last ?? true;
}
