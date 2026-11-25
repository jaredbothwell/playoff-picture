import type { Team } from '../domain/league';
import type { SolveResult } from '../solver/types';
import {
  lockedNote,
  recordText,
  seedOdds,
  seedSpan,
  statusClass,
  statusLabel,
  statusShortLabel,
} from './format';
import { SeedRangeBar } from './SeedRangeBar';
import { TeamAvatar } from './TeamAvatar';

interface Props {
  readonly result: SolveResult;
  readonly teams: ReadonlyMap<string, Team>;
  readonly playoffTeams: number;
  readonly byes: number;
  readonly myTeamId: string | null;
  readonly focusTeamId: string | null;
  readonly onFocus: (teamId: string) => void;
}

export function StandingsTable({
  result,
  teams,
  playoffTeams,
  byes,
  myTeamId,
  focusTeamId,
  onFocus,
}: Props) {
  const rows = result.teams.slice().sort((a, b) => a.currentSeed - b.currentSeed);
  return (
    <div className="table-wrap">
      <table className="standings">
        <thead>
          <tr>
            <th className="num">#</th>
            <th>Team</th>
            <th className="num">Record</th>
            <th className="num">PF</th>
            <th>Possible seeds</th>
            <th className="num">Playoffs</th>
            <th className="num">Bye</th>
            <th className="num">#1</th>
            <th className="num">Last</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const team = teams.get(t.teamId);
            const classes = [
              t.teamId === focusTeamId ? 'focused' : '',
              t.teamId === myTeamId ? 'mine' : '',
              t.currentSeed === playoffTeams ? 'cutoff' : '',
            ].join(' ');
            return (
              <tr key={t.teamId} className={classes} onClick={() => onFocus(t.teamId)}>
                <td className="num muted">
                  <span className="rank-cell">
                    <span className="rank">{t.currentSeed}</span>
                    <span className="rank-avatar">
                      <TeamAvatar team={team} size={28} />
                    </span>
                  </span>
                </td>
                <td>
                  <button type="button" className="team-cell">
                    <TeamAvatar team={team} size={22} />
                    <span className="team-name">{team?.name}</span>
                    {t.teamId === myTeamId && <span className="mine-tag">you</span>}
                  </button>
                </td>
                <td
                  className={`num${t.lockedResults > 0 ? ' locked-record' : ''}`}
                  data-label="Record"
                  title={lockedNote(t.lockedResults)}
                >
                  {recordText(t.record)}
                </td>
                <td className="num muted" data-label="PF">
                  {t.record.pointsFor.toFixed(1)}
                </td>
                <td>
                  <div className="range-cell">
                    <SeedRangeBar team={t} playoffTeams={playoffTeams} byes={byes} />
                    <span className="range-text">
                      {seedSpan(t.range.best, t.range.worst)}
                      {!t.range.exact && <span title="Approximate bound">*</span>}
                    </span>
                  </div>
                </td>
                <td className="num strong" data-label="Playoffs">
                  {seedOdds(t.playoffProb, t.range, 1, playoffTeams)}
                </td>
                <td className="num" data-label="Bye">
                  {seedOdds(t.byeProb, t.range, 1, byes)}
                </td>
                <td className="num" data-label="#1">
                  {seedOdds(t.firstProb, t.range, 1, 1)}
                </td>
                <td className="num muted" data-label="Last">
                  {seedOdds(t.lastProb, t.range, rows.length, rows.length)}
                </td>
                <td>
                  <span className={`badge ${statusClass[t.status]}`}>
                    <span className="label-long">{statusLabel[t.status]}</span>
                    <span className="label-short">{statusShortLabel[t.status]}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
