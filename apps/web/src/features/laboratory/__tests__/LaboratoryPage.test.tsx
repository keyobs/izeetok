import { createAnalysisFetch } from '../../../testing/analysisApiFixture.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../testing/renderWithProviders.tsx';
import LaboratoryPage from '../LaboratoryPage.tsx';

// jsdom has no Worker: compute in-process; the real worker is exercised by the
// browser tests.
vi.mock('../core/runLaboratoryTest.ts', () => ({
  runLaboratoryTest: async (request: import('../core/computeCurrentTest.ts').CurrentTestRequest) => {
    const { computeCurrentTest } = await import('../core/computeCurrentTest.ts');
    return computeCurrentTest(request);
  },
}));

describe('LaboratoryPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('renders without crashing', () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByRole('heading', { name: 'Laboratoire de stratégies' })).toBeInTheDocument();
  });

  it('hides the side panel until a test runs, then shows the draws and the recap', async () => {
    vi.stubGlobal('fetch', createAnalysisFetch());
    const user = userEvent.setup();

    renderWithProviders(<LaboratoryPage />);

    expect(screen.queryByTestId('current-test-panel')).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByTestId('run-experiment-button')).toBeEnabled());
    await user.click(screen.getByTestId('run-experiment-button'));

    await waitFor(() => expect(screen.getByTestId('current-test-panel')).toBeInTheDocument(), { timeout: 10000 });
    // The panel opens on Propositions.
    expect(screen.getByTestId('panel-proposals')).toBeInTheDocument();

    await user.click(screen.getByTestId('tab-draws'));
    expect(screen.getByTestId('panel-draws')).toBeInTheDocument();
    expect(screen.getAllByTestId('draw-row').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('draw-row').length).toBeLessThanOrEqual(20);

    await user.click(screen.getByTestId('tab-test'));
    expect(screen.getByTestId('recap-strategy')).toHaveTextContent('Ma stratégie · seed 42');
    expect(screen.getByTestId('crumb-2')).toHaveAttribute('href', '#regles');

    await user.click(screen.getByTestId('reset-test-button'));
    expect(screen.queryByTestId('current-test-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('run-experiment-button')).toBeEnabled();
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

    await waitFor(() => expect(screen.getByTestId('current-test-panel')).toBeInTheDocument(), { timeout: 10000 });
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeDisabled();

    // Renaming doesn't change the outcome, so it doesn't re-enable Play.
    await user.type(screen.getByTestId('strategy-name-input'), ' bis');
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeDisabled();

    await user.click(screen.getByTestId('rule-toggle-above-31'));
    for (const testId of playButtons) expect(screen.getByTestId(testId)).toBeEnabled();
  });

  it('caps the strategy name at 140 characters', () => {
    vi.stubGlobal('fetch', createAnalysisFetch());

    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByTestId('strategy-name-input')).toHaveAttribute('maxlength', '140');
  });
});
