import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from './TextField';

describe('TextField', () => {
  test('is labelled and reports typed text', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Name" value="" onChangeText={onChangeText} />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Squat');
    expect(onChangeText).toHaveBeenCalledWith('Squat');
    expect(screen.getByText('Name')).toBeOnTheScreen();
  });

  test('shows an error and announces it with the field', async () => {
    await render(<TextField label="Name" value="" onChangeText={jest.fn()} error="Enter a name" />);
    expect(screen.getByText('Enter a name')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name')).toHaveAccessibleName(/Name/);
    expect(screen.getByLabelText('Name').props.accessibilityHint).toBe('Enter a name');
  });

  test('can hide its visible label but stays labelled', async () => {
    await render(
      <TextField label="Search exercises" labelHidden value="" onChangeText={jest.fn()} />,
    );
    expect(screen.queryByText('Search exercises')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Search exercises')).toBeOnTheScreen();
  });
});
