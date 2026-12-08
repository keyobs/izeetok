import fields from '../shared/fields.module.scss';
import styles from './StrategySection.module.scss';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import TextField from '@mui/material/TextField';
import CasinoRounded from '@mui/icons-material/CasinoRounded';
import { SEED_MAX, SEED_MIN } from '../../useLaboratoryPage.ts';
import BubbleHelper from '../../../../components/feedbacks/BubbleHelper.tsx';
import LabSection from '../shared/LabSection.tsx';

const STRATEGY_NAME_MAX_LENGTH = 140;

interface StrategySectionProps {
  strategyName: string;
  setStrategyName: Dispatch<SetStateAction<string>>;
  seed: string;
  onSeedChange: (value: string) => void;
  onRollSeed: () => void;
  onRun: () => void;
  isRunDisabled: boolean;
}

const StrategySection = ({
  strategyName,
  setStrategyName,
  seed,
  onSeedChange,
  onRollSeed,
  onRun,
  isRunDisabled,
}: StrategySectionProps) => (
  <LabSection
    id="strategie"
    step={1}
    title="Ta stratégie"
    subtitle="Donne-lui un nom et un point de départ."
    onRun={onRun}
    isRunDisabled={isRunDisabled}
    testId="strategy-builder"
    playTestId="play-strategy"
  >
    <div className={styles.strategyFields}>
      <label className={fields.field}>
        Nom
        <TextField
          value={strategyName}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setStrategyName(event.target.value)}
          size="small"
          className={styles.nameInput}
          slotProps={{ htmlInput: { maxLength: STRATEGY_NAME_MAX_LENGTH, 'data-testid': 'strategy-name-input' } }}
        />
      </label>
      <div className={fields.field}>
        <span className={fields.fieldLabel}>
          Seed
          <BubbleHelper
            label="Aide : seed"
            className={fields.help}
            content="Le seed pilote le tirage au sort interne : à règles égales, le même seed reproduit exactement la même proposition. Change-le pour explorer d'autres possibilités."
          />
        </span>
        <div className={styles.seedRow}>
          <TextField
            type="number"
            value={seed}
            onChange={(event: ChangeEvent<HTMLInputElement>) => onSeedChange(event.target.value)}
            size="small"
            className={styles.seedInput}
            slotProps={{
              htmlInput: { min: SEED_MIN, max: SEED_MAX, step: 1, 'aria-label': 'Seed', 'data-testid': 'seed-input' },
            }}
          />
          <button
            type="button"
            className={styles.rollButton}
            onClick={onRollSeed}
            aria-label="Seed au hasard"
            data-testid="seed-roll-button"
          >
            <CasinoRounded aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </LabSection>
);

export default StrategySection;
