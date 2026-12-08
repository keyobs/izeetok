import styles from './RulesSection.module.scss';
import type { StrategyRuleKind } from '../../../../analysis/strategy/Strategy.ts';
import { CHECK_KINDS, RULE_KINDS, SCORING_KINDS } from '../../core/strategyFormRules.ts';
import type { RuleConfigState, RulesState } from '../../core/strategyFormRules.ts';
import LabSection from '../shared/LabSection.tsx';
import RuleCard from './RuleCard.tsx';

const RULE_ACCENTS: Record<StrategyRuleKind, string> = {
  'number-frequency': 'var(--accent-temporal)',
  'star-frequency': 'var(--accent-originality)',
  recency: 'var(--accent-structure)',
  'repeat-from-previous': 'var(--accent-confidence)',
  'above-31': 'var(--accent-reference)',
  'decade-spread': 'var(--accent-structure)',
  'parity-target': 'var(--accent-confidence)',
  'sum-range': 'var(--accent-originality)',
};

// Rules are grouped by control type: weight sliders, on/off constraints, sum range.
const RULE_GROUPS: { id: string; kinds: StrategyRuleKind[] }[] = [
  { id: 'sliders', kinds: SCORING_KINDS },
  { id: 'checks', kinds: CHECK_KINDS },
  { id: 'range', kinds: ['sum-range'] },
];

interface RulesSectionProps {
  rulesState: RulesState;
  updateRule: (kind: StrategyRuleKind, patch: Partial<RuleConfigState>) => void;
  onRun: () => void;
  isRunDisabled: boolean;
}

const RulesSection = ({ rulesState, updateRule, onRun, isRunDisabled }: RulesSectionProps) => {
  const activeRuleCount = RULE_KINDS.filter((kind) => rulesState[kind].enabled).length;

  return (
    <LabSection
      id="regles"
      step={2}
      title="Les règles"
      subtitle="Active des règles et règle leur force."
      badge={
        <span className={styles.activeBadge} data-testid="active-rule-count">
          {activeRuleCount} active(s)
        </span>
      }
      onRun={onRun}
      isRunDisabled={isRunDisabled}
      testId="rules-builder"
      playTestId="play-rules"
    >
      <div className={styles.ruleGroups}>
        {RULE_GROUPS.map((group) => (
          <div key={group.id} className={styles.ruleGrid} data-testid={`rule-group-${group.id}`}>
            {group.kinds.map((kind) => (
              <RuleCard
                key={kind}
                kind={kind}
                config={rulesState[kind]}
                accent={RULE_ACCENTS[kind]}
                onChange={(patch) => updateRule(kind, patch)}
              />
            ))}
          </div>
        ))}
      </div>
    </LabSection>
  );
};

export default RulesSection;
