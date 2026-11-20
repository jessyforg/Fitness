import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ChartCard, type ChartPoint } from './ChartCard';

// The chart library schedules timers and animation frames on mount; fake timers keep them
// from firing after the test environment is gone.
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const points: ChartPoint[] = [
  { label: '2 Nov', name: 'Mon 2 Nov', value: 60, valueText: '60 kg' },
  { label: '', name: 'Thu 5 Nov', value: 62.5, valueText: '62.5 kg' },
];

test.each(['bar', 'line'] as const)(
  'a %s chart draws once measured, with values on request',
  async (kind) => {
    await render(<ChartCard title="Bench" kind={kind} points={points} />);
    const plot = screen.getByLabelText('Bench: 2 values, latest 62.5 kg (Thu 5 Nov)');
    await fireEvent(plot, 'layout', { nativeEvent: { layout: { width: 320, height: 200 } } });
    expect(screen.getByText('Latest: 62.5 kg · Thu 5 Nov')).toBeOnTheScreen();
    expect(screen.queryByText('Mon 2 Nov')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Show values: Bench' }));
    expect(screen.getByText('Mon 2 Nov')).toBeOnTheScreen();
    expect(screen.getByText('60 kg')).toBeOnTheScreen();
    await act(() => jest.runOnlyPendingTimers());
  },
);

test('no points: the label says so and nothing is drawn', async () => {
  await render(<ChartCard title="Bench" kind="line" points={[]} />);
  expect(screen.getByLabelText('Bench: no data')).toBeOnTheScreen();
});
