import { ordinal } from '../../ui/format';
import { TimelineKind, type TimelinePoint } from './solver/types';
import styles from './TimelineChart.module.css';

interface Props {
  readonly points: readonly TimelinePoint[];
  readonly teamCount: number;
  readonly playoffTeams: number;
  readonly byes: number;
}

const WIDTH = 388;
const LEFT = 22;
const RIGHT = 4;
const TOP = 6;
const ROW = 17;
const AXIS = 22;

export function TimelineChart({ points, teamCount, playoffTeams, byes }: Props) {
  if (points.length === 0) return null;
  const innerW = WIDTH - LEFT - RIGHT;
  const chartH = ROW * teamCount;
  const step = innerW / points.length;
  const x = (i: number) => LEFT + step * (i + 0.5);
  const y = (seed: number) => TOP + (seed - 0.5) * ROW;
  const bandW = Math.min(step * 0.5, 12);
  const lastPast = points.reduce((acc, p, i) => (p.kind === TimelineKind.Past ? i : acc), -1);
  const seedPath = points
    .map((p, i) => (p.seed === null ? null : `${x(i)},${y(p.seed)}`))
    .filter((v) => v !== null);
  const axisY = TOP + chartH + 14;
  const height = TOP + chartH + AXIS;

  return (
    <figure className={styles.timeline}>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label="Seed by week">
        <rect
          className={styles.zoneIn}
          x={LEFT}
          y={TOP}
          width={innerW}
          height={playoffTeams * ROW}
        />
        {byes > 0 && (
          <rect className={styles.zoneBye} x={LEFT} y={TOP} width={innerW} height={byes * ROW} />
        )}
        {Array.from({ length: teamCount }, (_, i) => i + 1).map((seed) => (
          <text
            key={seed}
            className={styles.axis}
            x={LEFT - 6}
            y={y(seed)}
            textAnchor="end"
            dominantBaseline="middle"
          >
            {seed}
          </text>
        ))}
        <line
          className={styles.cutoff}
          x1={LEFT}
          x2={WIDTH - RIGHT}
          y1={TOP + playoffTeams * ROW}
          y2={TOP + playoffTeams * ROW}
        />
        {lastPast >= 0 && lastPast < points.length - 1 && (
          <line
            className={styles.now}
            x1={x(lastPast) + step / 2}
            x2={x(lastPast) + step / 2}
            y1={TOP}
            y2={TOP + chartH}
          />
        )}
        {points.map((p, i) => (
          <rect
            key={`band-${p.week}`}
            className={p.kind === TimelineKind.Past ? styles.bandPast : styles.bandFuture}
            x={x(i) - bandW / 2}
            y={y(p.best) - ROW / 2 + 1}
            width={bandW}
            height={(p.worst - p.best + 1) * ROW - 2}
          >
            <title>
              {`Week ${p.week}: ${p.kind === TimelineKind.Past ? 'final seed could be' : 'seed after this week could be'} ${ordinal(p.best)}–${ordinal(p.worst)}`}
            </title>
          </rect>
        ))}
        {seedPath.length > 1 && (
          <polyline className={styles.seedLine} points={seedPath.join(' ')} />
        )}
        {points.map((p, i) =>
          p.seed === null ? null : (
            <circle
              key={`dot-${p.week}`}
              className={styles.seedDot}
              cx={x(i)}
              cy={y(p.seed)}
              r={3.5}
            >
              <title>{`After week ${p.week}: ${ordinal(p.seed)}`}</title>
            </circle>
          ),
        )}
        {points.map((p, i) => (
          <text key={`x-${p.week}`} className={styles.axis} x={x(i)} y={axisY} textAnchor="middle">
            {p.week}
          </text>
        ))}
      </svg>
      <figcaption className={styles.legend}>
        <span>
          <i className={`${styles.key} ${styles.keyLine}`} /> Seed after the week
        </span>
        <span>
          <i className={`${styles.key} ${styles.keyPast}`} /> Possible final seeds then
        </span>
        <span>
          <i className={`${styles.key} ${styles.keyFuture}`} /> Possible seed after an upcoming week
        </span>
      </figcaption>
    </figure>
  );
}
