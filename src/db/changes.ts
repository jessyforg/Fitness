/**
 * In-process change notifications. Repositories announce which tables a committed write
 * touched; live queries (useQuery) re-run when a table they read is announced.
 */
type Listener = (tables: string[]) => void;

const listeners = new Set<Listener>();

export function notifyChange(tables: string[]): void {
  for (const listener of listeners) listener(tables);
}

export function subscribeChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
