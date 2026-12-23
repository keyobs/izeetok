import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PeriodSelector from './PeriodSelector.tsx';

describe('PeriodSelector', () => {
  it('offers every period, marks the selected one and reports a new choice', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<PeriodSelector selected={1} onSelect={onSelect} ariaLabel="Période analysée" />);

    const group = screen.getByRole('radiogroup', { name: 'Période analysée' });
    expect(Array.from(group.querySelectorAll('button'), (button) => button.textContent))
      .toEqual(['1 an', '3 ans', '6 ans', '12 ans', '25 ans', '50 ans', 'Tout']);
    expect(screen.getByRole('radio', { name: '1 an' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('radio', { name: 'Tout' }));
    expect(onSelect).toHaveBeenCalledWith('all');
  });
});
