import { router } from 'expo-router';
import { ChevronRight, Database, LayoutGrid, Ruler, Target } from 'lucide-react-native';

import { Card, colors, ListRow, Screen } from '@/design';

import { ProfileCard } from './ProfileCard';
import { UnitsCard } from './UnitsCard';

export default function ProfileScreen() {
  return (
    <Screen title="Profile">
      <Card>
        <ListRow
          title="Goals"
          subtitle="Measurable targets with progress"
          left={<Target size={20} color={colors.textSecondary} />}
          right={<ChevronRight size={20} color={colors.textMuted} />}
          onPress={() => router.push('/goals')}
        />
        <ListRow
          title="Body measurements"
          subtitle="Body weight, body fat and measurements"
          left={<Ruler size={20} color={colors.textSecondary} />}
          right={<ChevronRight size={20} color={colors.textMuted} />}
          onPress={() => router.push('/body')}
        />
        <ListRow
          title="Your data"
          subtitle="Backup, restore, spreadsheet export, reset"
          left={<Database size={20} color={colors.textSecondary} />}
          right={<ChevronRight size={20} color={colors.textMuted} />}
          onPress={() => router.push('/data')}
        />
      </Card>
      <ProfileCard />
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
