import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../testing/renderWithProviders.tsx';
import RuleCard from '../prime-view/rules/RuleCard.tsx';

describe('RuleCard', () => {
  it('shows a weight slider with its scale and signed value', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <RuleCard kind="recency" config={{ enabled: true, weight: '-30' }} accent="red" onChange={onChange} />,
    );

    expect(screen.getByText('-30')).toBeInTheDocument();
    expect(screen.getByText('← En retard')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('rule-weight-recency'), { target: { value: '25' } });
    expect(onChange).toHaveBeenCalledWith({ weight: '25' });
  });

  it('toggles the rule and disables its control when off', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <RuleCard kind="above-31" config={{ enabled: false, weight: '1' }} accent="red" onChange={onChange} />,
    );

    expect(screen.getByTestId('rule-weight-above-31')).toBeDisabled();

    await user.click(screen.getByTestId('rule-toggle-above-31'));
    expect(onChange).toHaveBeenCalledWith({ enabled: true });
  });

  it('picks an odd count for the parity rule', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <RuleCard
        kind="parity-target"
        config={{ enabled: true, weight: '1', oddCount: '3' }}
        accent="red"
        onChange={onChange}
      />,
    );

    expect(screen.getByTestId('parity-option-3')).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('parity-option-1'));
    expect(onChange).toHaveBeenCalledWith({ oddCount: '1' });
  });

  it('shows the sum range with both bounds', () => {
    renderWithProviders(
      <RuleCard
        kind="sum-range"
        config={{ enabled: true, weight: '1', min: '100', max: '150' }}
        accent="red"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('100–150')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Somme minimum' })).toHaveValue('100');
    expect(screen.getByRole('slider', { name: 'Somme maximum' })).toHaveValue('150');
  });

  it('has no value control for decade spread', () => {
    renderWithProviders(
      <RuleCard kind="decade-spread" config={{ enabled: true, weight: '1' }} accent="red" onChange={vi.fn()} />,
    );

    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});
