import { PickVerdict, type DraftAnalysis, type GradedPick } from '../../analytics/draft';
import { DraftStatus, type Draft } from '../../domain/draft';
import { ordinal } from '../../ui/format';
import type { DisplayTeam } from '../../ui/names';
import { POSITIONS, positionTone } from '../../ui/position';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import text from '../../ui/text.module.css';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './DraftGrades.module.css';

interface Props {
  readonly draft: Draft;
  readonly analysis: DraftAnalysis;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
  readonly complete: boolean;
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

function gradeClass(grade: string): string {
  if (grade.startsWith('A')) return styles.great ?? '';
  if (grade.startsWith('B')) return styles.good ?? '';
  if (grade.startsWith('C')) return styles.fair ?? '';
  return styles.poor ?? '';
}

function PickLine({
  label,
  graded,
}: {
  readonly label: string;
  readonly graded: GradedPick | null;
}) {
  if (!graded) return null;
  return (
    <div className={styles.line}>
      <span className={styles.lineLabel}>{label}</span>
      <span className={styles.lineName}>{graded.pick.name}</span>
      <span className={styles.lineMeta}>
        #{graded.pick.pickNo} · {graded.pick.position}
      </span>
      <span className={graded.value >= 0 ? styles.up : styles.down}>{signed(graded.value)}</span>
    </div>
  );
}

function Leaders({
  title,
  list,
  teams,
}: {
  readonly title: string;
  readonly list: readonly GradedPick[];
  readonly teams: Props['teams'];
}) {
  return (
    <div className={styles.leaders}>
      <h3>{title}</h3>
      <ol>
        {list.map((g) => (
          <li key={g.pick.pickNo} className={styles.leader}>
            <span className={`${styles.tag} ${positionTone(g.pick.position)}`}>
              {g.pick.position}
            </span>
            <span className={styles.leaderMain}>
              <span className={styles.leaderName}>{g.pick.name}</span>
              <span className={styles.lineMeta}>
                {teams.get(g.pick.teamId)?.name ?? g.pick.teamId} · pick {g.pick.pickNo}
                {g.finish !== null && ` · finished ${ordinal(g.finish)}`}
              </span>
            </span>
            <span className={g.value >= 0 ? styles.up : styles.down}>{signed(g.value)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function DraftGrades({ draft, analysis, teams, myTeamId, wrapTeam, complete }: Props) {
  if (draft.status !== DraftStatus.Complete) {
    return (
      <p className={`${text.muted} ${text.empty}`}>
        Grades appear once the draft is finished and a few weeks have been played.
      </p>
    );
  }
  if (!analysis.ready) {
    return (
      <p className={`${text.muted} ${text.empty}`}>
        Grades unlock after week 3. Only {analysis.weeksPlayed}{' '}
        {analysis.weeksPlayed === 1 ? 'week has' : 'weeks have'} been scored.
      </p>
    );
  }
  const scored = [...analysis.picks.values()].filter((g) => g.verdict !== PickVerdict.Keeper);
  const byValue = scored.slice().sort((a, b) => b.value - a.value);
  const steals = byValue.slice(0, 6);
  const reaches = byValue.slice(-6).reverse();

  return (
    <div>
      {!complete && (
        <p className={styles.note}>
          Provisional grades after {analysis.weeksPlayed} weeks. They shift as the season plays out.
        </p>
      )}
      <div className={styles.cards}>
        {analysis.teams.map((t) => {
          const counts = POSITIONS.map((position) => ({
            position,
            count: t.picks.filter((g) => g.pick.position === position).length,
          })).filter((c) => c.count > 0);
          return (
            <article
              key={t.teamId}
              className={`${styles.card}${t.teamId === myTeamId ? ` ${styles.mine}` : ''}`}
            >
              <header className={styles.cardHead}>
                <span className={styles.rank}>{t.rank}</span>
                <div className={styles.team}>
                  {wrapTeam(
                    t.teamId,
                    <TeamCell
                      team={teams.get(t.teamId)}
                      size={28}
                      layout={TeamCellLayout.Wide}
                      mine={t.teamId === myTeamId}
                    />,
                  )}
                </div>
                <span className={`${styles.grade} ${gradeClass(t.grade)}`}>{t.grade}</span>
              </header>
              <div className={styles.stats}>
                <div>
                  <span className={styles.label}>Value vs expected</span>
                  <span className={t.value >= 0 ? styles.up : styles.down}>{signed(t.value)}</span>
                </div>
                <div>
                  <span className={styles.label}>Points over replacement</span>
                  <span>{t.vorp.toFixed(0)}</span>
                </div>
              </div>
              <div className={styles.mix} aria-hidden>
                {counts.map((c) => (
                  <span
                    key={c.position}
                    className={`${styles.segment} ${positionTone(c.position)}`}
                    style={{ flexGrow: c.count }}
                  />
                ))}
              </div>
              <div className={styles.mixLabels}>
                {counts.map((c) => `${c.count} ${c.position}`).join(' · ')}
              </div>
              <PickLine label="Best" graded={t.best} />
              <PickLine label="Worst" graded={t.worst} />
            </article>
          );
        })}
      </div>
      <div className={styles.leaderGrid}>
        <Leaders title="Biggest steals" list={steals} teams={teams} />
        <Leaders title="Biggest reaches" list={reaches} teams={teams} />
      </div>
    </div>
  );
}
