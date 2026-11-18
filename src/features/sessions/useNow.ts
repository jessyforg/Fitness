import { useEffect, useState } from 'react';

/**
 * The current time, refreshed every `intervalMs`. Timers shown on screen are always computed
 * from stored timestamps and this clock, so they stay correct after the app was closed.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
