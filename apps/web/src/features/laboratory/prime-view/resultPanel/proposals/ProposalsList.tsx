import styles from './ProposalsList.module.scss';
import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import type { CurrentTest } from '../../../core/currentTest.ts';
import { PROPOSAL_COUNT_DEFAULT, PROPOSAL_COUNT_MAX, PROPOSAL_COUNT_MIN } from '../../../core/currentTest.ts';

interface ProposalsListProps {
  proposals: CurrentTest['proposals'];
}

// All grids are computed at launch: the counter only chooses how many to show,
// so changing it doesn't touch the test nor re-enable Play.
const ProposalsList = ({ proposals }: ProposalsListProps) => {
  const [count, setCount] = useState(PROPOSAL_COUNT_DEFAULT);
  const visible = proposals.slice(0, count);

  return (
    <div className={styles.proposals}>
      <div>
        <p className={styles.title}>Grilles pour le prochain tirage</p>
        <p className={styles.intro}>Construites avec tes règles sur tout l'historique.</p>
      </div>

      <div className={styles.counter}>
        <span className={styles.counterLabel} id="proposal-count-label">
          Nombre de grilles
        </span>
        <button
          type="button"
          className={styles.step}
          onClick={() => setCount((previous) => Math.max(PROPOSAL_COUNT_MIN, previous - 1))}
          disabled={count <= PROPOSAL_COUNT_MIN}
          aria-label="Une grille de moins"
          data-testid="proposals-less"
        >
          <RemoveRounded aria-hidden="true" fontSize="small" />
        </button>
        <span className={styles.count} aria-live="polite" aria-labelledby="proposal-count-label" data-testid="proposals-count">
          {count}
        </span>
        <button
          type="button"
          className={styles.step}
          onClick={() => setCount((previous) => Math.min(PROPOSAL_COUNT_MAX, previous + 1))}
          disabled={count >= PROPOSAL_COUNT_MAX}
          aria-label="Une grille de plus"
          data-testid="proposals-more"
        >
          <AddRounded aria-hidden="true" fontSize="small" />
        </button>
      </div>

      <ol className={styles.list}>
        {visible.map((grid, index) => (
          <li key={`${grid.numbers.join('-')}|${grid.stars.join('-')}`} className={styles.row} data-testid="proposal-row">
            <span className={styles.rowLabel}>Grille {index + 1}</span>
            <span className={styles.balls}>
              {grid.numbers.map((number) => (
                <span key={`n${number}`} className={styles.ball}>
                  {number}
                </span>
              ))}
              {grid.stars.map((star) => (
                <span key={`s${star}`} className={`${styles.ball} ${styles.star}`}>
                  ★{star}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>

      {visible.length < count && (
        <p className={styles.intro} data-testid="proposals-shortage">
          Tes règles ne laissent pas assez de place pour plus de {proposals.length} grille(s) différente(s).
        </p>
      )}
    </div>
  );
};

export default ProposalsList;
