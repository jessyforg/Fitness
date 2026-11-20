import { fireEvent, render, screen } from '@testing-library/react-native';

import { NumberField } from './NumberField';

const increase = () => screen.getByRole('button', { name: 'Increase Weight' });
const decrease = () => screen.getByRole('button', { name: 'Decrease Weight' });
const input = () => screen.getByLabelText('Weight');

describe('NumberField', () => {
  test('accepts a comma decimal separator', async () => {
    const onChange = jest.fn();
    await render(<NumberField label="Weight" value={null} onChange={onChange} decimals={1} />);
    await fireEvent.changeText(input(), '62,5');
    expect(onChange).toHaveBeenLastCalledWith(62.5);
  });

  test('reports null for invalid text and keeps what was typed', async () => {
    const onChange = jest.fn();
    await render(<NumberField label="Weight" value={null} onChange={onChange} />);
    await fireEvent.changeText(input(), 'abc');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(input()).toHaveDisplayValue('abc');
  });

  test('keeps a partial entry like "62," while the value is 62', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(
      <NumberField label="Weight" value={null} onChange={onChange} decimals={1} />,
    );
    await fireEvent.changeText(input(), '62,');
    expect(onChange).toHaveBeenLastCalledWith(62);
    await rerender(<NumberField label="Weight" value={62} onChange={onChange} decimals={1} />);
    expect(input()).toHaveDisplayValue('62,');
  });

  test('shows a new value set from outside', async () => {
    const { rerender } = await render(
      <NumberField label="Weight" value={5} onChange={jest.fn()} />,
    );
    await rerender(<NumberField label="Weight" value={7} onChange={jest.fn()} />);
    expect(input()).toHaveDisplayValue('7');
  });

  test.each([
    { typed: '9999', expected: 500, shown: '500' },
    { typed: '-2', expected: 0, shown: '0' },
    { typed: '62,55', expected: 62.6, shown: '62.6' },
  ])(
    'on blur, typed $typed is clamped and rounded to $expected',
    async ({ typed, expected, shown }) => {
      const onChange = jest.fn();
      await render(
        <NumberField
          label="Weight"
          value={null}
          min={0}
          max={500}
          decimals={1}
          onChange={onChange}
        />,
      );
      await fireEvent.changeText(input(), typed);
      await fireEvent(input(), 'blur');
      expect(onChange).toHaveBeenLastCalledWith(expected);
      expect(input()).toHaveDisplayValue(shown);
    },
  );

  test('on blur, invalid text is left for the user to correct', async () => {
    const onChange = jest.fn();
    await render(<NumberField label="Weight" value={null} onChange={onChange} />);
    await fireEvent.changeText(input(), 'abc');
    await fireEvent(input(), 'blur');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(input()).toHaveDisplayValue('abc');
  });

  test('increase is disabled at max and does not fire', async () => {
    const onChange = jest.fn();
    await render(<NumberField label="Weight" value={5} max={5} onChange={onChange} />);
    expect(increase()).toBeDisabled();
    await fireEvent.press(increase());
    expect(onChange).not.toHaveBeenCalled();
  });

  test('decrease is disabled at min', async () => {
    await render(<NumberField label="Weight" value={0} min={0} onChange={jest.fn()} />);
    expect(decrease()).toBeDisabled();
  });

  test('stepping up from empty starts one step above min (default 0)', async () => {
    const onChange = jest.fn();
    await render(
      <NumberField label="Weight" value={null} step={2.5} decimals={1} onChange={onChange} />,
    );
    await fireEvent.press(increase());
    expect(onChange).toHaveBeenLastCalledWith(2.5);
  });

  test('stepping clamps to max instead of overshooting', async () => {
    const onChange = jest.fn();
    await render(
      <NumberField
        label="Weight"
        value={499}
        max={500}
        step={2.5}
        decimals={1}
        onChange={onChange}
      />,
    );
    await fireEvent.press(increase());
    expect(onChange).toHaveBeenLastCalledWith(500);
  });

  test('stepping rounds away floating point error', async () => {
    const onChange = jest.fn();
    await render(
      <NumberField label="Weight" value={9.9} step={0.1} decimals={1} onChange={onChange} />,
    );
    await fireEvent.press(increase());
    expect(onChange).toHaveBeenLastCalledWith(10);
  });
});

test('screen readers hear the unit with the label', async () => {
  await render(<NumberField label="Weight" unit="kg" value={null} onChange={jest.fn()} />);
  expect(screen.getByLabelText('Weight in kg')).toBeOnTheScreen();
});

describe('while typing (review fixes)', () => {
  test('a stale value arriving mid-typing does not overwrite the text', async () => {
    const onChange = jest.fn();
    const props = { label: 'Weight', onChange, decimals: 2 };
    const { rerender } = await render(<NumberField {...props} value={null} />);
    await fireEvent(input(), 'focus');
    await fireEvent.changeText(input(), '6');
    await fireEvent.changeText(input(), '62');
    await rerender(<NumberField {...props} value={6} />); // reload of the "6" write lands late
    expect(input()).toHaveDisplayValue('62');
    await fireEvent.changeText(input(), '62.5');
    await rerender(<NumberField {...props} value={62} />);
    expect(input()).toHaveDisplayValue('62.5');
    expect(onChange).toHaveBeenLastCalledWith(62.5);
  });

  test('rapid stepper taps all count, even before the value catches up', async () => {
    const onChange = jest.fn();
    await render(
      <NumberField label="Weight" value={10} step={2.5} decimals={1} onChange={onChange} />,
    );
    for (let i = 0; i < 4; i++) await fireEvent.press(increase());
    expect(onChange).toHaveBeenLastCalledWith(20);
    expect(input()).toHaveDisplayValue('20');
  });

  test('a value changed elsewhere still shows when the field is not focused', async () => {
    const { rerender } = await render(
      <NumberField label="Weight" value={5} onChange={jest.fn()} />,
    );
    await rerender(<NumberField label="Weight" value={8} onChange={jest.fn()} />);
    expect(input()).toHaveDisplayValue('8');
  });

  describe('commitOnBlur', () => {
    const field = (onChange: jest.Mock, value: number | null = 70) => (
      <NumberField label="Weight" value={value} onChange={onChange} decimals={1} commitOnBlur />
    );

    test('commits only when leaving the field', async () => {
      const onChange = jest.fn();
      await render(field(onChange));
      await fireEvent.changeText(input(), '72,5');
      expect(onChange).not.toHaveBeenCalled();
      await fireEvent(input(), 'blur');
      expect(onChange).toHaveBeenCalledWith(72.5);
    });

    test('an edit still in the field is committed when the screen closes', async () => {
      const onChange = jest.fn();
      const { unmount } = await render(field(onChange));
      await fireEvent.changeText(input(), '75');
      await unmount();
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(75);
    });

    test('clearing the field commits null; nothing is committed twice', async () => {
      const onChange = jest.fn();
      const { unmount } = await render(field(onChange));
      await fireEvent.changeText(input(), '');
      await fireEvent(input(), 'blur');
      expect(onChange).toHaveBeenCalledWith(null);
      await unmount();
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    test('invalid text is never committed', async () => {
      const onChange = jest.fn();
      const { unmount } = await render(field(onChange));
      await fireEvent.changeText(input(), 'abc');
      await unmount();
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
