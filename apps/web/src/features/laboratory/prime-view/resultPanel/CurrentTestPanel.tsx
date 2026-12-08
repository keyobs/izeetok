import styles from './CurrentTestPanel.module.scss';
import { useState } from 'react';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Tooltip from '@mui/material/Tooltip';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import type { CurrentTest } from '../../core/currentTest.ts';
import BacktestDraws from './backTest/BacktestDraws.tsx';
import ProposalsList from './proposals/ProposalsList.tsx';
import TestRecap from './testResume/TestRecap.tsx';

interface CurrentTestPanelProps {
  currentTest: CurrentTest;
  onReset: () => void;
}

type PanelTab = 'test' | 'draws' | 'proposals';

const CurrentTestPanel = ({ currentTest, onReset }: CurrentTestPanelProps) => {
  const [tab, setTab] = useState<PanelTab>('proposals');

  return (
    <aside className={styles.panel} aria-label="Test en cours" data-testid="current-test-panel">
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

      {tab === 'test' && (
        <div role="tabpanel" id="panel-test" aria-labelledby="tab-test" data-testid="panel-test">
          <TestRecap params={currentTest.params} />
        </div>
      )}
      {tab === 'draws' && (
        <div role="tabpanel" id="panel-draws" aria-labelledby="tab-draws" data-testid="panel-draws">
          <BacktestDraws currentTest={currentTest} />
        </div>
      )}
      {tab === 'proposals' && (
        <div role="tabpanel" id="panel-proposals" aria-labelledby="tab-proposals" data-testid="panel-proposals">
          <ProposalsList proposals={currentTest.proposals} />
        </div>
      )}
    </aside>
  );
};

export default CurrentTestPanel;
