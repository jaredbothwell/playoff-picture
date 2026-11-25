import { TimelineKind, type TimelinePoint } from '../solver/types';
import { ordinal } from './format';

interface Props {
  readonly points: readonly TimelinePoint[];
  readonly teamCount: number;
  readonly playoffTeams: number;
  readonly byes: number;
}

const WIDTH = 640;
const HEIGHT = 280;
const M = { top: 14, right: 14, bottom: 46, left: 34 };

export function TimelineChart({ points, teamCount, playoffTeams, byes }: Props) {
  if (points.length === 0) return null;
  const innerW = WIDTH - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const step = innerW / points.length;
  const x = (i: number) => M.left + step * (i + 0.5);
  const y = (seed: number) => M.top + ((seed - 0.5) / teamCount) * innerH;
  const bandW = Math.min(step * 0.56, 22);
  const lastPast = points.reduce((acc, p, i) => (p.kind === TimelineKind.Past ? i : acc), -1);
  const seedPath = points
    .map((p, i) => (p.seed === null ? null : `${x(i)},${y(p.seed)}`))
    .filter((v) => v !== null);

  return (
    <figure className="timeline">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Seed timeline by week">
        <rect
          className="zone-in-bg"
          x={M.left}
          y={M.top}
          width={innerW}
          height={(playoffTeams / teamCount) * innerH}
        />
        {byes > 0 && (
          <rect
            className="zone-bye-bg"
            x={M.left}
            y={M.top}
            width={innerW}
            height={(byes / teamCount) * innerH}
          />
        )}
        {Array.from({ length: teamCount }, (_, i) => i + 1).map((seed) => (
          <g key={seed}>
            <line className="grid" x1={M.left} x2={WIDTH - M.right} y1={y(seed)} y2={y(seed)} />
            <text
              className="axis"
              x={M.left - 8}
              y={y(seed)}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {seed}
            </text>
          </g>
        ))}
        <line
          className="cutoff"
          x1={M.left}
          x2={WIDTH - M.right}
          y1={M.top + (playoffTeams / teamCount) * innerH}
          y2={M.top + (playoffTeams / teamCount) * innerH}
        />
        {lastPast >= 0 && lastPast < points.length - 1 && (
          <line
            className="now"
            x1={x(lastPast) + step / 2}
            x2={x(lastPast) + step / 2}
            y1={M.top}
            y2={M.top + innerH}
          />
        )}
        {points.map((p, i) => (
          <rect
            key={`band-${p.week}`}
            className={p.kind === TimelineKind.Past ? 'band band-past' : 'band band-future'}
            x={x(i) - bandW / 2}
            y={y(p.best) - innerH / teamCount / 2 + 2}
            width={bandW}
            height={(p.worst - p.best + 1) * (innerH / teamCount) - 4}
            rx={bandW / 2}
          >
            <title>
              {`Week ${p.week}: ${p.kind === TimelineKind.Past ? 'final seed could be' : 'seed after this week could be'} ${ordinal(p.best)}–${ordinal(p.worst)}`}
            </title>
          </rect>
        ))}
        {seedPath.length > 1 && <polyline className="seed-line" points={seedPath.join(' ')} />}
        {points.map((p, i) =>
          p.seed === null ? null : (
            <circle
              key={`dot-${p.week}`}
              className={p.kind === TimelineKind.Past ? 'seed-dot' : 'seed-dot projected'}
              cx={x(i)}
              cy={y(p.seed)}
              r={4}
            >
              <title>{`Week ${p.week}: ${ordinal(p.seed)}`}</title>
            </circle>
          ),
        )}
        {points.map((p, i) => (
          <g key={`x-${p.week}`}>
            <text className="axis" x={x(i)} y={HEIGHT - M.bottom + 16} textAnchor="middle">
              {p.week}
            </text>
            {p.playoffProb !== null && (
              <text className="axis odds" x={x(i)} y={HEIGHT - M.bottom + 32} textAnchor="middle">
                {Math.round(p.playoffProb * 100)}
              </text>
            )}
          </g>
        ))}
        <text className="axis" x={M.left - 8} y={HEIGHT - M.bottom + 16} textAnchor="end">
          Wk
        </text>
        <text className="axis odds" x={M.left - 8} y={HEIGHT - M.bottom + 32} textAnchor="end">
          %
        </text>
      </svg>
      <figcaption className="legend">
        <span>
          <i className="key key-line" /> Seed after the week
        </span>
        <span>
          <i className="key key-past" /> Possible final seeds at the time
        </span>
        <span>
          <i className="key key-future" /> Possible seed after that week
        </span>
        <span className="muted">% row = simulated playoff odds at the time</span>
      </figcaption>
    </figure>
  );
}
