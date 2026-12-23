import styles from './GapMap.module.scss';
import type { GeometryPoint } from '../core/describeHistory.ts';
import { formatDecimal } from '../core/format.ts';
import NumberChain from '../../../components/bubble/NumberChain.tsx';
import Panel from '../shared/Panel.tsx';

interface GapMapProps {
  referencePoint: GeometryPoint;
}

const GapMap = ({ referencePoint: { grid, sum, range, stdDev } }: GapMapProps) => (
  <Panel title="Carte des écarts" hint="distance entre numéros consécutifs" testId="gap-map">
    <NumberChain numbers={grid.numbers} variant="highlight" />
    <dl className={styles.measures}>
      <div><dt>Somme</dt><dd>{sum}</dd></div>
      <div><dt>Amplitude</dt><dd>{range}</dd></div>
      <div><dt>Écart-type</dt><dd>{formatDecimal(stdDev, 1)}</dd></div>
    </dl>
  </Panel>
);

export default GapMap;
