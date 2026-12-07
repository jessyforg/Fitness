import { fireEvent, render, screen } from '@testing-library/react-native';
import { Play } from 'lucide-react-native';

import { Button, BUTTON_LABEL_MIN_SCALE } from './Button';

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

  test('a long label stays on one line and shrinks its font to fit', async () => {
    await render(<Button label="Start a long workout session" icon={Play} onPress={jest.fn()} />);
    const label = screen.getByText('Start a long workout session');
    expect(label).toHaveStyle({ flexShrink: 1, textAlign: 'center' });
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBe(BUTTON_LABEL_MIN_SCALE);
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
