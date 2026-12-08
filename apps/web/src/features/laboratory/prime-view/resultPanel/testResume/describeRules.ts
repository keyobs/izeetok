import type { StrategyRuleKind } from '../../../../../analysis/strategy/Strategy.ts';
import {
  ODD_COUNT_MAX,
  ODD_COUNT_MIN,
  RULE_KINDS,
  RULE_LABELS,
  SUM_MAX,
  SUM_MIN,
  WEIGHT_MAX,
  WEIGHT_MIN,
  parseClampedInt,
} from '../../../core/strategyFormRules.ts';
import type { RulesState } from '../../../core/strategyFormRules.ts';

// What a weighted rule favours, depending on the sign of its weight.
const WEIGHT_TARGETS: Partial<Record<StrategyRuleKind, { positive: string; negative: string }>> = {
  'number-frequency': { positive: 'les numéros souvent sortis', negative: 'les numéros rarement sortis' },
  'star-frequency': { positive: 'les étoiles souvent sorties', negative: 'les étoiles rarement sorties' },
  recency: { positive: 'les numéros sortis récemment', negative: 'les numéros « en retard »' },
  'repeat-from-previous': {
    positive: 'les numéros du dernier tirage',
    negative: 'les numéros absents du dernier tirage',
  },
  'above-31': { positive: 'les numéros au-dessus de 31', negative: 'les numéros de 31 et moins' },
};

const strength = (weight: number): string => {
  const magnitude = Math.abs(weight);
  if (magnitude >= 60) return 'fortement';
  if (magnitude >= 25) return 'nettement';
  return 'légèrement';
};

// One plain-language sentence per enabled rule, for the test recap.
export const describeRules = (rulesState: RulesState): string[] => {
  const sentences = RULE_KINDS.filter((kind) => rulesState[kind].enabled).map((kind) => {
    const config = rulesState[kind];
    const targets = WEIGHT_TARGETS[kind];
    if (targets) {
      const weight = parseClampedInt(config.weight, WEIGHT_MIN, WEIGHT_MAX);
      if (weight === 0) return `${RULE_LABELS[kind]} : neutre.`;
      return `Favorise ${strength(weight)} ${weight > 0 ? targets.positive : targets.negative}.`;
    }
    if (kind === 'sum-range') {
      const min = parseClampedInt(config.min, SUM_MIN, SUM_MAX);
      const max = parseClampedInt(config.max, SUM_MIN, SUM_MAX);
      return `Somme des 5 numéros entre ${min} et ${max}.`;
    }
    if (kind === 'parity-target') {
      return `${parseClampedInt(config.oddCount, ODD_COUNT_MIN, ODD_COUNT_MAX)} numéro(s) impair(s) sur 5.`;
    }
    return 'Numéros répartis sur des dizaines différentes.';
  });

  return sentences.length > 0 ? sentences : ['Aucune règle active : la stratégie revient à tirer au hasard.'];
};
