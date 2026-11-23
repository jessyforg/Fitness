import { router } from 'expo-router';
import { ChevronRight, Database, LayoutGrid, Ruler, Target } from 'lucide-react-native';

import { Card, iconSize, ListRow, Screen, useColors } from '@/design';

import { AppearanceCard } from './AppearanceCard';
import { ProfileCard } from './ProfileCard';
import { UnitsCard } from './UnitsCard';
import { WorkoutCard } from './WorkoutCard';

export default function ProfileScreen() {
  const colors = useColors();
  return (
    <Screen title="Profile">
      <Card>
        <ListRow
          title="Goals"
          subtitle="Measurable targets with progress"
          left={<Target size={iconSize.md} color={colors.textSecondary} />}
          right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
          onPress={() => router.push('/goals')}
        />
        <ListRow
          title="Body measurements"
          subtitle="Body weight, body fat and measurements"
          left={<Ruler size={iconSize.md} color={colors.textSecondary} />}
          right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
          onPress={() => router.push('/body')}
        />
        <ListRow
          title="Your data"
          subtitle="Backup, restore, spreadsheet export, reset"
          left={<Database size={iconSize.md} color={colors.textSecondary} />}
          right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
          onPress={() => router.push('/data')}
        />
      </Card>
      <ProfileCard />
      <UnitsCard />
      <WorkoutCard />
      <AppearanceCard />
      {__DEV__ ? (
        <Card>
          <ListRow
            title="Component gallery"
            subtitle="Development only"
            left={<LayoutGrid size={iconSize.md} color={colors.textSecondary} />}
            right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
            onPress={() => router.push('/dev/gallery')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
