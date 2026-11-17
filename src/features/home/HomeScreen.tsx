import { House } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Screen } from '@/design';

export default function HomeScreen() {
  return (
    <Screen title="Home">
      <EmptyState
        icon={House}
        title="Welcome to FitTrack"
        message="Your activity summary will appear here after you log your first session."
      />
    </Screen>
  );
}
