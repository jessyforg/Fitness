import { router } from 'expo-router';
import { BookOpen, ChevronRight } from 'lucide-react-native';

import { Card, colors, iconSize, ListRow } from '@/design';

/** Entry point to the exercise library, shown on the Track and Plans tabs. */
export function LibraryEntryCard() {
  return (
    <Card>
      <ListRow
        title="Exercise library"
        subtitle="Browse exercises and add your own"
        left={<BookOpen size={iconSize.md} color={colors.accent} />}
        right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
        onPress={() => router.push('/library')}
      />
    </Card>
  );
}
