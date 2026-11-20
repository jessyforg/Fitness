import { House } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Screen } from '@/design';
import { TodayCard } from '@/features/plans';
import { ActiveSessionCard } from '@/features/sessions';

export default function HomeScreen() {
  return (
    <Screen title="Home">
      <ActiveSessionCard />
      <TodayCard />
      <EmptyState
        icon={House}
        title="Welcome to FitTrack"
        message="Your activity summary will appear here after you log your first session."
      />
    </Screen>
  );
}
