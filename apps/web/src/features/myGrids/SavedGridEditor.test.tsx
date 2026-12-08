import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SavedGrid } from './savedGrids.ts';
import SavedGridEditor from './SavedGridEditor.tsx';

const grid: SavedGrid = {
  id: '44444444-4444-4444-8444-444444444444', name: 'Friday', numbers: [1, 2, 3, 4, 5], stars: [1, 2],
  isFavorite: false, isPlayed: false, createdAt: '2026-01-01', updatedAt: '2026-01-01',
};
describe('SavedGridEditor', () => {
  it('saves edited name, numbers and independent statuses', async () => {
    const user = userEvent.setup(); const save = vi.fn();
    render(<SavedGridEditor grid={grid} pending={false} onSave={save} onCancel={() => {}} />);
    await user.clear(screen.getByTestId('saved-grid-name'));
    await user.type(screen.getByTestId('saved-grid-name'), '  My favorite  ');
    await user.clear(screen.getByTestId('saved-number-0'));
    await user.type(screen.getByTestId('saved-number-0'), '50');
    await user.click(screen.getByTestId('saved-grid-favorite'));
    await user.click(screen.getByTestId('saved-grid-played'));
    await user.click(screen.getByTestId('saved-grid-save'));
    expect(save).toHaveBeenCalledWith({ name: 'My favorite', numbers: [2, 3, 4, 5, 50], stars: [1, 2], isFavorite: true, isPlayed: true });
  });
  it('rejects duplicate values without sending an update and preserves the draft on server error', async () => {
    const user = userEvent.setup(); const save = vi.fn();
    render(<SavedGridEditor grid={grid} pending={false} error="Service indisponible" onSave={save} onCancel={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Service indisponible');
    await user.clear(screen.getByTestId('saved-number-0'));
    await user.type(screen.getByTestId('saved-number-0'), '2');
    await user.click(screen.getByTestId('saved-grid-save'));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('distincts');
    expect(screen.getByTestId('saved-number-0')).toHaveValue('2');
  });
  it('can unset both statuses and clear the optional title', async () => {
    const user = userEvent.setup(); const save = vi.fn();
    render(<SavedGridEditor grid={{ ...grid, isFavorite: true, isPlayed: true }} pending={false} onSave={save} onCancel={() => {}} />);
    await user.clear(screen.getByTestId('saved-grid-name'));
    await user.click(screen.getByTestId('saved-grid-favorite'));
    await user.click(screen.getByTestId('saved-grid-played'));
    await user.click(screen.getByTestId('saved-grid-save'));
    expect(save).toHaveBeenCalledWith({ name: null, numbers: grid.numbers, stars: grid.stars, isFavorite: false, isPlayed: false });
  });
});
