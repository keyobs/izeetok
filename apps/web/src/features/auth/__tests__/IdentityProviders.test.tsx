import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import IdentityProviders from '../IdentityProviders.tsx';

it('shows only available OAuth providers, each with its icon and configured route', () => {
  render(<IdentityProviders available={[{ provider: 'google', href: '/api/auth/google' }]} />);
  const link = screen.getByRole('link', { name: 'Continuer avec Google' });
  expect(link).toHaveAttribute('href', '/api/auth/google');
  expect(link.querySelector('img')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Continuer avec Apple' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Continuer avec Microsoft' })).not.toBeInTheDocument();
});
