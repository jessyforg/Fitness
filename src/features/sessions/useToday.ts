import { toLocalDate } from '@/domain/dates';

import { useNow } from './useNow';

/** Today's local date, re-checked every minute so screens left open notice midnight. */
export function useToday(): string {
  return toLocalDate(useNow(60_000));
}
