import { useMemo, useState } from 'react';
import { isScored, PickVerdict, type DraftAnalysis } from '../../analytics/draft';
import type { Draft } from '../../domain/draft';
import { Badge } from '../../ui/Badge';
import { BadgeTone } from '../../ui/badgeTone';
import { Dropdown } from '../../ui/Dropdown';
import type { DisplayTeam } from '../../ui/names';
import { positionTone } from '../../ui/position';
import { Segmented } from '../../ui/Segmented';
import { TeamCell } from '../../ui/TeamCell';
import { TeamCellLayout } from '../../ui/teamCellLayout';
import text from '../../ui/text.module.css';
import type { WrapTeam } from '../../ui/wrapTeam';
import styles from './DraftPicks.module.css';

interface Props {
  readonly draft: Draft;
  readonly analysis: DraftAnalysis;
  readonly teams: ReadonlyMap<string, DisplayTeam>;
  readonly myTeamId: string | null;
  readonly wrapTeam: WrapTeam;
}

const ALL = 'all';
type Filter = typeof ALL | PickVerdict;

const filterOptions: readonly { value: Filter; label: string }[] = [
  { value: ALL, label: 'All' },
  { value: PickVerdict.Steal, label: 'Steals' },
  { value: PickVerdict.Reach, label: 'Reaches' },
  { value: PickVerdict.Keeper, label: 'Keepers' },
];

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

function Verdict({ verdict }: { readonly verdict: PickVerdict }) {
  if (verdict === PickVerdict.Steal) return <Badge tone={BadgeTone.Good}>Steal</Badge>;
  if (verdict === PickVerdict.Reach) return <Badge tone={BadgeTone.Warn}>Reach</Badge>;
  if (verdict === PickVerdict.Keeper) return <Badge tone={BadgeTone.Neutral}>Keeper</Badge>;
  return null;
}

export function DraftPicks({ draft, analysis, teams, myTeamId, wrapTeam }: Props) {
  const [filter, setFilter] = useState<Filter>(ALL);
  const [teamId, setTeamId] = useState<string>(ALL);
  const teamOptions = [
    { value: ALL, label: 'All teams' },
    ...draft.slotTeams.flatMap((id) =>
      id ? [{ value: id, label: teams.get(id)?.name ?? `Team ${id}` }] : [],
    ),
  ];
  const byTeam = teamId !== ALL;
  const rows = useMemo(
    () =>
      draft.picks.filter((p) => {
        if (teamId !== ALL && p.teamId !== teamId) return false;
        if (filter === ALL) return true;
        return analysis.picks.get(p.pickNo)?.verdict === filter;
      }),
    [draft.picks, analysis, filter, teamId],
  );

  if (draft.picks.length === 0) {
    return <p className={`${text.muted} ${text.empty}`}>No picks have been made yet.</p>;
  }

  return (
    <div>
      <div className={styles.toolbar}>
        {analysis.ready && (
          <Segmented
            label="Pick type"
            options={filterOptions}
            value={filter}
            onChange={setFilter}
          />
        )}
        <div className={styles.team}>
          <Dropdown label="Team" value={teamId} options={teamOptions} onChange={setTeamId} />
        </div>
      </div>
      <table className={`${styles.table} ${styles.desktop}`}>
        <thead>
          <tr>
            <th>Pick</th>
            <th>Player</th>
            {!byTeam && <th>Team</th>}
            <th className={styles.num}>Points</th>
            {analysis.ready && (
              <>
                <th className={styles.num}>Over repl.</th>
                <th className={styles.num}>Finish</th>
                <th className={styles.num}>Value</th>
                <th />
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const graded = analysis.picks.get(p.pickNo);
            return (
              <tr key={p.pickNo}>
                <td>
                  <div className={styles.pick}>
                    <span className={styles.overall}>{p.pickNo}</span>
                    <span className={styles.round}>
                      {p.round}.{String(p.slot).padStart(2, '0')}
                    </span>
                  </div>
                </td>
                <td>
                  <div className={styles.player}>
                    <span className={`${styles.pos} ${positionTone(p.position)}`}>
                      {p.position}
                    </span>
                    <span className={styles.names}>
                      <span className={styles.name}>{p.name}</span>
                      {p.nflTeam && <span className={styles.meta}>{p.nflTeam}</span>}
                    </span>
                  </div>
                </td>
                {!byTeam && (
                  <td>
                    {wrapTeam(
                      p.teamId,
                      <TeamCell
                        team={teams.get(p.teamId)}
                        layout={TeamCellLayout.Wide}
                        mine={p.teamId === myTeamId}
                      />,
                    )}
                  </td>
                )}
                <td className={styles.num}>{graded ? graded.points.toFixed(1) : '–'}</td>
                {analysis.ready && (
                  <>
                    <td className={styles.num}>
                      {graded && isScored(graded.verdict) ? graded.vorp.toFixed(1) : '–'}
                    </td>
                    <td className={styles.num}>{graded?.finish ?? '–'}</td>
                    <td
                      className={`${styles.num} ${
                        graded && graded.value >= 0 ? styles.up : styles.down
                      }`}
                    >
                      {graded && isScored(graded.verdict) ? signed(graded.value) : '–'}
                    </td>
                    <td className={styles.verdict}>
                      {graded && <Verdict verdict={graded.verdict} />}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <ol className={styles.list}>
        {rows.map((p) => {
          const graded = analysis.picks.get(p.pickNo);
          const scored = analysis.ready && graded && isScored(graded.verdict);
          return (
            <li key={p.pickNo} className={styles.item}>
              <div className={styles.number}>
                <span className={styles.overall}>{p.pickNo}</span>
                <span className={styles.round}>
                  {p.round}.{String(p.slot).padStart(2, '0')}
                </span>
              </div>
              <div className={styles.main}>
                <div className={styles.line}>
                  <span className={`${styles.pos} ${positionTone(p.position)}`}>{p.position}</span>
                  <span className={styles.name}>{p.name}</span>
                  {graded && <Verdict verdict={graded.verdict} />}
                </div>
                <div className={styles.sub}>
                  {!byTeam &&
                    wrapTeam(
                      p.teamId,
                      <TeamCell
                        team={teams.get(p.teamId)}
                        size={16}
                        layout={TeamCellLayout.Wide}
                        mine={p.teamId === myTeamId}
                      />,
                    )}
                  {p.nflTeam && <span className={styles.meta}>{p.nflTeam}</span>}
                </div>
              </div>
              <div className={styles.figures}>
                {scored && graded ? (
                  <span className={graded.value >= 0 ? styles.up : styles.down}>
                    {signed(graded.value)}
                  </span>
                ) : (
                  <span className={styles.meta}>–</span>
                )}
                <span className={styles.meta}>
                  {graded ? `${graded.points.toFixed(1)} pts` : ''}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 && (
        <p className={`${text.muted} ${text.empty}`}>No picks match these filters.</p>
      )}
    </div>
  );
}
