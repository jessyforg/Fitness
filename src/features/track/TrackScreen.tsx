import { CirclePlay } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Screen } from '@/design';
import { LibraryEntryCard } from '@/features/catalog';

export default function TrackScreen() {
  return (
    <Screen title="Track">
      <EmptyState
        icon={CirclePlay}
        title="Ready when you are"
        message="Activity tracking arrives in an upcoming update."
      />
      <LibraryEntryCard />
    </Screen>
  );
}
