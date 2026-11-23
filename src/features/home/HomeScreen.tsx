import { House } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { useQuery } from '@/db';
import { Screen } from '@/design';
import { formatLongDay } from '@/domain/dates';
import { listHistory } from '@/features/insights';
import { TodayCard } from '@/features/plans';
import { ActiveSessionCard, useToday } from '@/features/sessions';

import { Dashboard } from './Dashboard';

export default function HomeScreen() {
  const today = useToday();
  const any = useQuery((db) => listHistory(db, { limit: 1 }), [], ['sessions']);
  return (
    <Screen title="Home" subtitle={formatLongDay(today)}>
      <ActiveSessionCard />
      <TodayCard />
      {any.data?.length ? <Dashboard today={today} /> : null}
      {any.data?.length === 0 ? (
        <EmptyState
          icon={House}
          title="Welcome to FitTrack"
          message="Your activity summary will appear here after you log your first session."
        />
      ) : null}
    </Screen>
  );
}
