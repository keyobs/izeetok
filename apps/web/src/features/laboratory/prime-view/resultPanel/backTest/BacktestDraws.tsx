import styles from './BacktestDraws.module.scss';
import type { BacktestDrawRow, CurrentTest } from '../../../core/currentTest.ts';
import BubbleHelper from '../../../../../components/feedbacks/BubbleHelper.tsx';

interface BacktestDrawsProps {
  currentTest: CurrentTest;
}

const VISIBLE_DRAW_COUNT = 20;

// Stored dates are ISO (YYYY-MM-DD); split them instead of going through
// Date so the day never shifts with the time zone.
const formatDate = (isoDate: string): string => isoDate.split('-').reverse().join('/');

const SCORE_AXES: { axis: keyof BacktestDrawRow['scores']; label: string }[] = [
  { axis: 'structure', label: 'Structure' },
  { axis: 'originality', label: 'Originalité' },
  { axis: 'temporal', label: 'Temporel' },
  { axis: 'confidence', label: 'Confiance' },
];

interface BallRowProps {
  label: string;
  grid: BacktestDrawRow['proposed'];
  other: BacktestDrawRow['proposed'];
  variant: 'proposed' | 'actual';
}

const BallRow = ({ label, grid, other, variant }: BallRowProps) => (
  <div className={styles.ballRow}>
    <span className={styles.rowLabel}>{label}</span>
    {grid.numbers.map((number) => (
      <span
        key={`n${number}`}
        className={`${styles.ball} ${styles[variant]} ${other.numbers.includes(number) ? styles.match : ''}`}
      >
        {number}
      </span>
    ))}
    {grid.stars.map((star) => (
      <span
        key={`s${star}`}
        className={`${styles.ball} ${styles.star} ${styles[variant]} ${other.stars.includes(star) ? styles.match : ''}`}
      >
        ★{star}
      </span>
    ))}
  </div>
);

const BacktestDraws = ({ currentTest }: BacktestDrawsProps) => {
  const visibleDraws = currentTest.draws.slice(0, VISIBLE_DRAW_COUNT);

  return (
    <div className={styles.draws}>
      <div>
        <p className={styles.title}>Ta stratégie face aux vrais tirages</p>
        <p className={styles.intro}>
          Pour chacun des {currentTest.draws.length} tirages de la période de test, la grille que ta stratégie aurait
          proposée la veille, comparée au tirage sorti. En moyenne :{' '}
          <strong data-testid="mean-matched-numbers">
            {currentTest.meanMatchedNumbers.toFixed(2)} numéro(s) en commun
          </strong>
          .
        </p>
        <p className={`${styles.intro} ${styles.scoresHint}`}>
          Scores de la grille proposée, sur 100
          <BubbleHelper
            label="Aide : scores"
            className={styles.help}
            content="Scores descriptifs calculés avec les tirages strictement antérieurs à chaque date : structure historique, originalité estimée, signal temporel et confiance."
          />
        </p>
        {currentTest.draws.length > VISIBLE_DRAW_COUNT && (
          <p className={styles.intro}>Les {VISIBLE_DRAW_COUNT} plus récents :</p>
        )}
      </div>

      {visibleDraws.length === 0 ? (
        <p className={styles.intro} data-testid="draws-empty">
          Aucun tirage dans la période de test : réduis l'entraînement ou la validation.
        </p>
      ) : (
        <ul className={styles.list}>
          {visibleDraws.map((row) => (
            <li key={row.date} className={styles.card} data-testid="draw-row">
              <div className={styles.cardHead}>
                <span className={styles.date}>Tirage du {formatDate(row.date)}</span>
                <span className={`${styles.found} ${row.matchedNumbers > 0 ? styles.foundSome : ''}`}>
                  {row.matchedNumbers}/5 · {row.matchedStars}★
                </span>
              </div>
              <BallRow label="Proposée" grid={row.proposed} other={row.actual} variant="proposed" />
              <div className={styles.scores} role="group" aria-label="Scores de la grille proposée, sur 100">
                {SCORE_AXES.map(({ axis, label }) => (
                  <span key={axis} className={`${styles.score} ${styles[axis]}`}>
                    {label} <strong data-testid={`draw-score-${axis}`}>{row.scores[axis]}</strong>
                  </span>
                ))}
              </div>
              <BallRow label="Sortie" grid={row.actual} other={row.proposed} variant="actual" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BacktestDraws;
