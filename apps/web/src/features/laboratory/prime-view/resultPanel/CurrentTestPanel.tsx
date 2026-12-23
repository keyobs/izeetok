import styles from './CurrentTestPanel.module.scss';
import { useState } from 'react';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Tooltip from '@mui/material/Tooltip';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import type { CurrentTest } from '../../core/currentTest.ts';
import { useMinimumDuration } from '../../../../hooks/useMinimumDuration.ts';
import CircularProgress from '../../../../components/feedbacks/CircularProgress/CircularProgress.tsx';
import BacktestDraws from './backTest/BacktestDraws.tsx';
import ProposalsList from './proposals/ProposalsList.tsx';
import TestRecap from './testResume/TestRecap.tsx';

interface CurrentTestPanelProps {
  currentTest: CurrentTest;
  // A new test is computing; the panel keeps showing the previous one meanwhile.
  isRunning: boolean;
  onReset: () => void;
}

type PanelTab = 'test' | 'draws' | 'proposals';

// Even a fast computation shows its progress long enough to be noticed.
const MIN_UPDATE_DURATION_MS = 2000;

const CurrentTestPanel = ({ currentTest, isRunning, onReset }: CurrentTestPanelProps) => {
  const [tab, setTab] = useState<PanelTab>('proposals');
  const isUpdating = useMinimumDuration(isRunning, MIN_UPDATE_DURATION_MS);
  // The test on screen: a new result waits under the progress until it ends.
  const [shownTest, setShownTest] = useState(currentTest);
  if (!isUpdating && shownTest !== currentTest) setShownTest(currentTest);

  return (
    <aside className={styles.panel} aria-label="Test en cours" aria-busy={isUpdating} data-testid="current-test-panel">
      <div className={styles.head}>
        <Tabs
          value={tab}
          onChange={(_, value: PanelTab) => setTab(value)}
          variant="scrollable"
          scrollButtons={false}
          textColor="secondary"
          indicatorColor="secondary"
          aria-label="Test en cours"
          className={styles.tabs}
        >
          <Tab value="test" label="Test" id="tab-test" aria-controls="panel-test" data-testid="tab-test" />
          <Tab value="draws" label="Tirages" id="tab-draws" aria-controls="panel-draws" data-testid="tab-draws" />
          <Tab
            value="proposals"
            label="Propositions"
            id="tab-proposals"
            aria-controls="panel-proposals"
            data-testid="tab-proposals"
          />
        </Tabs>
        <Tooltip title="Réinitialiser le test" arrow>
          <button
            type="button"
            className={styles.reset}
            onClick={onReset}
            aria-label="Réinitialiser le test"
            data-testid="reset-test-button"
          >
            <RestartAltRounded aria-hidden="true" fontSize="small" />
          </button>
        </Tooltip>
      </div>

      <div className={styles.body}>
        {tab === 'test' && (
          <div role="tabpanel" id="panel-test" aria-labelledby="tab-test" data-testid="panel-test">
            <TestRecap params={shownTest.params} />
          </div>
        )}
        {tab === 'draws' && (
          <div role="tabpanel" id="panel-draws" aria-labelledby="tab-draws" data-testid="panel-draws">
            <BacktestDraws currentTest={shownTest} />
          </div>
        )}
        {tab === 'proposals' && (
          <div role="tabpanel" id="panel-proposals" aria-labelledby="tab-proposals" data-testid="panel-proposals">
            <ProposalsList proposals={shownTest.proposals} />
          </div>
        )}
        {isUpdating && <CircularProgress label="Mise à jour du test" testId="current-test-progress" />}
      </div>
    </aside>
  );
};

export default CurrentTestPanel;
