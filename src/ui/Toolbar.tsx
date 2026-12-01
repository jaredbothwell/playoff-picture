import { HeadToHeadRule, type Team } from '../domain/league';
import { PointsMode, ProbabilityModel, type SolverSettings } from '../domain/scenario';
import { compactCount } from './format';
import { NameMode } from '../app/display';

interface Props {
  readonly settings: SolverSettings;
  readonly teams: readonly Team[];
  readonly myTeamId: string | null;
  readonly onSettings: (patch: Partial<SolverSettings>) => void;
  readonly onMyTeam: (teamId: string | null) => void;
  readonly nameMode: NameMode;
  readonly onNameMode: (mode: NameMode) => void;
  readonly liveWeek: number | null;
  readonly liveScores: boolean;
  readonly onLiveScores: (on: boolean) => void;
}

const nameModes: readonly { value: NameMode; label: string }[] = [
  { value: NameMode.Owner, label: 'Username' },
  { value: NameMode.Team, label: 'Team' },
];

const MIN_CAP = 50;
const exactLimits = [16, 18, 20, 22];
const sampleCounts = [20000, 50000, 100000, 250000];

const headToHeadOptions: readonly { value: HeadToHeadRule; label: string }[] = [
  { value: HeadToHeadRule.None, label: 'Points for' },
  { value: HeadToHeadRule.WinPct, label: 'H2H win %, then PF' },
  { value: HeadToHeadRule.Sweep, label: 'H2H sweep, then PF' },
];

function parseHeadToHead(value: string): HeadToHeadRule {
  return headToHeadOptions.find((o) => o.value === value)?.value ?? HeadToHeadRule.None;
}

export function Toolbar(props: Props) {
  const { settings, teams, myTeamId, onSettings, onMyTeam } = props;
  return (
    <div className="toolbar">
      <div className="field">
        <span>Names</span>
        <div className="segmented" role="group" aria-label="Show names as">
          {nameModes.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={props.nameMode === m.value}
              onClick={() => props.onNameMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <label>
        <span>My team</span>
        <select value={myTeamId ?? ''} onChange={(e) => onMyTeam(e.target.value || null)}>
          <option value="">None</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Tiebreak</span>
        <select
          value={settings.headToHead}
          onChange={(e) => onSettings({ headToHead: parseHeadToHead(e.target.value) })}
        >
          {headToHeadOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>PF tiebreak</span>
        <select
          value={settings.pointsMode}
          onChange={(e) =>
            onSettings({
              pointsMode: e.target.value === PointsMode.Open ? PointsMode.Open : PointsMode.Bounded,
            })
          }
        >
          <option value={PointsMode.Bounded}>Weekly cap</option>
          <option value={PointsMode.Open}>No cap</option>
        </select>
      </label>
      {settings.pointsMode === PointsMode.Bounded && (
        <label className="narrow">
          <span>Cap</span>
          <input
            key={settings.maxWeeklyScore}
            type="number"
            min={MIN_CAP}
            max={400}
            step={10}
            defaultValue={settings.maxWeeklyScore}
            onBlur={(e) => {
              const value = Number(e.currentTarget.value);
              if (!Number.isFinite(value) || value < MIN_CAP) {
                e.currentTarget.value = String(settings.maxWeeklyScore);
              } else if (value !== settings.maxWeeklyScore) {
                onSettings({ maxWeeklyScore: value });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        </label>
      )}
      <label>
        <span>Odds model</span>
        <select
          value={settings.probabilityModel}
          onChange={(e) =>
            onSettings({
              probabilityModel:
                e.target.value === ProbabilityModel.CoinFlip
                  ? ProbabilityModel.CoinFlip
                  : ProbabilityModel.Scoring,
            })
          }
        >
          <option value={ProbabilityModel.Scoring}>Team scoring</option>
          <option value={ProbabilityModel.CoinFlip}>Coin flip</option>
        </select>
      </label>
      <label>
        <span>Exact up to</span>
        <select
          value={settings.exactLimit}
          onChange={(e) => onSettings({ exactLimit: Number(e.target.value) })}
        >
          {exactLimits.map((p) => (
            <option key={p} value={2 ** p}>
              {compactCount(2 ** p)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Simulations</span>
        <select
          value={settings.sampleCount}
          onChange={(e) => onSettings({ sampleCount: Number(e.target.value) })}
        >
          {sampleCounts.map((c) => (
            <option key={c} value={c}>
              {compactCount(c)}
            </option>
          ))}
        </select>
      </label>
      <div className="field">
        <span>Ties</span>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.includeTies}
            onChange={(e) => onSettings({ includeTies: e.target.checked })}
          />
          Possible
        </label>
      </div>
      {props.liveWeek !== null && (
        <div className="field">
          <span>Week {props.liveWeek}</span>
          <label className="check" title="Treat this week's current Sleeper scores as final">
            <input
              type="checkbox"
              checked={props.liveScores}
              onChange={(e) => props.onLiveScores(e.target.checked)}
            />
            Count live scores
          </label>
        </div>
      )}
    </div>
  );
}
