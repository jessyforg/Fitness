import { fireEvent, render, screen } from '@testing-library/react-native';
import { Trash2 } from 'lucide-react-native';

import { CheckButton, IconButton } from './IconButton';
import { touchTarget } from './tokens';

describe('IconButton', () => {
  test('is a named 48dp button that fires onPress', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon={Trash2} accessibilityLabel="Delete set" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Delete set' });
    expect(button).toHaveStyle({ width: touchTarget, height: touchTarget });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await render(
      <IconButton icon={Trash2} accessibilityLabel="Move up" onPress={onPress} disabled />,
    );
    const button = screen.getByRole('button', { name: 'Move up' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CheckButton', () => {
  test('is a 48dp checkbox that reports its state', async () => {
    const onPress = jest.fn();
    await render(<CheckButton checked accessibilityLabel="Set 1 done" onPress={onPress} />);
    const box = screen.getByRole('checkbox', { name: 'Set 1 done' });
    expect(box).toBeChecked();
    expect(box).toHaveStyle({ width: touchTarget, height: touchTarget });
    await fireEvent.press(box);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
