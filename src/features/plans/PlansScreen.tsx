import { CalendarDays } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Screen } from '@/design';

export default function PlansScreen() {
  return (
    <Screen title="Plans">
      <EmptyState
        icon={CalendarDays}
        title="No plans yet"
        message="Built-in programs and your own routines will live here."
      />
    </Screen>
  );
}
