import { GameResult } from '../../analytics/matrix';
import type { WeeklyPoint } from '../../analytics/teamSeason';
import { ordinal } from '../../ui/format';
import styles from './ScoreChart.module.css';

interface Props {
  readonly points: readonly WeeklyPoint[];
}

const WIDTH = 720;
const HEIGHT = 220;
const LEFT = 36;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 24;
const STEP = 50;

const resultClass: Readonly<Record<GameResult, string>> = {
  [GameResult.Win]: styles.win ?? '',
  [GameResult.Loss]: styles.loss ?? '',
  [GameResult.Tie]: styles.tie ?? '',
};

export function ScoreChart({ points }: Props) {
  if (points.length === 0) return null;
  const top =
    Math.ceil(Math.max(...points.flatMap((p) => [p.points, p.leagueAverage])) / STEP) * STEP;
  const innerW = WIDTH - LEFT - RIGHT;
  const innerH = HEIGHT - TOP - BOTTOM;
  const slot = innerW / points.length;
  const barW = Math.min(slot * 0.6, 40);
  const x = (i: number) => LEFT + slot * (i + 0.5);
  const y = (value: number) => TOP + innerH * (1 - value / top);
  const ticks = Array.from({ length: top / STEP + 1 }, (_, i) => i * STEP);
  const average = points.map((p, i) => `${x(i)},${y(p.leagueAverage)}`).join(' ');

  return (
    <figure className={styles.chart}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Points by week">
        {ticks.map((t) => (
          <g key={t}>
            <line className={styles.grid} x1={LEFT} x2={WIDTH - RIGHT} y1={y(t)} y2={y(t)} />
            <text
              className={styles.axis}
              x={LEFT - 6}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {t}
            </text>
          </g>
        ))}
        {points.map((p, i) => (
          <rect
            key={p.week}
            className={resultClass[p.result]}
            x={x(i) - barW / 2}
            y={y(p.points)}
            width={barW}
            height={y(0) - y(p.points)}
          >
            <title>{`Week ${p.week}: ${p.points.toFixed(2)} pts, ${ordinal(p.rank)} of ${p.teamsScored}, league average ${p.leagueAverage.toFixed(1)}`}</title>
          </rect>
        ))}
        {points.length > 1 && <polyline className={styles.average} points={average} />}
        {points.map((p, i) => (
          <text
            key={`w-${p.week}`}
            className={styles.axis}
            x={x(i)}
            y={HEIGHT - 8}
            textAnchor="middle"
          >
            {p.week}
          </text>
        ))}
      </svg>
      <figcaption className={styles.legend}>
        <span>
          <i className={`${styles.key} ${styles.keyWin}`} /> Win
        </span>
        <span>
          <i className={`${styles.key} ${styles.keyLoss}`} /> Loss
        </span>
        <span>
          <i className={`${styles.key} ${styles.keyLine}`} /> League average that week
        </span>
      </figcaption>
    </figure>
  );
}
