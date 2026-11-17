import { fireEvent, render, screen } from '@testing-library/react-native';
import { Play } from 'lucide-react-native';

import { Button } from './Button';

describe('Button', () => {
  test('is exposed as a button named by its label and fires onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Start" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Start" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Start' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  test('label can shrink and wrap beside an icon', async () => {
    await render(<Button label="Start a long workout session" icon={Play} onPress={jest.fn()} />);
    expect(screen.getByText('Start a long workout session')).toHaveStyle({
      flexShrink: 1,
      textAlign: 'center',
    });
  });

  test('is busy and does not fire while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeBusy();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
