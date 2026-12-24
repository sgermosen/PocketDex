import { Meter } from '../charts/small.tsx';

/** From here on somebody should look, see docs/SECURITY.md. */
const LOOK_FROM = 40;
const HIGH_FROM = 70;

export type RiskTone = 'high' | 'look' | 'calm';
export const riskTone = (risk: number): RiskTone => (risk >= HIGH_FROM ? 'high' : risk >= LOOK_FROM ? 'look' : 'calm');
const COLORS: Record<RiskTone, string> = {
  high: 'var(--bad-mark)',
  look: 'var(--warn-mark)',
  calm: 'var(--chart-axis)',
};

/** Risk score 0-100 as number and short bar. The colour only repeats what the number says. */
export const RiskMark = ({ risk }: { risk: number }) => (
  <span className="risk-mark">
    <span className="nums">{risk}</span>
    {risk > 0 && <Meter value={risk / 100} color={COLORS[riskTone(risk)]} label={`${risk} of 100`} />}
  </span>
);
