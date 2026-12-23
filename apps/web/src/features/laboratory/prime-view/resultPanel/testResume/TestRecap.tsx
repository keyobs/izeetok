import styles from './TestRecap.module.scss';
import type { CurrentTestParams } from '../../../core/currentTest.ts';
import { RULE_KINDS } from '../../../core/strategyFormRules.ts';
import { describeRules } from './describeRules.ts';
import { periodLabel } from '@components/periodSelector/periodLabel.ts';

interface TestRecapProps {
  params: CurrentTestParams;
}

const TestRecap = ({ params }: TestRecapProps) => {
  const activeRuleCount = RULE_KINDS.filter((kind) => params.rulesState[kind].enabled).length;
  const testPercent = 100 - params.trainPercent - params.validationPercent;
  const crumbs = [
    { step: 1, label: 'Stratégie', href: '#strategie', done: params.strategyName.trim().length > 0 },
    { step: 2, label: 'Règles', href: '#regles', done: activeRuleCount > 0 },
    { step: 3, label: 'Test', href: '#test', done: params.windows.length > 0 },
  ];

  return (
    <div className={styles.recap}>
      <nav aria-label="Étapes">
        <ol className={styles.crumbs}>
          {crumbs.map((crumb) => (
            <li key={crumb.step}>
              <a className={styles.crumb} href={crumb.href} data-testid={`crumb-${crumb.step}`}>
                <span className={`${styles.dot} ${crumb.done ? styles.done : ''}`}>{crumb.step}</span>
                {crumb.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.block}>
        <h3 className={styles.blockTitle}>
          <span className={styles.step}>1.</span> Ta stratégie
        </h3>
        <p className={styles.text} data-testid="recap-strategy">
          {params.strategyName} <span className={styles.muted}>· seed {params.seed}</span>
        </p>
      </div>

      <div className={styles.block}>
        <h3 className={styles.blockTitle}>
          <span className={styles.step}>2.</span> Les règles{' '}
          <span className={styles.count}>{activeRuleCount} active(s)</span>
        </h3>
        <ul className={styles.rules} data-testid="recap-rules">
          {describeRules(params.rulesState).map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      </div>

      <div className={styles.block}>
        <h3 className={styles.blockTitle}>
          <span className={styles.step}>3.</span> Le test
        </h3>
        <dl className={styles.settings} data-testid="recap-settings">
          <dt>Périodes</dt>
          <dd>{params.windows.map(periodLabel).join(', ') || 'Aucune'}</dd>
          <dt>Découpage</dt>
          <dd>
            {params.trainPercent} / {params.validationPercent} / {testPercent} %
          </dd>
          <dt>Simulations</dt>
          <dd>{params.monteCarloSampleCount}</dd>
        </dl>
      </div>
    </div>
  );
};

export default TestRecap;
