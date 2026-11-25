import type { TeamSummary } from '../solver/types';
import { ordinal, seedOdds, seedSpan } from './format';

interface Props {
  readonly team: TeamSummary;
  readonly playoffTeams: number;
  readonly byes: number;
}

export function SeedRangeBar({ team, playoffTeams, byes }: Props) {
  const { seedProbabilities, range } = team;
  const peak = Math.max(...seedProbabilities, 0.0001);
  return (
    <div
      className="seed-bar"
      role="img"
      aria-label={`Possible seeds ${seedSpan(range.best, range.worst)}`}
    >
      {seedProbabilities.map((p, i) => {
        const seed = i + 1;
        const possible = seed >= range.best && seed <= range.worst;
        const zone = seed <= byes ? 'bye' : seed <= playoffTeams ? 'in' : 'out';
        return (
          <span
            key={seed}
            className={`seed-cell zone-${zone}${possible ? ' possible' : ''}${seed === team.currentSeed ? ' current' : ''}`}
            title={`${ordinal(seed)}: ${possible ? seedOdds(p, range, seed, seed) : 'impossible'}`}
          >
            <span
              className="seed-fill"
              style={{ opacity: possible ? 0.25 + 0.75 * (p / peak) : 0 }}
            />
          </span>
        );
      })}
    </div>
  );
}
