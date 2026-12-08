import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../testing/renderWithProviders.tsx';
import BacktestDraws from '../prime-view/resultPanel/backTest/BacktestDraws.tsx';
import type { BacktestDrawRow, CurrentTest } from '../core/currentTest.ts';
import { DEFAULT_RULES_STATE } from '../core/strategyFormRules.ts';

const row = (day: number): BacktestDrawRow => ({
  date: `2026-01-${String(day).padStart(2, '0')}`,
  proposed: { numbers: [1, 2, 3, 4, 5], stars: [1, 2] },
  actual: { numbers: [1, 2, 30, 40, 50], stars: [2, 9] },
  matchedNumbers: 2,
  matchedStars: 1,
  scores: { structure: 62, originality: 48, temporal: 71, confidence: 55 },
});

const testWith = (rows: BacktestDrawRow[]): CurrentTest => ({
  version: 3,
  createdAt: '2026-12-08T10:00:00.000Z',
  params: {
    strategyName: 'Ma stratégie',
    seed: 42,
    rulesState: DEFAULT_RULES_STATE,
    trainPercent: 70,
    validationPercent: 15,
    windows: ['all'],
    monteCarloSampleCount: 200,
  },
  meanMatchedNumbers: 0.5,
  meanMatchedStars: 0.2,
  proposals: [],
  draws: rows,
});

describe('BacktestDraws', () => {
  it('shows at most the 20 most recent draws', () => {
    const rows = Array.from({ length: 25 }, (_, index) => row(25 - index));
    renderWithProviders(<BacktestDraws currentTest={testWith(rows)} />);

    expect(screen.getAllByTestId('draw-row')).toHaveLength(20);
    expect(screen.getAllByTestId('draw-row')[0]).toHaveTextContent('Tirage du 25/01/2026');
    expect(screen.getByTestId('mean-matched-numbers')).toHaveTextContent('0.50 numéro(s) en commun');
  });

  it('shows the score and both grids for a draw', () => {
    renderWithProviders(<BacktestDraws currentTest={testWith([row(3)])} />);

    const drawRow = screen.getByTestId('draw-row');
    expect(within(drawRow).getByText('2/5 · 1★')).toBeInTheDocument();
    expect(within(drawRow).getByText('Proposée')).toBeInTheDocument();
    expect(within(drawRow).getByText('Sortie')).toBeInTheDocument();
    expect(within(drawRow).getByTestId('draw-score-structure')).toHaveTextContent('62');
    expect(within(drawRow).getByTestId('draw-score-originality')).toHaveTextContent('48');
    expect(within(drawRow).getByTestId('draw-score-temporal')).toHaveTextContent('71');
    expect(within(drawRow).getByTestId('draw-score-confidence')).toHaveTextContent('55');
  });

  it('explains an empty test period', () => {
    renderWithProviders(<BacktestDraws currentTest={testWith([])} />);

    expect(screen.getByTestId('draws-empty')).toBeInTheDocument();
  });
});
