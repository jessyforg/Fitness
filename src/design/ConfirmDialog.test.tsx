import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from './ConfirmDialog';

async function renderDialog() {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  await render(
    <ConfirmDialog
      visible
      title="Discard session?"
      message="This cannot be undone."
      confirmLabel="Discard"
      destructive
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
  test('confirm calls onConfirm once', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('cancel button calls onCancel only', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('back button (onRequestClose) cancels', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    await fireEvent(screen.getByTestId('confirm-dialog'), 'requestClose');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('backdrop press cancels', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    // The backdrop is a touch target only; screen readers are confined to the modal dialog
    // (accessibilityViewIsModal) and use Cancel or Back instead, so it is a hidden element.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Dismiss dialog', includeHiddenElements: true }),
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('renders nothing when not visible', async () => {
    await render(
      <ConfirmDialog
        visible={false}
        title="Discard session?"
        message="m"
        confirmLabel="Discard"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    expect(screen.queryByText('Discard session?')).not.toBeOnTheScreen();
  });
});
