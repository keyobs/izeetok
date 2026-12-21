import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Star from './Star.tsx';

describe('Star', () => {
  it('shows its value and announces it as a star', () => {
    render(<Star value={12} />);

    expect(screen.getByRole('img', { name: 'Étoile 12' })).toHaveTextContent('12');
  });
});
