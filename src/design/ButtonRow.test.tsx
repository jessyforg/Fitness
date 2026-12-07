import { render, screen } from '@testing-library/react-native';

import { Button } from './Button';
import { ButtonRow } from './ButtonRow';

describe('ButtonRow', () => {
  test('gives every button an equal share of the row', async () => {
    await render(
      <ButtonRow>
        <Button label="Cancel" variant="secondary" onPress={jest.fn()} />
        <Button label="Discard session" variant="danger" onPress={jest.fn()} />
      </ButtonRow>,
    );
    const cells = screen.getAllByTestId('button-row-cell');
    expect(cells).toHaveLength(2);
    for (const cell of cells) expect(cell).toHaveStyle({ flex: 1 });
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Discard session' })).toBeOnTheScreen();
  });

  test('leaves no empty cell for a button that is not shown', async () => {
    const showSecond = false;
    await render(
      <ButtonRow>
        <Button label="Add set" onPress={jest.fn()} />
        {showSecond ? <Button label="Superset" onPress={jest.fn()} /> : null}
      </ButtonRow>,
    );
    expect(screen.getAllByTestId('button-row-cell')).toHaveLength(1);
  });
});
