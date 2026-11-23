import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ErrorState, LoadingState } from '@/components';
import { useColors } from '@/design';

import type { Db } from './driver';
import { openExpoDb } from './expoDriver';
import { migrate } from './migrate';
import { migrations } from './migrations';

const DatabaseContext = createContext<Db | null>(null);

type State =
  { status: 'loading' } | { status: 'ready'; db: Db } | { status: 'error'; message: string };

export type DatabaseProviderProps = {
  /** Opens the database. Defaults to the on-device database; tests pass their own. */
  open?: () => Promise<Db>;
  children: ReactNode;
};

/** Opens and migrates the database before rendering the app; offers a retry if that fails. */
export function DatabaseProvider({ open = openExpoDb, children }: DatabaseProviderProps) {
  const colors = useColors();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const db = await open();
        await migrate(db, migrations);
        if (!cancelled) setState({ status: 'ready', db });
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  if (state.status === 'ready') {
    return <DatabaseContext.Provider value={state.db}>{children}</DatabaseContext.Provider>;
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}>
      {state.status === 'loading' ? (
        <LoadingState label="Preparing your data…" />
      ) : (
        <ErrorState
          message={`Your data could not be opened: ${state.message}`}
          onRetry={() => {
            setState({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </View>
  );
}

export function useDb(): Db {
  const db = useContext(DatabaseContext);
  if (!db) throw new Error('useDb must be used inside <DatabaseProvider>');
  return db;
}
