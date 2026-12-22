import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import NumberChain from './NumberChain.tsx';

describe('NumberChain', () => {
  it('renders one bubble per number and one gap between each pair', () => {
    render(<NumberChain numbers={[26, 29, 35, 38, 47]} />);

    expect(screen.getAllByTestId('bubble').map((el) => el.textContent)).toEqual(['26', '29', '35', '38', '47']);
  });

  it('labels each link with the correct gap', () => {
    render(<NumberChain numbers={[26, 29, 35, 38, 47]} />);

    expect(screen.getAllByTestId('number-gap').map((el) => el.textContent)).toEqual(['+3', '+6', '+3', '+9']);
  });
});
