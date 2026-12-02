import type { Finisher, SeasonSummary } from '../../analytics/history';
import { Icon } from '../../ui/Icon';
import type { DisplayTeam } from '../../ui/names';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './SeasonCards.module.css';

interface Props {
  readonly seasons: readonly SeasonSummary[];
  readonly owners: ReadonlyMap<string, DisplayTeam>;
  readonly myOwnerKey: string | null;
  readonly wrapOwner: WrapTeam;
}

interface RowProps extends Omit<Props, 'seasons'> {
  readonly label: string;
  readonly finisher: Finisher | null;
  readonly note?: string | undefined;
  readonly champion?: boolean;
}

function Row({ label, finisher, note, champion = false, owners, myOwnerKey, wrapOwner }: RowProps) {
  if (!finisher) return null;
  return (
    <li className={`${styles.row}${champion ? ` ${styles.champion}` : ''}`}>
      <span className={styles.label}>
        {champion && <Icon name="trophy" size={14} />}
        {label}
      </span>
      <span className={styles.team}>
        {wrapOwner(
          finisher.ownerKey,
          <TeamCell
            team={owners.get(finisher.ownerKey)}
            size={champion ? 26 : 22}
            layout={TeamCellLayout.Wide}
            mine={finisher.ownerKey === myOwnerKey}
          />,
        )}
      </span>
      <span className={styles.note}>{note ?? finisher.record}</span>
    </li>
  );
}

export function SeasonCards({ seasons, ...shared }: Props) {
  return (
    <div className={styles.grid}>
      {seasons.map((s) => (
        <article key={s.leagueId} className={styles.card}>
          <header className={styles.head}>
            <h3>{s.season}</h3>
            {!s.complete && <span className={styles.progress}>In progress</span>}
          </header>
          {s.complete && (
            <ul className={styles.podium}>
              <Row label="Champion" finisher={s.champion} champion {...shared} />
              <Row label="Runner-up" finisher={s.runnerUp} {...shared} />
              <Row label="Third" finisher={s.third} {...shared} />
            </ul>
          )}
          <ul className={styles.extras}>
            <Row label="Top seed" finisher={s.leader} {...shared} />
            <Row
              label="Top scorer"
              finisher={s.topScorer}
              note={s.topScorer ? `${s.topScorer.points.toFixed(1)} PF` : undefined}
              {...shared}
            />
            {s.complete && <Row label="Last place" finisher={s.lastPlace} {...shared} />}
          </ul>
        </article>
      ))}
    </div>
  );
}
