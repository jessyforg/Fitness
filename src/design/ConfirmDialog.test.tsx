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

  test('a fast double tap on confirm calls onConfirm once', async () => {
    const { onConfirm } = await renderDialog();
    const confirm = screen.getByRole('button', { name: 'Discard' });
    await fireEvent.press(confirm);
    await fireEvent.press(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('confirm works again after the dialog is closed and reopened', async () => {
    const onConfirm = jest.fn();
    const props = {
      title: 'Discard session?',
      message: 'm',
      confirmLabel: 'Discard',
      onConfirm,
      onCancel: jest.fn(),
    };
    const { rerender } = await render(<ConfirmDialog visible {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    await rerender(<ConfirmDialog visible={false} {...props} />);
    await rerender(<ConfirmDialog visible {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    expect(onConfirm).toHaveBeenCalledTimes(2);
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
    // accessibilityViewIsModal hides the backdrop from VoiceOver (iOS) and from this query.
    // TalkBack (Android) can still reach it as "Dismiss dialog", which also just cancels.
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
