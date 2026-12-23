import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Star from './Star.tsx';

describe('Star', () => {
  it('shows its value and announces it as a star', () => {
    render(<Star value={12} />);

    expect(screen.getByRole('img', { name: 'Étoile 12' })).toHaveTextContent('12');
  });

  it('draws a field as a star without announcing a value of its own', () => {
    render(<Star><input aria-label="Étoile 1" /></Star>);

    const field = screen.getByRole('textbox', { name: 'Étoile 1' });
    expect(field.parentElement?.querySelector('svg polygon')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
