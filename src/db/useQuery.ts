import { useEffect, useState } from 'react';

import { subscribeChanges } from './changes';
import { useDb } from './DatabaseProvider';
import type { Db } from './driver';

export type QueryState<T> = {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
};

/**
 * Loads data from the database and reloads it whenever a repository announces a change to
 * one of `tables`. `deps` works like an effect's dependency list for the inputs of `load`.
 * While reloading, the previous data stays visible.
 */
export function useQuery<T>(
  load: (db: Db) => Promise<T>,
  deps: unknown[],
  tables: string[],
): QueryState<T> {
  const db = useDb();
  const [state, setState] = useState<{ data: T | undefined; error: Error | null }>({
    data: undefined,
    error: null,
  });
  const [version, setVersion] = useState(0);
  const tableKey = tables.join(',');

  useEffect(() => {
    const watched = tableKey.split(',');
    return subscribeChanges((changed) => {
      if (changed.some((t) => watched.includes(t))) setVersion((v) => v + 1);
    });
  }, [tableKey]);

  useEffect(() => {
    let cancelled = false;
    load(db).then(
      (data) => {
        if (!cancelled) setState({ data, error: null });
      },
      (error: unknown) => {
        if (!cancelled) {
          setState((s) => ({
            data: s.data,
            error: error instanceof Error ? error : new Error(String(error)),
          }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
    // `load` is usually an inline function; callers list its inputs in `deps` instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, ...deps]);

  return { ...state, loading: state.data === undefined && state.error === null };
}
