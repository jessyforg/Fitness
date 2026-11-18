import { router } from 'expo-router';
import { ChevronRight, LayoutGrid, User } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Card, colors, ListRow, Screen } from '@/design';

import { UnitsCard } from './UnitsCard';

export default function ProfileScreen() {
  return (
    <Screen title="Profile">
      <EmptyState
        icon={User}
        title="Your profile"
        message="Goals and data settings will be configured here."
      />
      <UnitsCard />
      {__DEV__ ? (
        <Card>
          <ListRow
            title="Component gallery"
            subtitle="Development only"
            left={<LayoutGrid size={20} color={colors.textSecondary} />}
            right={<ChevronRight size={20} color={colors.textMuted} />}
            onPress={() => router.push('/dev/gallery')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
