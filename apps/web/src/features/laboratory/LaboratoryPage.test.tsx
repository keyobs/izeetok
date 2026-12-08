import { createAnalysisFetch } from '../../testing/analysisApiFixture.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../testing/renderWithProviders.tsx';
import LaboratoryPage from './LaboratoryPage.tsx';

describe('LaboratoryPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders without crashing', () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByRole('heading', { name: 'Laboratoire de stratégies' })).toBeInTheDocument();
  });

  it('runs a backtest and shows results with baselines and Monte Carlo', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const user = userEvent.setup();

    renderWithProviders(<LaboratoryPage />);

    await waitFor(() => expect(screen.getByTestId('run-experiment-button')).toBeEnabled());
    await user.click(screen.getByTestId('run-experiment-button'));

    await waitFor(() => expect(screen.getByTestId('experiment-results')).toBeInTheDocument(), { timeout: 10000 });
    expect(screen.getByTestId('baseline-comparison').querySelectorAll('tbody tr')).toHaveLength(5);
    expect(screen.getByTestId('monte-carlo')).toBeInTheDocument();
    expect(screen.getAllByTestId('experiment-row')).toHaveLength(1);
  });

  it('shows the three sections and disables every Play button once the test has run', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const user = userEvent.setup();

    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByTestId('strategy-builder')).toBeInTheDocument();
    expect(screen.getByTestId('rules-builder')).toBeInTheDocument();
    expect(screen.getByTestId('experiment-config')).toBeInTheDocument();

    const playButtons = ['play-strategy', 'play-rules', 'play-experiment', 'run-experiment-button'];
    await waitFor(() => expect(screen.getByTestId('play-rules')).toBeEnabled());
    await user.click(screen.getByTestId('play-rules'));

    await waitFor(() => expect(screen.getByTestId('experiment-results')).toBeInTheDocument(), { timeout: 10000 });
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeDisabled();

    // Renaming doesn't change the outcome, so it doesn't re-enable Play.
    await user.type(screen.getByTestId('strategy-name-input'), ' bis');
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeDisabled();

    await user.click(screen.getByTestId('rule-toggle-above-31'));
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeEnabled();
  }, 20000);

  it('caps the strategy name at 140 characters', () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByTestId('strategy-name-input')).toHaveAttribute('maxlength', '140');
  });
});
