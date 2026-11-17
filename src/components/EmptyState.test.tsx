import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dumbbell } from 'lucide-react-native';

import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

describe('EmptyState', () => {
  test('renders title and message', async () => {
    await render(<EmptyState icon={Dumbbell} title="No plans yet" message="Add one later." />);
    expect(screen.getByText('No plans yet')).toBeOnTheScreen();
    expect(screen.getByText('Add one later.')).toBeOnTheScreen();
  });

  test('action button calls its handler', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon={Dumbbell}
        title="No plans yet"
        message="Add one later."
        action={{ label: 'Browse programs', onPress }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Browse programs' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

test('ErrorState centres its heading', async () => {
  await render(<ErrorState message="Failed." />);
  expect(screen.getByText('Something went wrong')).toHaveStyle({ textAlign: 'center' });
});
