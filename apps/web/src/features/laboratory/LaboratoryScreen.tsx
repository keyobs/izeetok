import styles from './LaboratoryPage.module.scss';
import ScienceRounded from '@mui/icons-material/ScienceRounded';
import type { LaboratoryPageViewModel } from './useLaboratoryPage.ts';
import DataLoadError from '../../components/dataLoadError/DataLoadError.tsx';
import PrimeView from './prime-view/PrimeView.tsx';

// Page frame shared by every view of the laboratory. Only the Prime view
// exists for now.
const LaboratoryScreen = (viewModel: LaboratoryPageViewModel) => {
  const { isDrawsError, onRetryDraws } = viewModel;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerIcon} aria-hidden="true">
          <ScienceRounded />
        </span>
        <div>
          <h1 className={styles.title}>Laboratoire de stratégies</h1>
          <p className={styles.intro}>Ton idée fait-elle mieux que le hasard ? Teste-la sur les vrais tirages.</p>
        </div>
      </header>

      {isDrawsError && <DataLoadError onRetry={onRetryDraws} />}

      <PrimeView {...viewModel} />
    </div>
  );
};

export default LaboratoryScreen;
