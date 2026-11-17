import { ChartLine } from 'lucide-react-native';

import { EmptyState } from '@/components';
import { Screen } from '@/design';

export default function InsightsScreen() {
  return (
    <Screen title="Insights">
      <EmptyState
        icon={ChartLine}
        title="Nothing to analyse yet"
        message="Charts and history appear once you have logged activities."
      />
    </Screen>
  );
}
