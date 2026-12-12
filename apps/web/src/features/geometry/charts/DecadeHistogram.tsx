import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GeometryPageViewModel } from '../useGeometryPage.ts';
import ChartLegend from '../../../components/chartLegend/ChartLegend.tsx';
import GeometrySection from '../shared/GeometrySection.tsx';
import DecadeBar from './DecadeBar.tsx';

type DecadeHistogramProps = Pick<GeometryPageViewModel, 'decadeHistogram'>;

const BAR_COLOR = '#c17b4f';

const DecadeHistogram = ({ decadeHistogram }: DecadeHistogramProps) => (
  <GeometrySection
    title="Histogramme des signatures de dizaines"
    testId="decade-histogram"
    description={
      <>
        Sur tout l'historique, combien de numéros sont tombés dans chacune des cinq tranches de dizaines
        (1-10, 11-20, 21-30, 31-40, 41-50). Le repère au-dessus d'une barre indique les dizaines où tombent les
        numéros de la grille de référence - une barre plus haute que les autres reflète simplement une
        fréquence historique, pas une dizaine "due".
      </>
    }
  >
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={decadeHistogram}>
        <CartesianGrid />
        <XAxis dataKey="decade" />
        <YAxis />
        <Tooltip />
        <Bar isAnimationActive={false} dataKey="count" fill={BAR_COLOR} shape={DecadeBar} />
      </BarChart>
    </ResponsiveContainer>
    <ChartLegend
      items={[
        { color: BAR_COLOR, label: 'Total historique par tranche' },
        { color: 'var(--accent-reference)', label: 'Dizaine(s) de la grille de référence' },
      ]}
    />
  </GeometrySection>
);

export default DecadeHistogram;
