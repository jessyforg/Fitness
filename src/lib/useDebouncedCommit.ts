import { useEffect, useRef } from 'react';

/**
 * Saves typed text after a short pause, and at once when `flush` is called (on blur) or the
 * component unmounts (leaving the screen), so nothing typed is lost to a missing blur event.
 * Returns `change` for every keystroke and `flush`.
 */
export function useDebouncedCommit(commit: (text: string) => void, delayMs = 500) {
  const pending = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });

  const flush = () => {
    const current = pending.current;
    if (!current) return;
    clearTimeout(current.timer);
    pending.current = null;
    commitRef.current(current.text);
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => flushRef.current(), []);

  const change = (text: string) => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { text, timer: setTimeout(flush, delayMs) };
  };
  return { change, flush };
}
