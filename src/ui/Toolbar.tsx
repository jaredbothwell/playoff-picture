import { HeadToHeadRule, type Team } from '../domain/league';
import { PointsMode, ProbabilityModel, type SolverSettings } from '../domain/scenario';
import type { SolveState } from '../app/store';
import { SolveMethod, type SolveResult } from '../solver/types';
import { compactCount, scientific } from './format';
import { NameMode } from './names';

interface Props {
  readonly settings: SolverSettings;
  readonly result: SolveResult | null;
  readonly solve: SolveState;
  readonly teams: readonly Team[];
  readonly myTeamId: string | null;
  readonly lockCount: number;
  readonly onSettings: (patch: Partial<SolverSettings>) => void;
  readonly onMyTeam: (teamId: string | null) => void;
  readonly onClearLocks: () => void;
  readonly nameMode: NameMode;
  readonly onNameMode: (mode: NameMode) => void;
}

const nameModes: readonly { value: NameMode; label: string }[] = [
  { value: NameMode.Team, label: 'Team' },
  { value: NameMode.Owner, label: 'Username' },
];

const exactLimits = [16, 18, 20, 22];
const sampleCounts = [20000, 50000, 100000, 250000];

const headToHeadOptions: readonly { value: HeadToHeadRule; label: string }[] = [
  { value: HeadToHeadRule.None, label: 'Points for (Sleeper)' },
  { value: HeadToHeadRule.WinPct, label: 'Head-to-head win %, then points' },
  { value: HeadToHeadRule.Sweep, label: 'Head-to-head sweep, then points' },
];

function parseHeadToHead(value: string): HeadToHeadRule {
  return headToHeadOptions.find((o) => o.value === value)?.value ?? HeadToHeadRule.None;
}

function SolveBadge({ result, solve }: Pick<Props, 'result' | 'solve'>) {
  if (solve.kind === 'running') {
    return (
      <span className="solve-badge running">Solving… {Math.round(solve.progress * 100)}%</span>
    );
  }
  if (solve.kind === 'error') return <span className="solve-badge error">{solve.message}</span>;
  if (!result) return null;
  const ms = `${Math.round(result.elapsedMs)} ms`;
  return result.method === SolveMethod.Exact ? (
    <span
      className="solve-badge exact"
      title="Every combination of remaining results was evaluated"
    >
      Exact · {compactCount(result.scenarios)} scenarios · {ms}
    </span>
  ) : (
    <span
      className="solve-badge sampled"
      title="Ranges come from exact max-flow bounds; odds come from simulation"
    >
      Simulated · {compactCount(result.scenarios)} runs of {scientific(result.spaceLog2)} scenarios
      · {ms}
    </span>
  );
}

export function Toolbar(props: Props) {
  const { settings, teams, myTeamId, lockCount, onSettings, onMyTeam, onClearLocks } = props;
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
          <option value="">—</option>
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
        <span>Points-for ties</span>
        <select
          value={settings.pointsMode}
          onChange={(e) =>
            onSettings({
              pointsMode: e.target.value === PointsMode.Open ? PointsMode.Open : PointsMode.Bounded,
            })
          }
        >
          <option value={PointsMode.Bounded}>Capped weekly score</option>
          <option value={PointsMode.Open}>Anything possible</option>
        </select>
      </label>
      {settings.pointsMode === PointsMode.Bounded && (
        <label className="narrow">
          <span>Max / week</span>
          <input
            type="number"
            min={50}
            max={400}
            step={10}
            value={settings.maxWeeklyScore}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value) && value > 0) onSettings({ maxWeeklyScore: value });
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
      <label className="check">
        <input
          type="checkbox"
          checked={settings.includeTies}
          onChange={(e) => onSettings({ includeTies: e.target.checked })}
        />
        <span>Ties possible</span>
      </label>
      <div className="toolbar-end">
        <SolveBadge result={props.result} solve={props.solve} />
        {lockCount > 0 && (
          <button type="button" className="ghost" onClick={onClearLocks}>
            Clear {lockCount} locked
          </button>
        )}
      </div>
    </div>
  );
}
