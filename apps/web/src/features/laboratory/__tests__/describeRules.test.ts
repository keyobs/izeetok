import { describe, expect, it } from 'vitest';
import { describeRules } from '../prime-view/resultPanel/testResume/describeRules.ts';
import { DEFAULT_RULES_STATE } from '../core/strategyFormRules.ts';
import type { RulesState } from '../core/strategyFormRules.ts';

const allOff: RulesState = Object.fromEntries(
  Object.entries(DEFAULT_RULES_STATE).map(([kind, config]) => [kind, { ...config, enabled: false }]),
) as RulesState;

describe('describeRules', () => {
  it('says the strategy is random when no rule is enabled', () => {
    expect(describeRules(allOff)).toEqual(['Aucune règle active : la stratégie revient à tirer au hasard.']);
  });

  it('describes a weighted rule by sign and strength', () => {
    const sentence = (weight: string) =>
      describeRules({ ...allOff, recency: { enabled: true, weight } });

    expect(sentence('10')).toEqual(['Favorise légèrement les numéros sortis récemment.']);
    expect(sentence('-30')).toEqual(['Favorise nettement les numéros « en retard ».']);
    expect(sentence('80')).toEqual(['Favorise fortement les numéros sortis récemment.']);
    expect(sentence('0')).toEqual(['Proximité récente : neutre.']);
  });

  it('describes the constraint rules with their values', () => {
    const sentences = describeRules({
      ...allOff,
      'decade-spread': { enabled: true, weight: '1' },
      'sum-range': { enabled: true, weight: '1', min: '90', max: '130' },
      'parity-target': { enabled: true, weight: '1', oddCount: '2' },
    });

    expect(sentences).toEqual([
      'Numéros répartis sur des dizaines différentes.',
      'Somme des 5 numéros entre 90 et 130.',
      '2 numéro(s) impair(s) sur 5.',
    ]);
  });
});
