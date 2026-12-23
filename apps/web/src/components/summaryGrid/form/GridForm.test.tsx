import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import GridForm from './GridForm.tsx';

describe('GridForm', () => {
  it('renders 5 number inputs, 2 star inputs and the submit button', () => {
    render(<GridForm onSubmit={vi.fn()} submitLabel="Évaluer" />);

    for (let index = 0; index < 5; index += 1) {
      expect(screen.getByTestId(`number-input-${index}`)).toBeInTheDocument();
    }
    for (let index = 0; index < 2; index += 1) {
      expect(screen.getByTestId(`star-input-${index}`)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Évaluer' })).toBeInTheDocument();
  });

  it('submits the parsed grid when the submit button is clicked', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<GridForm onSubmit={onSubmit} submitLabel="Évaluer" />);

    const numbers = [3, 7, 19, 31, 42];
    const stars = [2, 9];
    for (const [index, value] of numbers.entries()) {
      await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    }
    for (const [index, value] of stars.entries()) {
      await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    }
    await user.click(screen.getByRole('button', { name: 'Évaluer' }));

    expect(onSubmit).toHaveBeenCalledWith({ numbers, stars });
  });

  it('submits when pressing Enter instead of clicking the button', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<GridForm onSubmit={onSubmit} submitLabel="Évaluer" />);

    const numbers = [3, 7, 19, 31, 42];
    const stars = [2, 9];
    for (const [index, value] of numbers.entries()) {
      await user.type(screen.getByTestId(`number-input-${index}`), String(value));
    }
    for (const [index, value] of stars.entries()) {
      await user.type(screen.getByTestId(`star-input-${index}`), String(value));
    }
    await user.keyboard('{Enter}');

    expect(onSubmit).toHaveBeenCalledWith({ numbers, stars });
  });

  it('shows an error instead of submitting when the grid is incomplete', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<GridForm onSubmit={onSubmit} submitLabel="Évaluer" />);

    await user.click(screen.getByRole('button', { name: 'Évaluer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('grid-input-error')).toBeInTheDocument();
  });

  it('seeds the fields from initialGrid', () => {
    render(
      <GridForm onSubmit={vi.fn()} submitLabel="Évaluer" initialGrid={{ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }} />,
    );

    expect(screen.getByTestId('number-input-0')).toHaveValue('3');
    expect(screen.getByTestId('star-input-0')).toHaveValue('2');
  });

  it('marks an icon submit as modified only while the fields differ from initialGrid', async () => {
    const user = userEvent.setup();
    render(<GridForm onSubmit={vi.fn()} submitLabel="Mettre à jour" actionsVariant="icons" initialGrid={{ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }} />);
    const button = screen.getByRole('button', { name: 'Mettre à jour' });

    expect(button).toHaveAttribute('data-modified', 'false');
    await user.clear(screen.getByTestId('star-input-1'));
    await user.type(screen.getByTestId('star-input-1'), '10');
    expect(button).toHaveAttribute('data-modified', 'true');
    await user.clear(screen.getByTestId('star-input-1'));
    await user.type(screen.getByTestId('star-input-1'), '9');
    expect(button).toHaveAttribute('data-modified', 'false');
  });

  it('marks only the fields whose value is not in initialGrid, until it holds them', async () => {
    const user = userEvent.setup();
    const initialGrid: Grid = { numbers: [3, 7, 19, 31, 42], stars: [2, 9] };
    const { rerender } = render(<GridForm onSubmit={vi.fn()} submitLabel="Mettre à jour" initialGrid={initialGrid} markModified="changes" />);
    const isMarked = () => Array.from({ length: 5 }, (_, index) => screen.getByTestId(`number-input-${index}`).className.includes('inputModified'));

    await user.clear(screen.getByTestId('number-input-1'));
    await user.type(screen.getByTestId('number-input-1'), '8');
    await user.click(screen.getByTestId('star-input-0'));
    expect(isMarked()).toEqual([false, true, false, false, false]);

    rerender(<GridForm onSubmit={vi.fn()} submitLabel="Mettre à jour" initialGrid={{ ...initialGrid, numbers: [3, 8, 19, 31, 42] }} markModified="changes" />);
    expect(isMarked()).toEqual([false, false, false, false, false]);
  });

  it('reverts the fields to initialGrid, only once they differ from it', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<GridForm onSubmit={onSubmit} submitLabel="Mettre à jour" actionsVariant="icons" initialGrid={{ numbers: [3, 7, 19, 31, 42], stars: [2, 9] }} />);
    const revert = screen.getByRole('button', { name: 'Rétablir la grille' });

    expect(revert).toBeDisabled();
    await user.clear(screen.getByTestId('number-input-0'));
    await user.type(screen.getByTestId('number-input-0'), '4');
    await user.click(screen.getByTestId('star-input-0'));
    expect(revert).toBeEnabled();

    await user.click(revert);
    expect(screen.getByTestId('number-input-0')).toHaveValue('3');
    expect(revert).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Mettre à jour' })).toHaveFocus();
  });
});
