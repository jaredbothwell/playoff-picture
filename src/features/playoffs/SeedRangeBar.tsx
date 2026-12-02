import { ordinal } from '../../ui/format';
import { seedOdds, seedSpan } from './format';
import styles from './SeedRangeBar.module.css';
import type { TeamSummary } from './solver/types';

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
      className={styles.bar}
      role="img"
      aria-label={`Possible seeds ${seedSpan(range.best, range.worst)}`}
    >
      {seedProbabilities.map((p, i) => {
        const seed = i + 1;
        const possible = seed >= range.best && seed <= range.worst;
        const zone = seed <= byes ? styles.bye : seed <= playoffTeams ? styles.in : styles.out;
        return (
          <span
            key={seed}
            className={`${styles.cell} ${zone}${seed === team.currentSeed ? ` ${styles.current}` : ''}`}
            title={`${ordinal(seed)}: ${possible ? seedOdds(p, range, seed, seed) : 'impossible'}`}
          >
            <span
              className={styles.fill}
              style={{ opacity: possible ? 0.25 + 0.75 * (p / peak) : 0 }}
            />
          </span>
        );
      })}
    </div>
  );
}
