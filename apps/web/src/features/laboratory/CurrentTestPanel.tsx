import styles from './CurrentTestPanel.module.scss';
import { useState } from 'react';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import type { CurrentTest } from './currentTest.ts';
import BacktestDraws from './BacktestDraws.tsx';
import TestRecap from './TestRecap.tsx';

interface CurrentTestPanelProps {
  currentTest: CurrentTest;
  onReset: () => void;
}

type PanelTab = 'test' | 'draws';

const CurrentTestPanel = ({ currentTest, onReset }: CurrentTestPanelProps) => {
  const [tab, setTab] = useState<PanelTab>('draws');

  return (
    <aside className={styles.panel} aria-label="Test en cours" data-testid="current-test-panel">
      <div className={styles.head}>
        <Tabs
          value={tab}
          onChange={(_, value: PanelTab) => setTab(value)}
          textColor="secondary"
          indicatorColor="secondary"
          aria-label="Test en cours"
          className={styles.tabs}
        >
          <Tab value="test" label="Test" id="tab-test" aria-controls="panel-test" data-testid="tab-test" />
          <Tab value="draws" label="Tirages" id="tab-draws" aria-controls="panel-draws" data-testid="tab-draws" />
        </Tabs>
        <button type="button" className={styles.reset} onClick={onReset} data-testid="reset-test-button">
          <RestartAltRounded aria-hidden="true" fontSize="small" />
          Réinitialiser
        </button>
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
    </aside>
  );
};

export default CurrentTestPanel;
